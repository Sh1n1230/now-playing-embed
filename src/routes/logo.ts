/** GET /spotify-logo.svg?theme=dark|light — the Spotify logo shown on the cards of /embed. */
import type { Context } from 'hono';
import { renderSpotifyLogo } from '../render/spotifyLogo.js';
import { resolveTheme } from '../render/theme.js';

export function logoRoute(c: Context): Response {
  return c.body(renderSpotifyLogo(resolveTheme(c.req.query('theme'))), 200, {
    'Content-Type': 'image/svg+xml; charset=utf-8',
    'Cache-Control': 'public, max-age=86400',
    'Content-Security-Policy': "default-src 'none'",
  });
}
