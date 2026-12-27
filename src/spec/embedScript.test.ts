/** The file that `npm run build` makes from src/embed (tools/embedScript.ts). browser.test.ts checks how the page behaves. */
import { gzipSync } from 'node:zlib';
import { JSDOM } from 'jsdom';
import { beforeAll, expect, it, vi } from 'vitest';

import { bundleEmbedScript } from '../../tools/embedScript.js';
import { readEmbedOptions } from '../render/embedOptions.js';
import { renderEmbedPage } from '../render/page.js';
import { aNowPlaying } from './support.js';

/** Every viewer of a site with the card downloads it, so limit its size (with gzip) */
const MAX_GZIP_BYTES = 4 * 1024;

let code = '';
beforeAll(async () => {
  code = await bundleEmbedScript();
});

it('stays within the size limit', () => {
  expect(gzipSync(code).length).toBeLessThanOrEqual(MAX_GZIP_BYTES);
});

it('contains only ASCII, so that it works even if it is served without a charset', () => {
  expect(code).not.toMatch(/[\u0080-\uffff]/);
});

it('runs on the /embed page without leaving anything in the global scope, and loads only that page again', async () => {
  const page = renderEmbedPage({
    options: readEmbedOptions(() => undefined),
    nowPlaying: aNowPlaying(),
    timeZone: 'UTC',
  });
  const { window } = new JSDOM(page, {
    url: 'https://card.example/embed?theme=dark',
    runScripts: 'outside-only',
    pretendToBeVisual: true, // otherwise the document counts as hidden, and no requests are made
  });
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  try {
    window.setTimeout = setTimeout;
    window.clearTimeout = clearTimeout;
    // jsdom has none
    window.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
    const fetch = vi.fn(() => Promise.resolve(new Response(page)));
    window.fetch = fetch;
    const before = Object.keys(window);
    window.eval(code);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(fetch).toHaveBeenCalledWith('https://card.example/embed?theme=dark', expect.anything());
    expect(Object.keys(window)).toEqual(before);
  } finally {
    vi.useRealTimers();
    window.close();
  }
});
