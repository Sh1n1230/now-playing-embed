/** The file that `npm run build` makes from src/embed (tools/embedScript.ts). browser.test.ts checks how the card behaves. */
import { gzipSync } from 'node:zlib';
import { JSDOM } from 'jsdom';
import { beforeAll, expect, it, vi } from 'vitest';

import { bundleEmbedScript } from '../../tools/embedScript.js';
import { aNowPlaying, jsonOk } from './support.js';

/** Every viewer of a site with the card downloads it, so limit its size (with gzip) */
const MAX_GZIP_BYTES = 8 * 1024;

let code = '';
beforeAll(async () => {
  code = await bundleEmbedScript();
});

it('stays within the size limit', () => {
  expect(gzipSync(code).length).toBeLessThanOrEqual(MAX_GZIP_BYTES);
});

it('contains only ASCII, so that it also works on sites that are not in UTF-8', () => {
  expect(code).not.toMatch(/[\u0080-\uffff]/);
  expect(code).toContain('\\u00b7');
});

it('draws the card of the tag that loaded it, without leaving anything in the global scope', async () => {
  const { window } = new JSDOM('<body><script type="text/plain" src="https://card.example/embed.js"></script></body>', {
    runScripts: 'outside-only',
    pretendToBeVisual: true, // otherwise the document counts as hidden, and no requests are made
  });
  const { document } = window;
  Object.defineProperty(document, 'currentScript', { value: document.querySelector('script') });
  window.fetch = vi.fn(() => Promise.resolve(jsonOk(aNowPlaying())));
  const before = Object.keys(window);
  window.eval(code);
  await vi.waitFor(() => {
    expect(document.querySelector('.now-playing-embed')?.shadowRoot?.querySelector('.track')?.textContent).toBe(
      'Midnight Drive',
    );
  });
  expect(Object.keys(window)).toEqual(before);
  window.close();
});

it('warns instead of doing nothing when it cannot tell which tag loaded it (type="module")', () => {
  const { window } = new JSDOM('<body></body>', { runScripts: 'outside-only' });
  const warn = vi.spyOn(window.console, 'warn').mockImplementation(() => {});
  window.eval(code);
  expect(warn).toHaveBeenCalledWith(expect.stringContaining('type="module" is not supported'));
  expect(window.document.querySelector('.now-playing-embed')).toBeNull();
  window.close();
});
