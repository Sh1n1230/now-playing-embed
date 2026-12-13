/** GET /badge.svg — README にも貼れる SVG のカード。 */
import type { Context } from 'hono';
import { artCache } from '../cache/index.js';
import { collectNowPlaying } from '../core/collect.js';
import { renderNowPlayingCard, renderUnavailableCard } from '../render/card.js';
import { albumArtAtSize, fetchImageDataUri } from '../render/image.js';
import { resolveTheme } from '../render/theme.js';
import { SpotifyAuthError } from '../spotify/client.js';
import type { NowPlayingResponse } from '../types/index.js';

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
 * 失敗でも 200 で返し、理由はヘッダーで示す。
 */
export function unavailableBadge(c: Context, reason: 'rate_limited' | 'spotify_unavailable'): Response {
  c.header('X-Now-Playing-Error', reason);
  return sendSvg(c, renderUnavailableCard(resolveTheme(c.req.query('theme'))));
}

/** 取得の失敗（null）はキャッシュしない。fetchImageDataUri は投げない。 */
async function cachedArt(url: string): Promise<string | null> {
  const target = albumArtAtSize(url, ART_SIZE);
  const cached = artCache.get(target);
  if (cached) return cached;
  const dataUri = await fetchImageDataUri(target);
  if (dataUri) artCache.set(target, dataUri);
  return dataUri;
}

export async function badgeRoute(c: Context): Promise<Response> {
  let nowPlaying: NowPlayingResponse;
  try {
    nowPlaying = await collectNowPlaying();
  } catch (err) {
    // 覚えていた認証の失敗を返しただけのとき（Spotify は呼んでいない）は、表示のたびに同じ案内を出さない
    if (!(err instanceof SpotifyAuthError && err.repeated)) {
      console.error('[badge] 再生状況を取得できませんでした:', err instanceof Error ? err.message : err);
    }
    return unavailableBadge(c, 'spotify_unavailable');
  }

  const artUrl = nowPlaying.track?.album_art_url;
  return sendSvg(
    c,
    renderNowPlayingCard({
      nowPlaying,
      artDataUri: artUrl ? await cachedArt(artUrl) : null,
      theme: resolveTheme(c.req.query('theme')),
    })
  );
}
