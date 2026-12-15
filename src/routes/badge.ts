/** GET /badge.svg — the card as an SVG that also works in READMEs. */
import type { Context } from 'hono';
import { fetchOnce } from '../cache/fetchOnce.js';
import { artCache, artFailureCache } from '../cache/index.js';
import { config } from '../config.js';
import { collectNowPlayingOrNull } from '../core/collect.js';
import { CARD_ART_SIZE, albumArtAtSize } from '../render/albumArt.js';
import { renderNowPlayingCard, renderUnavailableCard } from '../render/card.js';
import { fetchImageDataUri } from '../render/image.js';
import { resolveThemeOption } from '../render/theme.js';
import { Deadline } from '../util/deadline.js';

/**
 * How long a view may wait in total. The calls to Spotify and for the artwork have their own timeouts, which add up to 35 seconds,
 * but camo gives up earlier and then the README shows a broken image. GitHub does not document how long camo waits.
 * The open-source version waited 10 seconds by default, so this stays below that.
 */
export const BADGE_DEADLINE_MS = 8_000;

/** CSP for when the SVG is opened directly. The image is embedded as a data URI, so nothing external is needed. */
const SVG_CSP = "default-src 'none'; img-src data:; style-src 'unsafe-inline'";

function sendSvg(c: Context, svg: string): Response {
  return c.body(svg, 200, {
    'Content-Type': 'image/svg+xml; charset=utf-8',
    // Keep GitHub's camo from holding on to old cards. camo runs on Fastly, which is not documented to honor no-store or no-cache
    // alone: without max-age, it keeps the response for its fallback TTL (several minutes were measured in #63).
    // Fastly does not store private responses, and max-age=0 gives them no lifetime either.
    // https://www.fastly.com/documentation/guides/concepts/edge-state/cache/cache-freshness/
    'Cache-Control': 'private, max-age=0, no-cache, no-store, must-revalidate',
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
function cachedArt(url: string): Promise<string | null> {
  const target = albumArtAtSize(url, CARD_ART_SIZE);
  return fetchOnce(
    target,
    () => artCache.get(target) ?? (artFailureCache.get(target) ? null : undefined),
    async () => {
      const dataUri = await fetchImageDataUri(target);
      if (dataUri) artCache.set(target, dataUri);
      else artFailureCache.set(target, true);
      return dataUri;
    }
  );
}

/**
 * Lets work continue after the response, so that a slow result (or failure) still reaches the cache and the next view does not
 * wait for it again. Workers stop everything else once the response has been sent.
 */
function finishInBackground<T>(c: Context, work: Promise<T>): Promise<T> {
  // Only the Worker has an execution context, and Hono throws without one (as in the specs)
  try {
    c.executionCtx.waitUntil(work);
  } catch {
    // Nothing to keep alive
  }
  return work;
}

export async function badgeRoute(c: Context): Promise<Response> {
  const deadline = new Deadline(BADGE_DEADLINE_MS);
  const nowPlaying = await deadline.resultOr(finishInBackground(c, collectNowPlayingOrNull()), null);
  if (!nowPlaying) return unavailableBadge(c);

  const artUrl = nowPlaying.track?.album_art_url;
  const artDataUri = artUrl ? await deadline.resultOr(finishInBackground(c, cachedArt(artUrl)), null) : null;
  return sendSvg(
    c,
    renderNowPlayingCard({
      nowPlaying,
      artDataUri,
      theme: resolveThemeOption(c.req.query('theme')),
      timeZone: config.timeZone,
    })
  );
}
