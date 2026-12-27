/**
 * Gives src/render/spotifyLogo.ts the shape of the Spotify logo, as the module `virtual:spotify-logo`.
 *
 * The repository does not contain the logo, because the Developer Terms let us use it but not pass that right on to people who
 * copy the repository. The first build downloads it from Spotify into LOGO_FILE, which Git ignores, and later builds reuse the file.
 * Only the hash of the shape is here, so a changed logo stops the build instead of reaching the card unseen.
 */
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { strFromU8, unzipSync } from 'fflate';
import type { Plugin } from 'vite';

const MODULE = 'virtual:spotify-logo';

/** "Download Full Logo" on https://developer.spotify.com/documentation/design */
const LOGO_URL = 'https://developer.spotify.com/images/guidelines/design/2024-spotify-full-logo.zip';
/** All colors have the same shape. src/render/spotifyLogo.ts sets the color */
const LOGO_ENTRY = 'Full_Logo_White_RGB.svg';
export const LOGO_FILE = fileURLToPath(new URL('../.spotify-logo.svg', import.meta.url));
/** Of the viewBox and the paths (shapeHash). To accept a new logo, compare it with the guidelines, then update this and VIEW_BOX in src/render/spotifyLogo.ts */
const LOGO_SHA256 = 'a05cbff0632baf77cddc3134498110f099a4d8a3932b31300fbe1fb779277027';

const TIMEOUT_MS = 30_000;

export interface LogoSource {
  file: string;
  sha256: string;
}

/** The d attributes of the paths of the logo. */
export type LogoPaths = readonly string[];

function parseLogo(svg: string): { viewBox: string; paths: LogoPaths } {
  return {
    viewBox: /\bviewBox="([^"]+)"/.exec(svg)?.[1] ?? '',
    paths: [...svg.matchAll(/<path\b[^>]*?\sd="([^"]+)"/g)].map(([, d = '']) => d),
  };
}

export function shapeHash(svg: string): string {
  const { viewBox, paths } = parseLogo(svg);
  return createHash('sha256')
    .update([viewBox, ...paths].join('\n'))
    .digest('hex');
}

/** How to go on without the download, for every error below. */
const byHand = (file: string) =>
  `To build without the download, get the full logo from https://developer.spotify.com/documentation/design and save its ${LOGO_ENTRY} as ${file}`;

async function downloadLogo(file: string): Promise<string> {
  try {
    const res = await fetch(LOGO_URL, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const zip = new Uint8Array(await res.arrayBuffer());
    const svg = unzipSync(zip, { filter: ({ name }) => name === LOGO_ENTRY })[LOGO_ENTRY];
    if (!svg) throw new Error(`The archive has no ${LOGO_ENTRY}`);
    return strFromU8(svg);
  } catch (err) {
    throw new Error(`Could not download the Spotify logo from ${LOGO_URL}. ${byHand(file)}`, { cause: err });
  }
}

async function readIfExists(file: string): Promise<string | null> {
  try {
    return await readFile(file, 'utf8');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw err;
  }
}

/** Reads the saved logo, or downloads and saves it. A logo of another shape is never saved or returned. */
export async function officialLogo({ file, sha256 }: LogoSource): Promise<LogoPaths> {
  const saved = await readIfExists(file);
  const svg = saved ?? (await downloadLogo(file));
  if (shapeHash(svg) !== sha256) {
    throw new Error(
      saved === null
        ? `The logo that Spotify distributes has changed, so it was not used. Check the guidelines and update tools/spotifyLogo.ts. ${byHand(file)}`
        : `${file} is not the expected Spotify logo. Delete it to download the logo again. ${byHand(file)}`,
    );
  }
  if (saved === null) await writeFile(file, svg);
  return parseLogo(svg).paths;
}

/** @param load Tests and the build for e2e pass a fictional logo, so that they never connect to Spotify */
export function spotifyLogo(
  load: () => LogoPaths | Promise<LogoPaths> = () => officialLogo({ file: LOGO_FILE, sha256: LOGO_SHA256 }),
): Plugin {
  const resolved = `\0${MODULE}`;
  return {
    name: 'now-playing-spotify-logo',
    resolveId: (id) => (id === MODULE ? resolved : undefined),
    load: async (id) => (id === resolved ? `export default ${JSON.stringify(await load())};` : undefined),
  };
}
