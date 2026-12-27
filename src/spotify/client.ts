import { getAccessToken, SpotifyAuthError } from './auth.js';
import { fetchWithTimeout, readBodyText, SPOTIFY_TIMEOUT_MS } from './timeout.js';
import { discardBody } from '../util/body.js';
import { SpotifyApiError, SpotifyRateLimitError, errorReason, parseRetryAfter } from './errors.js';

export { SpotifyAuthError } from './auth.js';
export { SpotifyNetworkError, SpotifyTimeoutError } from './timeout.js';
export { MAX_RETRY_AFTER_SECONDS, SpotifyApiError, SpotifyRateLimitError, parseRetryAfter } from './errors.js';

const BASE_URL = 'https://api.spotify.com/v1';

/**
 * Reads the body of a spotifyFetch() response as JSON. Null if the body is empty (a 202 or an empty 200
 * can then be handled like "nothing is playing"). A body that is not JSON becomes SpotifyApiError (502),
 * and a timeout while reading becomes SpotifyTimeoutError (504).
 */
export async function readSpotifyJson<T>(res: Response, path: string): Promise<T | null> {
  const text = await readBodyText(res, path, SPOTIFY_TIMEOUT_MS);
  if (!text.trim()) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new SpotifyApiError(res.status, path, 'The response is not JSON');
  }
}

/**
 * After a 429 from Spotify, do not call its API until Retry-After has passed (calling on could extend the limit).
 * https://developer.spotify.com/documentation/web-api/concepts/rate-limits
 * Refreshing the token (accounts.spotify.com) uses another host, so auth.ts keeps its own time. The state is per isolate.
 *
 * An exceeded quota must not be retried automatically "until the time specified in the Retry-After header has passed"
 * (Quotas & Rate Limits). That time is when calls resume, as for the short-term limit (#107; docs/troubleshooting.md).
 */
let rateLimitedUntil = 0;

/** For tests. Forgets until when Spotify must not be called. */
export function resetSpotifyRateLimit(): void {
  rateLimitedUntil = 0;
}

async function spotifyFetchOnce(path: string, token: string): Promise<Response> {
  return fetchWithTimeout(
    `${BASE_URL}${path}`,
    { headers: { Authorization: `Bearer ${token}` } },
    SPOTIFY_TIMEOUT_MS,
    path,
  );
}

export async function spotifyFetch(path: string): Promise<Response | null> {
  const waitMs = rateLimitedUntil - Date.now();
  if (waitMs > 0) throw new SpotifyRateLimitError(Math.ceil(waitMs / 1000));

  let token = await getAccessToken();
  let res = await spotifyFetchOnce(path, token);

  if (res.status === 401) {
    await discardBody(res);
    token = await getAccessToken(true, token);
    res = await spotifyFetchOnce(path, token);
    if (res.status === 401) {
      await discardBody(res);
      throw new SpotifyAuthError();
    }
  }

  if (res.status === 429) {
    const retryAfter = parseRetryAfter(res.headers.get('Retry-After'));
    rateLimitedUntil = Date.now() + retryAfter * 1000;
    // Only an exceeded quota has "reason": "QUOTA_EXCEEDED" in the body. Both wait for Retry-After, but the log tells them apart
    const isQuota = (await readBodyText(res, path, SPOTIFY_TIMEOUT_MS).catch(() => '')).includes('QUOTA_EXCEEDED');
    console.warn(
      `[spotify] ${isQuota ? 'Quota' : 'Short-term rate limit'} exceeded. Not calling Spotify for ${retryAfter} seconds.`,
    );
    throw new SpotifyRateLimitError(retryAfter);
  }

  // 204 (no body) when nothing is playing or there is no device
  if (res.status === 204) return null;

  // Without this check, callers would read `data.items` as undefined
  // and fail with a TypeError that hides the cause.
  if (!res.ok) {
    throw new SpotifyApiError(
      res.status,
      path,
      errorReason(await readBodyText(res, path, SPOTIFY_TIMEOUT_MS).catch(() => '')),
    );
  }

  return res;
}
