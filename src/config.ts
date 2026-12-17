/**
 * Reads the configuration. Every value comes from environment variables (on Workers, nodejs_compat puts secrets and vars in process.env).
 *
 * Values are read when used, not on import. Workers resolve environment variables per request, and
 * setup (src/cli/setup.ts) runs before any configuration exists.
 */
import { parseCorsOrigins } from './corsOrigins.js';
import { analyzeTimeZone } from './timeZone.js';

/** Environment variables without which nothing can be fetched. These three are also all that setup writes to .dev.vars. */
export const REQUIRED_ENV = ['SPOTIFY_CLIENT_ID', 'SPOTIFY_CLIENT_SECRET', 'SPOTIFY_REFRESH_TOKEN'] as const;
export type RequiredEnv = (typeof REQUIRED_ENV)[number];

/**
 * A required setting is missing. The operator has to fix this and it is not a bug in the code, so respond with 503 instead of 500
 * (variable names go to the log only, never to public endpoints).
 */
export class MissingConfigError extends Error {
  constructor(names: readonly string[]) {
    super(
      `${names.join(', ')} not set. Run \`npm run setup\`, ` +
        'then register the values with the deployment through `npm run deploy`.',
    );
    this.name = 'MissingConfigError';
  }
}

const warnedInnerWhitespace = new Set<string>();

/**
 * Value of an environment variable, without surrounding whitespace and newlines. Empty counts as not set (undefined).
 *
 * Values piped with a newline, or pasted into a dashboard with one, end in a newline. Used as they are, they break
 * Basic authentication and Spotify answers invalid_client, which is hard to trace because the value itself looks right.
 * Whitespace or control characters left inside are probably a pasting mistake, so warn once, without showing the value.
 */
export function readEnv(name: RequiredEnv): string | undefined {
  const cleaned = process.env[name]?.trim();
  if (!cleaned) return undefined;
  if (/[\s\p{Cc}]/u.test(cleaned) && !warnedInnerWhitespace.has(name)) {
    warnedInnerWhitespace.add(name);
    console.warn(`[config] ${name} contains whitespace or control characters. Check the value that you pasted.`);
  }
  return cleaned;
}

function requireEnv(name: RequiredEnv): string {
  const value = readEnv(name);
  if (!value) throw new MissingConfigError([name]);
  return value;
}

/** Required settings that are not set. Empty when the app can run. */
export function missingEnv(): RequiredEnv[] {
  return REQUIRED_ENV.filter((name) => readEnv(name) === undefined);
}

export const config = {
  spotify: {
    get clientId(): string {
      return requireEnv('SPOTIFY_CLIENT_ID');
    },
    get clientSecret(): string {
      return requireEnv('SPOTIFY_CLIENT_SECRET');
    },
    get refreshToken(): string {
      return requireEnv('SPOTIFY_REFRESH_TOKEN');
    },
  },
  /** Origins whose JavaScript may read the API. Empty (nobody) when not set. */
  get corsOrigins(): string[] {
    return parseCorsOrigins(process.env['CORS_ORIGIN']);
  },
  /** Time zone of the time on the SVG card. UTC when not set. */
  get timeZone(): string {
    return analyzeTimeZone(process.env['TIME_ZONE']).timeZone;
  },
};
