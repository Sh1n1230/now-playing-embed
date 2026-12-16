import type { Context } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { MissingConfigError } from '../config.js';
import {
  SpotifyApiError,
  SpotifyAuthError,
  SpotifyNetworkError,
  SpotifyRateLimitError,
  SpotifyTimeoutError,
} from '../spotify/client.js';

/** Successful response of /api/now-playing. */
export function sendLiveJson(c: Context, data: object): Response {
  // Keep track information out of CDNs and browsers along the way (only the nowPlayingCache of the Worker holds it)
  c.header('Cache-Control', 'no-store');
  return c.json(data);
}

/**
 * The `code` of an error response. The text (error) is for people and may change, so clients should branch on this.
 * /badge.svg cannot return JSON and uses X-Now-Playing-Error instead (src/routes/badge.ts).
 */
export type ErrorCode =
  | 'bad_request'
  | 'not_found'
  | 'rate_limited'
  | 'not_configured'
  | 'spotify_auth_failed'
  | 'spotify_rate_limited'
  | 'spotify_timeout'
  | 'spotify_unreachable'
  | 'spotify_error'
  | 'internal_error';

type ErrorStatus = 400 | 404 | 429 | 500 | 502 | 503 | 504;

/** Error JSON. Not stored by CDNs or browsers along the way (so that old failures are not served after a fix). */
export function sendError(
  c: Context,
  status: ErrorStatus,
  code: ErrorCode,
  error: string,
  extra: Record<string, unknown> = {},
): Response {
  c.header('Cache-Control', 'no-store');
  return c.json({ error, code, ...extra }, status);
}

export function handleError(err: unknown, c: Context): Response {
  // HTTP errors that a route returns on purpose (such as 400) keep their status and reason (not our bug, so not logged)
  if (err instanceof HTTPException) {
    c.header('Cache-Control', 'no-store');
    const code: ErrorCode = err.status === 404 ? 'not_found' : err.status >= 500 ? 'internal_error' : 'bad_request';
    return c.json({ error: err.message || 'Request failed', code }, err.status);
  }

  // A required setting (secret) is missing. The operator has to fix it, and it is not our bug (500).
  // src/worker.ts logs the variable names once per isolate, so they are neither sent to public endpoints nor logged on every request
  if (err instanceof MissingConfigError) {
    return sendError(c, 503, 'not_configured', 'Server is not configured. See server logs.');
  }

  if (err instanceof SpotifyAuthError) {
    // The log tells whether the refresh_token expired or the Client ID or Secret is wrong.
    // When a remembered failure is returned (repeated), do not log the same advice on every request
    if (!err.repeated) console.error('[spotify]', err.message);
    return sendError(c, 502, 'spotify_auth_failed', 'Spotify authentication failed');
  }

  // The Spotify quota belongs to this whole server (Client ID), so this client did not send too many requests.
  // Instead of 429 (too many requests from that client; RFC 6585 §4), return 503: temporarily unavailable because of the upstream.
  // The wait shows that the quota is used up, but embed.js needs it to stop asking until then (src/embed/polling.ts)
  if (err instanceof SpotifyRateLimitError) {
    c.header('Retry-After', String(err.retryAfter));
    return sendError(c, 503, 'spotify_rate_limited', 'Spotify rate limit exceeded', { retry_after: err.retryAfter });
  }

  // Spotify did not respond in time. An upstream timeout, so 504.
  if (err instanceof SpotifyTimeoutError) {
    console.error('[spotify]', err.message);
    return sendError(c, 504, 'spotify_timeout', 'Spotify API timed out');
  }

  // Could not reach Spotify (DNS, connection refused, TLS, and so on). An upstream problem, so 502. The cause goes to the log only
  if (err instanceof SpotifyNetworkError) {
    console.error('[spotify]', err.message);
    return sendError(c, 502, 'spotify_unreachable', 'Could not reach Spotify');
  }

  // Failures that come from Spotify are its responses and not our bugs, so return 502 and
  // pass on only the status (such as 403). Details of the body go to the server log only
  // (do not forward the response body of an external API through a public endpoint).
  if (err instanceof SpotifyApiError) {
    console.error('[spotify]', err.message);
    return sendError(c, 502, 'spotify_error', 'Spotify API request failed', { spotify_status: err.status });
  }

  console.error('[error]', err);
  return sendError(c, 500, 'internal_error', 'Internal server error');
}
