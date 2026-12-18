/**
 * Error responses in JSON, for /health and unknown paths. The routes that show the playback state answer with a card instead
 * (/badge.svg, /embed) or redirect (/open), so failures of Spotify never come here.
 */
import type { Context } from 'hono';
import { HTTPException } from 'hono/http-exception';

/** The `code` of an error response. The text (error) is for people and may change, so clients should branch on this. */
export type ErrorCode = 'bad_request' | 'not_found' | 'rate_limited' | 'internal_error';

type ErrorStatus = 400 | 404 | 429 | 500;

/** Error JSON. Not stored by CDNs or browsers along the way (so that old failures are not served after a fix). */
export function sendError(c: Context, status: ErrorStatus, code: ErrorCode, error: string): Response {
  c.header('Cache-Control', 'no-store');
  return c.json({ error, code }, status);
}

export function handleError(err: unknown, c: Context): Response {
  // HTTP errors that Hono raises on purpose (such as 400) keep their status and reason (not our bug, so not logged)
  if (err instanceof HTTPException) {
    c.header('Cache-Control', 'no-store');
    const code: ErrorCode = err.status === 404 ? 'not_found' : err.status >= 500 ? 'internal_error' : 'bad_request';
    return c.json({ error: err.message || 'Request failed', code }, err.status);
  }
  console.error('[error]', err);
  return sendError(c, 500, 'internal_error', 'Internal server error');
}
