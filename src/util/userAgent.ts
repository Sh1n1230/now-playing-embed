/** User-Agent for fetches to the outside (Spotify and the artwork CDN), so that their logs show which app is calling. */
export const USER_AGENT = 'now-playing-embed (+https://github.com/Sh1n1230/now-playing-embed)';

/** Adds the User-Agent to headers (keeps the caller's if there is one). */
export function withUserAgent(headers?: HeadersInit): Headers {
  const merged = new Headers(headers);
  if (!merged.has('User-Agent')) merged.set('User-Agent', USER_AGENT);
  return merged;
}
