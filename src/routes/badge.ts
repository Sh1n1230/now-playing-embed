/** GET /badge.svg — the card as an SVG that also works in READMEs. */
import type { Context } from 'hono';
import { artCache, artFailureCache } from '../cache/index.js';
import { config } from '../config.js';
import { collectNowPlayingOrNull } from '../core/collect.js';
import { CARD_ART_SIZE, albumArtAtSize } from '../render/albumArt.js';
import { renderNowPlayingCard, renderUnavailableCard } from '../render/card.js';
import { fetchImageDataUri } from '../render/image.js';
import { resolveThemeOption } from '../render/theme.js';

/** CSP for when the SVG is opened directly. The image is embedded as a data URI, so nothing external is needed. */
const SVG_CSP = "default-src 'none'; img-src data:; style-src 'unsafe-inline'";

function sendSvg(c: Context, svg: string): Response {
  return c.body(svg, 200, {
    'Content-Type': 'image/svg+xml; charset=utf-8',
    // Keep GitHub's camo from holding on to old cards. camo runs on Fastly, which ignores no-store and no-cache and,
    // without max-age, keeps the response for its fallback TTL (several minutes were measured in #63).
    // https://www.fastly.com/documentation/guides/concepts/edge-state/cache/cache-freshness/
    'Cache-Control': 'max-age=0, no-cache, no-store, must-revalidate',
    'Content-Security-Policy': SVG_CSP,
  });
}

/**
 * The "could not load" card. GitHub's camo does not show images unless the status is 2xx,
 * so failures return 200 too, and a header tells that it failed.
 */
function unavailableBadge(c: Context): Response {
  c.header('X-Now-Playing-Error', 'spotify_unavailable');
  return sendSvg(c, renderUnavailableCard(resolveThemeOption(c.req.query('theme'))));
}

/** Failed fetches (null) are remembered only for a short time. fetchImageDataUri does not throw. */
async function cachedArt(url: string): Promise<string | null> {
  const target = albumArtAtSize(url, CARD_ART_SIZE);
  const cached = artCache.get(target);
  if (cached) return cached;
  if (artFailureCache.get(target)) return null;
  const dataUri = await fetchImageDataUri(target);
  if (dataUri) artCache.set(target, dataUri);
  else artFailureCache.set(target, true);
  return dataUri;
}

export async function badgeRoute(c: Context): Promise<Response> {
  const nowPlaying = await collectNowPlayingOrNull();
  if (!nowPlaying) return unavailableBadge(c);

  const artUrl = nowPlaying.track?.album_art_url;
  return sendSvg(
    c,
    renderNowPlayingCard({
      nowPlaying,
      artDataUri: artUrl ? await cachedArt(artUrl) : null,
      theme: resolveThemeOption(c.req.query('theme')),
      timeZone: config.timeZone,
    })
  );
}
