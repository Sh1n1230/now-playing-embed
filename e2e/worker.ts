/**
 * Runs the Worker that `npm run build` made, with the static assets in front of it, as on Cloudflare.
 *
 * Every request of the Worker to the outside ends in stubSpotify(), and the secrets are fixed values.
 * cf dev is not used, because it reads .dev.vars and calls the real Spotify.
 */
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { convertV4MiniflareOptions, Miniflare, Response, type Request } from 'miniflare';

import { aSpotifyTrack } from '../src/spec/fixtures.js';

const OUTPUT = fileURLToPath(new URL('../.cloudflare/output/v1/workers/default/', import.meta.url));

/** A 1x1 PNG */
export const ARTWORK = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

interface BuiltWorker {
  compatibilityDate: string;
  compatibilityFlags: string[];
}

export interface RunningWorker {
  origin: string;
  stop: () => Promise<void>;
}

/** @param corsOrigin CORS_ORIGIN, the sites that may read the API */
export async function startWorker(corsOrigin: string): Promise<RunningWorker> {
  const config = JSON.parse(await readFile(`${OUTPUT}worker.config.json`, 'utf8')) as BuiltWorker;
  const miniflare = new Miniflare(
    convertV4MiniflareOptions({
      host: '127.0.0.1',
      port: 0,
      modules: true,
      modulesRoot: `${OUTPUT}bundle`,
      scriptPath: `${OUTPUT}bundle/index.js`,
      compatibilityDate: config.compatibilityDate,
      compatibilityFlags: config.compatibilityFlags,
      bindings: {
        SPOTIFY_CLIENT_ID: 'e2e-client-id',
        SPOTIFY_CLIENT_SECRET: 'e2e-client-secret',
        SPOTIFY_REFRESH_TOKEN: 'e2e-refresh-token',
        CORS_ORIGIN: corsOrigin,
        TIME_ZONE: 'UTC',
      },
      ratelimits: { RATE_LIMITER: { namespace_id: '1', simple: { limit: 100, period: 60 } } },
      assets: {
        directory: `${OUTPUT}assets`,
        // Paths without a file go to the Worker. Otherwise they are a 404
        routerConfig: { has_user_worker: true },
        assetConfig: {
          headers: { version: 2, rules: parseHeaders(await readFile(`${OUTPUT}assets/_headers`, 'utf8')) },
        },
      },
      outboundService: stubSpotify,
    }),
  );
  return { origin: (await miniflare.ready).origin, stop: () => miniflare.dispose() };
}

function stubSpotify(request: Request): Response {
  const { hostname, pathname } = new URL(request.url);
  if (hostname === 'accounts.spotify.com') return Response.json({ access_token: 'e2e-access-token', expires_in: 3600 });
  if (pathname === '/v1/me/player/currently-playing') return Response.json({ is_playing: true, item: aSpotifyTrack() });
  if (hostname === 'i.scdn.co') return new Response(ARTWORK, { headers: { 'content-type': 'image/png' } });
  return new Response(`Request without a stub: ${request.url}`, { status: 501 });
}

/**
 * Miniflare takes parsed rules, and the parser of Cloudflare is not published on its own.
 * Reads only what public/_headers uses: paths, "Name: value" lines, and comments.
 */
function parseHeaders(text: string): Record<string, { set: Record<string, string> }> {
  const rules: Record<string, { set: Record<string, string> }> = {};
  let current: Record<string, string> | undefined;
  for (const line of text.split('\n').map((raw) => raw.trim())) {
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('/')) {
      current = {};
      rules[line] = { set: current };
      continue;
    }
    const colon = line.indexOf(':');
    if (!current || colon < 1) throw new Error(`Cannot read this line of _headers: ${line}`);
    current[line.slice(0, colon).trim()] = line.slice(colon + 1).trim();
  }
  return rules;
}
