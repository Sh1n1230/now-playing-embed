/**
 * Timeouts for HTTP calls to Spotify.
 *
 * They end connections that stay open without a response. src/render/image.ts has the timeout for artwork, and
 * src/routes/badge.ts limits how long a view of /badge.svg waits for all of them together.
 */

import { withUserAgent } from '../util/userAgent.js';

/** Spotify Web API and token refresh. */
export const SPOTIFY_TIMEOUT_MS = 10_000;

export class SpotifyTimeoutError extends Error {
  constructor(target: string, timeoutMs: number) {
    super(`Spotify did not respond within ${timeoutMs / 1000} seconds: ${target}`);
    this.name = 'SpotifyTimeoutError';
  }
}

/**
 * Could not connect to Spotify (DNS, connection refused, TLS, and so on). The request never arrived, so this is a 502 and not our bug (500).
 * Also covers connections lost while reading the body.
 */
export class SpotifyNetworkError extends Error {
  target: string;
  constructor(target: string, cause: unknown) {
    const code = causeCode(cause);
    super(`Could not connect to Spotify: ${target}${code ? ` (${code})` : ''}`, { cause });
    this.name = 'SpotifyNetworkError';
    this.target = target;
  }
}

/** The `TypeError: fetch failed` of undici has the reason (such as ENOTFOUND) in its cause. */
function causeCode(cause: unknown): string {
  const inner = cause instanceof Error && cause.cause instanceof Error ? cause.cause : cause;
  if (inner && typeof inner === 'object' && 'code' in inner && typeof inner.code === 'string') {
    return inner.code;
  }
  return inner instanceof Error ? inner.message : '';
}

/** Turns a timeout (TimeoutError) into SpotifyTimeoutError and other network failures into SpotifyNetworkError. */
function toSpotifyError(err: unknown, target: string, timeoutMs: number): unknown {
  if (err instanceof Error && err.name === 'TimeoutError') return new SpotifyTimeoutError(target, timeoutMs);
  // Anything that is not a network failure, such as an abort by the caller (AbortError), stays as it is
  if (err instanceof TypeError || (err instanceof Error && 'code' in err)) {
    return new SpotifyNetworkError(target, err);
  }
  return err;
}

/**
 * Reads the body as a string. The timeout of `fetch` also applies while reading the body,
 * so turn a timeout there into SpotifyTimeoutError too (it would become a 500 otherwise).
 */
export async function readBodyText(res: Response, target: string, timeoutMs: number): Promise<string> {
  try {
    return await res.text();
  } catch (err) {
    throw toSpotifyError(err, target, timeoutMs);
  }
}

/** `fetch` with a timeout. Timeouts become SpotifyTimeoutError and failed connections SpotifyNetworkError. */
export async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  target: string,
): Promise<Response> {
  try {
    return await fetch(url, {
      ...init,
      headers: withUserAgent(init.headers),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    throw toSpotifyError(err, target, timeoutMs);
  }
}
