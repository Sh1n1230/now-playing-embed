/**
 * GET /open — カードに出ている曲の Spotify のページへ転送する。
 *
 * README の画像はリンク先を曲ごとに変えられないので、[![](…/badge.svg)](…/open) の形で使う。
 * 画像を表示した後に曲が変わると、転送先は新しい曲になる。
 */
import type { Context } from 'hono';
import { collectNowPlayingOrNull } from '../core/collect.js';

const SPOTIFY = 'https://open.spotify.com';

export async function openRoute(c: Context): Promise<Response> {
  return redirectToSpotify(c, (await collectNowPlayingOrNull())?.track?.spotify_url);
}

/** 転送先は Spotify に限る。曲が無い・取得できないときはトップページへ送る。 */
export function redirectToSpotify(c: Context, url = ''): Response {
  c.header('Cache-Control', 'no-store');
  return c.redirect(url.startsWith(`${SPOTIFY}/`) ? url : `${SPOTIFY}/`, 302);
}
