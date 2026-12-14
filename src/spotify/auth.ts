import { config } from '../config.js';
import { SpotifyApiError, SpotifyRateLimitError, errorReason, parseRetryAfter } from './errors.js';
import { fetchWithTimeout, readBodyText, SPOTIFY_TIMEOUT_MS } from './timeout.js';
import { discardBody } from '../util/body.js';

const TOKEN_URL = 'https://accounts.spotify.com/api/token';
/** Short name of the token endpoint for error messages and logs */
const TOKEN_PATH = '/api/token';

/** Lifetime (seconds) of an access token when expires_in is missing or invalid. Spotify's default is 3600. */
const DEFAULT_EXPIRES_IN_SECONDS = 3600;
/** How long before expiry to refresh (seconds). At most half of the lifetime for short-lived tokens. */
const EXPIRY_MARGIN_SECONDS = 60;

interface TokenState {
  accessToken: string;
  expiresAt: number;
}

let tokenState: TokenState | null = null;

/**
 * The new refresh_token, if Spotify returned one when refreshing. This isolate uses it
 * from then on (so that it keeps working even if the old one expires).
 */
let rotatedRefreshToken: string | null = null;

/**
 * An authentication failure that only a change of configuration can fix (invalid_grant, invalid_client), and the credentials it happened with.
 * While the credentials stay the same, return the same failure without calling the token endpoint (Spotify asks not to
 * retry the refresh after invalid_grant). Try again once they change.
 * https://developer.spotify.com/documentation/web-api/tutorials/refreshing-tokens
 */
let rememberedFailure: { credentials: string; reason: SpotifyAuthFailure } | null = null;

/** For tests. Discards the access token and the remembered authentication failure. */
export function resetAccessToken(): void {
  tokenRateLimitedUntil = 0;
  tokenState = null;
  rotatedRefreshToken = null;
  rememberedFailure = null;
}

/** Key for comparing sets of credentials. The values themselves are never exposed. */
function credentialsKey(refreshToken: string): string {
  return [config.spotify.clientId, config.spotify.clientSecret, refreshToken].join('\n');
}

/**
 * Authentication failures. They persist until the configuration (refresh_token, or Client ID and Secret) is fixed.
 *
 * - `invalid_grant`: the refresh_token expired or was revoked (access removed, Secret rotated, and so on)
 * - `invalid_client`: the Client ID or Client Secret is wrong
 * - `unauthorized`: the Spotify API returns 401 even with a new token
 *
 * client.ts imports this file, so to avoid a cycle these are defined here and re-exported from client.ts.
 */
export type SpotifyAuthFailure = 'invalid_grant' | 'invalid_client' | 'unauthorized';

export class SpotifyAuthError extends Error {
  reason: SpotifyAuthFailure;
  /** Returned from memory (Spotify was not called). Used to avoid logging the same advice again */
  repeated: boolean;
  constructor(reason: SpotifyAuthFailure = 'unauthorized', repeated = false) {
    super(describeAuthFailure(reason));
    this.name = 'SpotifyAuthError';
    this.reason = reason;
    this.repeated = repeated;
  }
}

function describeAuthFailure(reason: SpotifyAuthFailure): string {
  switch (reason) {
    case 'invalid_grant':
      return 'The Spotify refresh_token is not valid (invalid_grant). Run `npm run setup` to get a new one.';
    case 'invalid_client':
      return 'The Spotify Client ID or Client Secret is wrong (invalid_client). Check the configuration.';
    default:
      return 'Spotify authentication failed (unauthorized). Spotify returned 401 even with a new token, so a scope may be missing or access may have been removed. Run `npm run setup` to authorize again.';
  }
}

/**
 * Picks out failures of the token endpoint that are caused by the configuration.
 * The response has the form of RFC 6749 5.2 (`{"error":"invalid_grant", ...}`).
 */
function authFailureOf(status: number, body: string): SpotifyAuthFailure | null {
  if (status !== 400 && status !== 401) return null;
  let error: unknown;
  try {
    error = (JSON.parse(body) as { error?: unknown }).error;
  } catch {
    return null;
  }
  return error === 'invalid_grant' || error === 'invalid_client' ? error : null;
}

/** After a 429 while refreshing the token, send nothing until this time. */
let tokenRateLimitedUntil = 0;

/** Refreshes the access token and keeps it in tokenState, together with a rotated refresh_token. */
async function refreshAccessToken(): Promise<TokenState> {
  const waitMs = tokenRateLimitedUntil - Date.now();
  if (waitMs > 0) throw new SpotifyRateLimitError(Math.ceil(waitMs / 1000));

  const refreshToken = rotatedRefreshToken ?? config.spotify.refreshToken;
  const stateAtStart = tokenState;
  const credentials = Buffer.from(
    `${config.spotify.clientId}:${config.spotify.clientSecret}`
  ).toString('base64');

  const res = await fetchWithTimeout(
    TOKEN_URL,
    {
      method: 'POST',
      headers: {
        Authorization: `Basic ${credentials}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
      }),
    },
    SPOTIFY_TIMEOUT_MS,
    TOKEN_URL
  );

  if (!res.ok) {
    // Pass on Retry-After of a 429, as for the Spotify API
    if (res.status === 429) {
      await discardBody(res);
      const retryAfter = parseRetryAfter(res.headers.get('Retry-After'));
      tokenRateLimitedUntil = Date.now() + retryAfter * 1000;
      throw new SpotifyRateLimitError(retryAfter);
    }
    const body = await readBodyText(res, TOKEN_PATH, SPOTIFY_TIMEOUT_MS);
    const failure = authFailureOf(res.status, body);
    if (failure) {
      // Refreshes can overlap (see getAccessToken). If another one succeeded meanwhile, it may have rotated the refresh_token,
      // which explains this failure. The credentials in use now still work, so keep them and use the token of that refresh
      if (tokenState && tokenState !== stateAtStart) return tokenState;
      rememberedFailure = { credentials: credentialsKey(refreshToken), reason: failure };
      // If the rotated refresh_token failed, drop it. If the configured one has been fixed, the next attempt uses that
      rotatedRefreshToken = null;
      throw new SpotifyAuthError(failure);
    }
    // 5xx and the like are not configuration problems, so they are not authentication errors. SpotifyApiError gives them a 502 and
    // a log with the reason, like failures of the Spotify API
    throw new SpotifyApiError(res.status, TOKEN_PATH, errorReason(body));
  }

  const text = await readBodyText(res, TOKEN_PATH, SPOTIFY_TIMEOUT_MS);
  let data: { access_token?: unknown; expires_in?: unknown; refresh_token?: unknown };
  try {
    data = JSON.parse(text) as typeof data;
  } catch {
    throw new SpotifyApiError(res.status, TOKEN_PATH, 'The response is not JSON');
  }
  if (typeof data.access_token !== 'string' || data.access_token === '') {
    throw new SpotifyApiError(res.status, TOKEN_PATH, 'The response has no access_token');
  }
  /** The refresh_token is not always returned. If it is missing, keep using the current one. */
  if (typeof data.refresh_token === 'string' && data.refresh_token && data.refresh_token !== refreshToken) {
    adoptRotatedRefreshToken(data.refresh_token);
  }
  // A missing or invalid expires_in would make the expiry NaN and cause a refresh on every call
  const expiresIn =
    typeof data.expires_in === 'number' && Number.isFinite(data.expires_in) && data.expires_in > 0
      ? data.expires_in
      : DEFAULT_EXPIRES_IN_SECONDS;
  const margin = Math.min(EXPIRY_MARGIN_SECONDS, expiresIn / 2);
  tokenState = {
    accessToken: data.access_token,
    expiresAt: Date.now() + (expiresIn - margin) * 1000,
  };
  return tokenState;
}

/**
 * Spotify rotated the refresh_token. Once the old one expires, everything would suddenly stop with
 * invalid_grant, so this isolate uses the new one and tells the operator to update the registered value
 * (a Worker cannot change its own secrets). The value is never logged.
 * https://developer.spotify.com/documentation/web-api/tutorials/refreshing-tokens
 */
function adoptRotatedRefreshToken(token: string): void {
  rotatedRefreshToken = token;
  console.warn(
    '[spotify] Spotify issued a new refresh_token. This isolate uses the new one, ' +
      'but the registered SPOTIFY_REFRESH_TOKEN is still the old one. ' +
      'Run `npm run setup` and register it again.'
  );
}

/**
 * @param forceRefresh Refresh after a 401
 * @param staleToken The token that got the 401. If another request has already replaced it, do not refresh again
 */
export async function getAccessToken(forceRefresh = false, staleToken?: string): Promise<string> {
  const replaced = staleToken !== undefined && tokenState?.accessToken !== staleToken;
  if ((!forceRefresh || replaced) && tokenState && Date.now() < tokenState.expiresAt) {
    return tokenState.accessToken;
  }
  if (rememberedFailure) {
    if (rememberedFailure.credentials === credentialsKey(rotatedRefreshToken ?? config.spotify.refreshToken)) {
      throw new SpotifyAuthError(rememberedFailure.reason, true);
    }
    rememberedFailure = null;
  }
  // Do not share a refresh in progress (src/cache/index.ts explains why). Only the fetched value (tokenState) is shared
  return (await refreshAccessToken()).accessToken;
}
