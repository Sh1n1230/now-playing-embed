/**
 * GET /open — redirects to the Spotify page of the track shown on the card.
 *
 * The link of a README image cannot change with the track, so this is used as [![](…/badge.svg)](…/open).
 * If the track changes after the image was displayed, the redirect goes to the new track.
 */
import type { Context } from 'hono';
import { collectNowPlayingOrNull } from '../core/collect.js';

const SPOTIFY = 'https://open.spotify.com';

export async function openRoute(c: Context): Promise<Response> {
  return redirectToSpotify(c, (await collectNowPlayingOrNull())?.track?.spotify_url);
}

/** Only redirects to Spotify. Goes to its home page when there is no track or the track could not be loaded. */
export function redirectToSpotify(c: Context, url = ''): Response {
  c.header('Cache-Control', 'no-store');
  return c.redirect(url.startsWith(`${SPOTIFY}/`) ? url : `${SPOTIFY}/`, 302);
}
