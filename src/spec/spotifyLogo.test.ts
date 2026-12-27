/** How the build gets the Spotify logo (tools/spotifyLogo.ts). The archive here is made up, and nothing connects to Spotify. */
import { strToU8, zipSync } from 'fflate';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { LOGO_FILE, officialLogo, shapeHash } from '../../tools/spotifyLogo.js';

const svg = (d: string) =>
  `<svg id="a" viewBox="0 0 20 10"><defs><style>.b{fill:#fff;}</style></defs><path class="b" d="${d}"/><path class="b" d="m1,1Z"/></svg>`;
const LOGO = svg('m0,0h9Z');

let folder = '';
let file = '';
beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'logo-'));
  file = join(folder, 'logo.svg');
});
afterEach(() => rm(folder, { recursive: true }));

const read = () => officialLogo({ file, sha256: shapeHash(LOGO) });
const saved = () => readFile(file, 'utf8').catch(() => null);

function givenArchive(files: Record<string, string>) {
  const zip = zipSync(Object.fromEntries(Object.entries(files).map(([name, text]) => [name, strToU8(text)])));
  const fetch = vi.fn(() => Promise.resolve(new Response(zip)));
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

it('downloads the logo once, and reuses the saved file', async () => {
  const fetch = givenArchive({ 'Other.svg': svg('m5,5Z'), 'Full_Logo_White_RGB.svg': LOGO });
  expect(await read()).toEqual(['m0,0h9Z', 'm1,1Z']);
  expect(await read()).toEqual(['m0,0h9Z', 'm1,1Z']);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(await saved()).toBe(LOGO);
});

it('stops the build without saving anything when Spotify distributes another shape', async () => {
  givenArchive({ 'Full_Logo_White_RGB.svg': svg('m7,7Z') });
  await expect(read()).rejects.toThrow(/has changed.*save its Full_Logo_White_RGB\.svg as /);
  expect(await saved()).toBeNull();
});

it('does not use or replace a saved file of another shape', async () => {
  const fetch = givenArchive({ 'Full_Logo_White_RGB.svg': LOGO });
  await writeFile(file, svg('m7,7Z'));
  await expect(read()).rejects.toThrow(/is not the expected Spotify logo/);
  expect(await saved()).toBe(svg('m7,7Z'));
  expect(fetch).not.toHaveBeenCalled();
});

it.each([
  [
    'the server answers with an error',
    () => vi.stubGlobal('fetch', () => Promise.resolve(new Response('', { status: 404 }))),
  ],
  ['the archive has no logo', () => givenArchive({ 'Other.svg': LOGO })],
  ['the answer is not an archive', () => vi.stubGlobal('fetch', () => Promise.resolve(new Response('<html>')))],
])('says how to go on by hand when %s', async (_name, given) => {
  given();
  await expect(read()).rejects.toThrow(/Could not download the Spotify logo.*save its Full_Logo_White_RGB\.svg as /);
  expect(await saved()).toBeNull();
});

it('keeps the logo out of Git', async () => {
  expect(LOGO_FILE.endsWith('/.spotify-logo.svg')).toBe(true);
  expect((await readFile('.gitignore', 'utf8')).split('\n')).toContain('.spotify-logo.svg');
});
