/**
 * Errors for failed Spotify responses, and parsing of Retry-After.
 *
 * Both client.ts (Spotify API) and auth.ts (token refresh) use them. client.ts imports auth.ts,
 * so to avoid a cycle they live in this file, which depends on neither.
 */

/** Failures other than 401 and 429, with a message that explains the cause. */
export class SpotifyApiError extends Error {
  status: number;
  path: string;
  /** @param reason Goes to the log, so never pass a response body as it is (see errorReason) */
  constructor(status: number, path: string, reason: string) {
    super(describe(status, path, reason));
    this.name = 'SpotifyApiError';
    this.status = status;
    this.path = path;
  }
}

/**
 * Picks the reason out of the body of a failed response. Logs stay for days, and a body can be anything, including track
 * information, so only the fields that Spotify defines for errors are used. Empty if there are none.
 *
 * - Spotify API: `{"error":{"status":403,"message":"..."}}`
 * - Token endpoint: `{"error":"invalid_request", ...}` (RFC 6749 §5.2)
 *
 * https://developer.spotify.com/documentation/web-api/concepts/api-calls
 */
export function errorReason(body: string): string {
  let error: unknown;
  try {
    error = (JSON.parse(body) as { error?: unknown } | null)?.error;
  } catch {
    return '';
  }
  const reason = error && typeof error === 'object' && 'message' in error ? error.message : error;
  return typeof reason === 'string' ? reason.trim().slice(0, 200) : '';
}

function describe(status: number, path: string, reason: string): string {
  const detail = reason ? ` ${reason}` : '';
  if (status === 403) {
    return (
      `Spotify refused ${path} (403). ` +
      'Check that the owner of the app has Spotify Premium, and that the connected account is listed under User Management ' +
      `in the Spotify Dashboard. If both are fine, a scope may be missing: run \`npm run setup\` to authorize again.${detail}`
    );
  }
  if (status === 404) return `Spotify endpoint not found: ${path} (404).${detail}`;
  return `Spotify API request failed: ${path} (${status}).${detail}`;
}

export class SpotifyRateLimitError extends Error {
  retryAfter: number;
  constructor(retryAfter: number) {
    super('Spotify rate limit exceeded');
    this.name = 'SpotifyRateLimitError';
    this.retryAfter = retryAfter;
  }
}

/**
 * Upper limit for Retry-After (24 days). Waits for an exceeded quota can be very long, so respect them instead of cutting them short.
 * The limit exists because the script of /embed passes this value to setTimeout (beyond about 24.8 days, it fires immediately instead of waiting).
 * https://developer.spotify.com/personal/documentation/web-api/concepts/rate-limits-personal
 */
export const MAX_RETRY_AFTER_SECONDS = 24 * 86_400;

/**
 * The three forms of HTTP-date (RFC 9110 §5.6.7). Date.parse also accepts values like "1.5" as dates,
 * so only treat values in these forms as dates.
 */
const HTTP_DATE_PATTERNS = [
  // IMF-fixdate: Sun, 06 Nov 1994 08:49:37 GMT
  /^[A-Z][a-z]{2}, \d{2} [A-Z][a-z]{2} \d{4} \d{2}:\d{2}:\d{2} GMT$/,
  // rfc850-date: Sunday, 06-Nov-94 08:49:37 GMT
  /^[A-Z][a-z]+, \d{2}-[A-Z][a-z]{2}-\d{2} \d{2}:\d{2}:\d{2} GMT$/,
  // asctime-date: Sun Nov  6 08:49:37 1994
  /^[A-Z][a-z]{2} [A-Z][a-z]{2} [ \d]\d \d{2}:\d{2}:\d{2} \d{4}$/,
];

/**
 * Converts the Retry-After of a 429 to seconds. It is either a number of seconds or an HTTP-date (RFC 9110 §10.2.3).
 * Unreadable or missing values become 1 second (so that clients never get an invalid value such as Retry-After: NaN).
 * The maximum is MAX_RETRY_AFTER_SECONDS.
 */
export function parseRetryAfter(value: string | null, now = Date.now()): number {
  const raw = value?.trim() ?? '';
  if (/^\d+$/.test(raw)) return Math.min(Number(raw), MAX_RETRY_AFTER_SECONDS);
  if (HTTP_DATE_PATTERNS.some((pattern) => pattern.test(raw))) {
    // asctime-date is in GMT but does not say so, and would be read in the local time zone
    const at = Date.parse(raw.endsWith('GMT') ? raw : `${raw} GMT`);
    if (!Number.isNaN(at)) {
      return Math.min(Math.max(0, Math.ceil((at - now) / 1000)), MAX_RETRY_AFTER_SECONDS);
    }
  }
  return 1;
}
