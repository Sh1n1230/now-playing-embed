/** GET /badge.svg — README にも貼れる SVG のカード。 */
import type { Context } from 'hono';
import { artCache, artFailureCache } from '../cache/index.js';
import { collectNowPlayingOrNull } from '../core/collect.js';
import { renderNowPlayingCard, renderUnavailableCard } from '../render/card.js';
import { albumArtAtSize, fetchImageDataUri } from '../render/image.js';
import { resolveThemeOption } from '../render/theme.js';

/** SVG を直接開かれたときに備える CSP。画像は data URI で埋めているので外部は一切不要。 */
const SVG_CSP = "default-src 'none'; img-src data:; style-src 'unsafe-inline'";

/** カードには 124px で描く。2倍の画面でもぼやけないよう 300px 版を使う。 */
const ART_SIZE = 300;

function sendSvg(c: Context, svg: string): Response {
  return c.body(svg, 200, {
    'Content-Type': 'image/svg+xml; charset=utf-8',
    // GitHub の camo に古いカードを持たせない
    'Cache-Control': 'no-cache, no-store, must-revalidate',
    'Content-Security-Policy': SVG_CSP,
  });
}

/**
 * 「取得できませんでした」のカード。GitHub の camo は 2xx 以外の画像を表示しないので、
 * 失敗でも 200 で返し、失敗したことはヘッダーで示す。
 */
function unavailableBadge(c: Context): Response {
  c.header('X-Now-Playing-Error', 'spotify_unavailable');
  return sendSvg(c, renderUnavailableCard(resolveThemeOption(c.req.query('theme'))));
}

/** 取得の失敗（null）は短い間だけ覚える。fetchImageDataUri は投げない。 */
async function cachedArt(url: string): Promise<string | null> {
  const target = albumArtAtSize(url, ART_SIZE);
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
    })
  );
}
