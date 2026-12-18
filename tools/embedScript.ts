/**
 * Bundles src/embed into public/embed-refresh.js, the script of the /embed page. `npm run dev`, `npm run build`, and `npm run deploy`
 * all read vite.config.ts, so the file is always made from the current source. Git ignores it.
 */
import { rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build, type Plugin } from 'vite';

const path = (relative: string) => fileURLToPath(new URL(`../${relative}`, import.meta.url));

export async function bundleEmbedScript(): Promise<string> {
  const result = await build({
    root: path('.'),
    configFile: false,
    publicDir: false,
    logLevel: 'warn',
    build: {
      write: false,
      target: 'es2020',
      lib: { entry: path('src/embed/main.ts'), formats: ['iife'], name: 'nowPlayingEmbedRefresh' },
    },
  });
  const chunk = [result].flat().flatMap((bundle) => ('output' in bundle ? bundle.output : []))[0];
  if (chunk?.type !== 'chunk') throw new Error('Bundling src/embed did not produce a script');
  // Static files may be served without a charset, and other characters would then be garbled
  return chunk.code.replace(/[\u0080-\uffff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
}

export function embedScript(): Plugin {
  const write = async () => {
    // Vite copies everything in public/, so a public/embed.js left by an older version would be deployed again
    await rm(path('public/embed.js'), { force: true });
    await writeFile(path('public/embed-refresh.js'), await bundleEmbedScript());
  };
  return {
    name: 'now-playing-embed-script',
    // Before Vite lists the files in public/
    configResolved: write,
    configureServer(server) {
      server.watcher.on('change', (file) => {
        if (!/\/src\/(embed|render)\//.test(file)) return;
        write().then(
          () => server.ws.send({ type: 'full-reload' }),
          (err: unknown) => server.config.logger.error(String(err)),
        );
      });
    },
  };
}
