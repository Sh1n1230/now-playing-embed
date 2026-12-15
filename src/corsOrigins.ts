/**
 * Parses CORS_ORIGIN, a comma-separated list of origins. No origin is allowed when it is missing or empty.
 *
 * The Origin header of browsers looks like "scheme://host[:port]", so normalize each value to that form (the origin of the URL).
 * A trailing slash is removed silently. Values that are not origins, such as ones with a path or without a scheme,
 * are dropped with a warning (kept, they would never match and CORS would silently not work).
 * If '*' is mixed with specific origins, stay on the safe side and ignore the '*' (only the specific origins are allowed).
 */
export interface CorsOriginSettings {
  origins: string[];
  /** Mistakes in the setting. Shown once per isolate */
  problems: string[];
}

export function analyzeCorsOrigins(raw: string | undefined): CorsOriginSettings {
  const values = (raw ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin !== '');
  if (values.length === 0) return { origins: [], problems: [] };

  const problems: string[] = [];
  const origins: string[] = [];
  for (const value of values) {
    if (value === '*') continue;
    const origin = toOrigin(value);
    if (origin) {
      if (!origins.includes(origin)) origins.push(origin);
    } else {
      problems.push(
        `CORS_ORIGIN: ignoring ${value} because it is not an origin. Write only the scheme and host (and port), like https://a.example.`,
      );
    }
  }
  if (values.includes('*')) {
    if (origins.length === 0 && problems.length === 0) return { origins: ['*'], problems: [] };
    problems.push(
      'CORS_ORIGIN: ignoring * because it cannot be combined with other origins (only the origins you listed are allowed).',
    );
  }
  return { origins, problems };
}

/** Origin of an http(s) URL. Null if it has a path, query, fragment, or credentials (only a trailing / is accepted). */
function toOrigin(value: string): string | null {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (url.pathname !== '/' || url.search || url.hash || url.username || url.password) return null;
  return url.origin;
}

export function parseCorsOrigins(raw: string | undefined): string[] {
  return analyzeCorsOrigins(raw).origins;
}

/**
 * Describes a state that works as configured but is easy to overlook. Null if there is nothing to say.
 * - empty: embed.js on other sites can only show that the track could not be loaded
 * - *: anyone can put the card on their site and use up your Spotify quota
 */
export function corsNotice(origins: string[]): string | null {
  if (origins.length === 0) {
    return (
      'CORS_ORIGIN is empty, so embed.js on other sites cannot read the API. ' +
      'Set it to the origin of your site (for example https://yoursite.example). /embed and /badge.svg work without it.'
    );
  }
  if (origins.includes('*')) {
    return 'CORS_ORIGIN is *, so any site can call the API. Consider listing only the origins of your sites.';
  }
  return null;
}
