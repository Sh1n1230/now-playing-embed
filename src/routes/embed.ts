/**
 * GET /embed — page for iframes.
 *
 * embed.js (src/embed) draws the card. This only returns HTML with the query copied to the data-* attributes of embed.js
 * and never calls Spotify. Validation (such as clamping ranges) is also left to embed.js.
 */
import type { Context } from 'hono';
import { EMBED_CACHE_CONTROL, EMBED_PAGE_CSP } from '../http/securityHeaders.js';
import { renderEmbedPage } from '../render/page.js';
import { resolveThemeOption } from '../render/theme.js';

export function embedRoute(c: Context) {
  c.header('Content-Security-Policy', EMBED_PAGE_CSP);
  c.header('Cache-Control', EMBED_CACHE_CONTROL);
  return c.html(
    renderEmbedPage({
      theme: resolveThemeOption(c.req.query('theme')),
      transparent: c.req.query('transparent') === 'true',
      maxWidth: c.req.query('max_width'),
      refresh: c.req.query('refresh'),
    }),
  );
}
