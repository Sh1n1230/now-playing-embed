/** Starts a Worker and a site of someone who uses the card, both new for each test (the Worker caches what it fetched). */
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { test as base } from '@playwright/test';

import { ARTWORK, startWorker } from './worker.js';

export interface Site {
  /** Listed in CORS_ORIGIN */
  origin: string;
  /** The same site under another origin, which is not listed */
  unlistedOrigin: string;
  /** Sets the body of its page */
  serve: (body: string) => void;
}

interface Fixtures {
  site: Site;
  /** Origin of the Worker */
  card: string;
  /** What the browser reported as errors, such as violations of the CSP and requests that CORS blocked */
  browserErrors: string[];
}

export const test = base.extend<Fixtures>({
  // Playwright requires a destructured first argument, even for fixtures that depend on nothing
  // eslint-disable-next-line no-empty-pattern
  site: async ({}, use) => {
    let html = '';
    const server = createServer((_request, response) => {
      response.setHeader('content-type', 'text/html; charset=utf-8').end(html);
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;
    await use({
      origin: `http://127.0.0.1:${port}`,
      unlistedOrigin: `http://localhost:${port}`,
      serve: (body) => {
        html = `<!doctype html><link rel="icon" href="data:,"><title>A site</title>${body}`;
      },
    });
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  },

  card: async ({ site }, use) => {
    const worker = await startWorker(site.origin);
    await use(worker.origin);
    await worker.stop();
  },

  browserErrors: async ({ page }, use) => {
    const errors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('pageerror', (error) => errors.push(error.message));
    await use(errors);
  },

  // The browser loads the artwork from Spotify's CDN by itself. Answer that here, and let nothing else leave this machine
  context: async ({ context }, use) => {
    await context.route(
      (url) => !['127.0.0.1', 'localhost'].includes(url.hostname),
      (route) =>
        new URL(route.request().url()).hostname === 'i.scdn.co'
          ? route.fulfill({ contentType: 'image/png', body: ARTWORK })
          : route.abort(),
    );
    await use(context);
  },
});

export { expect } from '@playwright/test';
