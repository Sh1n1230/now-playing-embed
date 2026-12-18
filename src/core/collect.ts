/** Collects the playback state. Every route gets the same value from here. */
import { fetchOnce } from '../cache/fetchOnce.js';
import { MissingConfigError } from '../config.js';
import { failureCache, nowPlayingCache } from '../cache/index.js';
import { SpotifyApiError, SpotifyAuthError, SpotifyNetworkError, SpotifyTimeoutError } from '../spotify/client.js';
import { fetchNowPlaying } from '../spotify/nowPlaying.js';
import { fetchRecentlyPlayed, type RecentlyPlayedData } from '../spotify/recentlyPlayed.js';
import type { NowPlayingResponse } from '../types/index.js';

const CACHE_KEY = 'now-playing';

export function collectNowPlaying(): Promise<NowPlayingResponse> {
  return fetchOnce(CACHE_KEY, readRemembered, fetchAndRemember);
}

/** The value that cards were drawn with in the last 30 seconds, if any. Never calls Spotify. */
export function cachedNowPlaying(): NowPlayingResponse | undefined {
  return nowPlayingCache.get(CACHE_KEY);
}

function readRemembered(): NowPlayingResponse | undefined {
  const cached = cachedNowPlaying();
  if (cached) return cached;
  const failure = failureCache.get(CACHE_KEY);
  if (failure) throw failure;
  return undefined;
}

async function fetchAndRemember(): Promise<NowPlayingResponse> {
  try {
    const response = { ...(await fetchCurrentOrLast()), fetched_at: new Date().toISOString() };
    nowPlayingCache.set(CACHE_KEY, response);
    return response;
  } catch (err) {
    const failure = failureToRemember(err);
    if (failure) failureCache.set(CACHE_KEY, failure);
    throw err;
  }
}

/**
 * Failures to remember for a short time instead of calling Spotify again. Excludes 429 and authentication failures while
 * refreshing the token (invalid_grant and so on), because spotify/client.ts and auth.ts remember those themselves.
 */
function failureToRemember(err: unknown): Error | null {
  // Still 401 with a new token. Mark the remembered one as repeated, so that the log does not repeat the same advice
  if (err instanceof SpotifyAuthError)
    return err.reason === 'unauthorized' ? new SpotifyAuthError(err.reason, true) : null;
  const isOutage =
    err instanceof SpotifyApiError || err instanceof SpotifyNetworkError || err instanceof SpotifyTimeoutError;
  return isOutage ? err : null;
}

/**
 * Looks for the playing track, then the paused track, then the latest track in the playback history.
 * While something other than a track plays (such as a podcast), returns the last played track with its time, not as playing.
 */
async function fetchCurrentOrLast(): Promise<Omit<NowPlayingResponse, 'fetched_at'>> {
  const current = await fetchNowPlaying();
  if (current) {
    const { isPlaying, track, changedAt } = current;
    return { is_playing: isPlaying, track, played_at: isPlaying ? null : toMinute(changedAt.toISOString()) };
  }
  const last = await lastPlayedOrNull();
  return { is_playing: false, track: last?.track ?? null, played_at: last?.playedAt ? toMinute(last.playedAt) : null };
}

/**
 * Cuts a time down to the minute. The cards show only minutes, and seconds in the datetime attribute would only help
 * someone guess the owner's daily routine (docs/display-rules.md, "Times").
 */
function toMinute(iso: string): string {
  return new Date(Math.floor(Date.parse(iso) / 60_000) * 60_000).toISOString();
}

/** We already know that nothing is playing, so a missing history is not a failure. It becomes a card without a track. */
async function lastPlayedOrNull(): Promise<RecentlyPlayedData | null> {
  try {
    return await fetchRecentlyPlayed();
  } catch (err) {
    console.warn('[spotify] Could not fetch the playback history:', err instanceof Error ? err.message : err);
    return null;
  }
}

/** For /badge.svg and /open, which only need to know whether there is a track. Logs the failure and returns null. */
export async function collectNowPlayingOrNull(): Promise<NowPlayingResponse | null> {
  try {
    return await collectNowPlaying();
  } catch (err) {
    logCollectFailure(err);
    return null;
  }
}

/** Logs why collectNowPlaying() failed. The cards show only that the track could not be loaded. */
export function logCollectFailure(err: unknown): void {
  // Do not log the same advice on every view: src/worker.ts has already logged missing settings, and a remembered
  // authentication failure (Spotify was not called) was logged the first time
  if (err instanceof MissingConfigError || (err instanceof SpotifyAuthError && err.repeated)) return;
  console.error('[spotify] Could not fetch the playback state:', err instanceof Error ? err.message : err);
}
