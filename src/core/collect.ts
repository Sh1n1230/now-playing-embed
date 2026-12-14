/** 再生状況の収集。どのルートも、ここから同じ値を得る。 */
import { failureCache, nowPlayingCache } from '../cache/index.js';
import { SpotifyApiError, SpotifyAuthError, SpotifyNetworkError, SpotifyTimeoutError } from '../spotify/client.js';
import { fetchNowPlaying } from '../spotify/nowPlaying.js';
import { fetchRecentlyPlayed, type RecentlyPlayedData } from '../spotify/recentlyPlayed.js';
import type { NowPlayingResponse } from '../types/index.js';

const CACHE_KEY = 'now-playing';

export async function collectNowPlaying(): Promise<NowPlayingResponse> {
  const cached = nowPlayingCache.get(CACHE_KEY);
  if (cached) return cached;
  const failure = failureCache.get(CACHE_KEY);
  if (failure) throw failure;

  try {
    const response = { ...(await fetchCurrentOrLast()), fetched_at: new Date().toISOString() };
    nowPlayingCache.set(CACHE_KEY, response);
    return response;
  } catch (err) {
    if (isOutage(err)) failureCache.set(CACHE_KEY, err);
    throw err;
  }
}

/** Spotify 側の障害か。429 と認証の失敗は、spotify/client.ts と auth.ts がそれぞれ覚えている。 */
function isOutage(err: unknown): err is Error {
  return err instanceof SpotifyApiError || err instanceof SpotifyNetworkError || err instanceof SpotifyTimeoutError;
}

/**
 * 再生中の曲 → 一時停止中の曲 → 再生履歴の最新の曲、の順に探す。
 * 曲以外（ポッドキャストなど）の再生中は「最後に聴いた曲」を時刻つきで出す。再生中の曲とは示さない。
 */
async function fetchCurrentOrLast(): Promise<Omit<NowPlayingResponse, 'fetched_at'>> {
  const current = await fetchNowPlaying();
  if (current) {
    const { isPlaying, track, changedAt } = current;
    return { is_playing: isPlaying, track, played_at: isPlaying ? null : changedAt.toISOString() };
  }
  const last = await lastPlayedOrNull();
  return { is_playing: false, track: last?.track ?? null, played_at: last?.playedAt ?? null };
}

/** 再生していないことは分かっているので、履歴が取れなくても失敗にせず、曲なしのカードにする。 */
async function lastPlayedOrNull(): Promise<RecentlyPlayedData | null> {
  try {
    return await fetchRecentlyPlayed();
  } catch (err) {
    console.warn('[spotify] 再生履歴を取得できませんでした:', err instanceof Error ? err.message : err);
    return null;
  }
}

/** JSON のエラーを返せないルート（/badge.svg・/open）向け。失敗はログに出し、null を返す。 */
export async function collectNowPlayingOrNull(): Promise<NowPlayingResponse | null> {
  try {
    return await collectNowPlaying();
  } catch (err) {
    // 覚えていた認証の失敗を返しただけのとき（Spotify は呼んでいない）は、表示のたびに同じ案内を出さない
    if (!(err instanceof SpotifyAuthError && err.repeated)) {
      console.error('[spotify] 再生状況を取得できませんでした:', err instanceof Error ? err.message : err);
    }
    return null;
  }
}
