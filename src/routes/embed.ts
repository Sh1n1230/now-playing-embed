/**
 * GET /embed — the card as a page for iframes.
 *
 * The server draws the card, and the script of the page (src/embed) loads this page again to keep it up to date.
 * Track information never leaves the Worker without the logo and the link (no JSON; #98).
 */
import type { Context } from 'hono';
import { config } from '../config.js';
import { collectNowPlaying, logCollectFailure } from '../core/collect.js';
import { EMBED_PAGE_CSP } from '../http/securityHeaders.js';
import { readEmbedOptions } from '../render/embedOptions.js';
import { renderEmbedPage } from '../render/page.js';
import { SpotifyRateLimitError } from '../spotify/client.js';
import type { NowPlayingResponse } from '../types/index.js';

export async function embedRoute(c: Context): Promise<Response> {
  try {
    return sendEmbedPage(c, await collectNowPlaying(), 200);
  } catch (err) {
    logCollectFailure(err);
    // The script waits for Retry-After before it asks again (src/embed/polling.ts)
    if (err instanceof SpotifyRateLimitError) c.header('Retry-After', String(err.retryAfter));
    // Not 2xx, so that the script can tell a failure from a card. The iframe still shows the page
    return sendEmbedPage(c, null, 503);
  }
}

/** Also for a request over the rate limit (src/app.ts), which shows the cached track or the "could not load" card. */
export function sendEmbedPage(c: Context, nowPlaying: NowPlayingResponse | null, status: 200 | 429 | 503): Response {
  c.header('Content-Security-Policy', EMBED_PAGE_CSP);
  // The page holds track information. Keep it out of CDNs and browsers along the way (only the nowPlayingCache of the Worker holds it)
  c.header('Cache-Control', 'no-store');
  const options = readEmbedOptions((name) => c.req.query(name));
  return c.html(renderEmbedPage({ options, nowPlaying, timeZone: config.timeZone }), status);
}
