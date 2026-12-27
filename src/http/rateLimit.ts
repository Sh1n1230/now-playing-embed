/** Rate limiting per client. The RATE_LIMITER binding of Workers does the counting. */
import type { Context } from 'hono';

/** 100 requests per 60 seconds for each client. A spec checks that this matches RATE_LIMITER in cloudflare.config.ts. */
export const RATE_LIMIT = { limit: 100, windowSeconds: 60 } as const;

export interface RateLimitDecision {
  /** True if the request may pass. */
  allowed: boolean;
  /** Roughly how many seconds until a request passes again. Used for Retry-After on a 429. */
  retryAfterSeconds: number;
}

export type RateLimiter = (c: Context) => Promise<RateLimitDecision>;

/** Key that counts all requests from unknown clients together. */
const UNKNOWN_CLIENT = 'unknown';

/**
 * Turns a client address into a rate limiting key.
 *
 * - IPv4 stays as it is
 * - IPv4-mapped IPv6 (`::ffff:192.0.2.1`) becomes IPv4
 * - Other IPv6 is cut to its first 64 bits. Users get a /64 or larger and can change the lower 64 bits
 *   at will, so counting per /128 would make the limit easy to exceed
 *   (RFC 6177, https://blog.cloudflare.com/introducing-ip-lists)
 * - Missing or unreadable addresses become UNKNOWN_CLIENT
 */
export function rateLimitKey(address: string | null | undefined): string {
  const raw =
    address
      ?.trim()
      .replace(/^\[|\]$/g, '')
      .replace(/%.*$/, '') ?? '';
  if (raw === '') return UNKNOWN_CLIENT;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(raw)) {
    // Convert each octet to a number, check that it is 0-255, and give spellings like 01 and 1 the same key
    const octets = raw.split('.').map(Number);
    return octets.every((octet) => octet <= 255) ? octets.join('.') : UNKNOWN_CLIENT;
  }

  const groups = expandIpv6(raw);
  if (!groups) return UNKNOWN_CLIENT;

  // ::ffff:a.b.c.d (IPv4-mapped)
  if (groups.slice(0, 5).every((g) => g === 0) && groups[5] === 0xffff) {
    const [hi = 0, lo = 0] = groups.slice(6);
    return [hi >> 8, hi & 0xff, lo >> 8, lo & 0xff].join('.');
  }
  return `${groups
    .slice(0, 4)
    .map((g) => g.toString(16))
    .join(':')}::/64`;
}

/** Expands IPv6 to 8 groups of 16 bits. Handles `::` and a trailing IPv4 part. Null if unreadable. */
function expandIpv6(address: string): number[] | null {
  let text = address.toLowerCase();
  const v4 = /(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(text);
  if (v4) {
    const [a, b, c, d] = v4.slice(1).map(Number) as [number, number, number, number];
    if ([a, b, c, d].some((n) => n > 255)) return null;
    text = `${text.slice(0, v4.index)}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`;
  }

  const halves = text.split('::');
  if (halves.length > 2) return null;
  const parse = (part: string) => (part === '' ? [] : part.split(':'));
  const head = parse(halves[0] ?? '');
  const tail = halves.length === 2 ? parse(halves[1] ?? '') : [];
  const missing = 8 - head.length - tail.length;
  if (halves.length === 2 ? missing < 1 : missing !== 0) return null;

  const all = [...head, ...Array<string>(halves.length === 2 ? missing : 0).fill('0'), ...tail];
  if (!all.every((g) => /^[0-9a-f]{1,4}$/.test(g))) return null;
  return all.map((g) => Number.parseInt(g, 16));
}

/** The part of the Workers RATE_LIMITER binding that is used here. */
export interface RateLimitBinding {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

/**
 * The key is the cf-connecting-ip that Cloudflare adds. The binding does not report how many
 * requests are left, so Retry-After is the length of the window, as an upper bound.
 */
export function bindingRateLimiter(binding: RateLimitBinding): RateLimiter {
  return async (c) => {
    const key = rateLimitKey(c.req.header('cf-connecting-ip'));
    warnIfUnknown(key);
    const { success } = await binding.limit({ key });
    return { allowed: success, retryAfterSeconds: RATE_LIMIT.windowSeconds };
  };
}

let warnedUnknown = false;

/**
 * Requests from unknown clients share one bucket (not counting them would let them bypass the limit).
 * If one client uses it up, all of them get a 429, so at least leave a trace in the log.
 */
function warnIfUnknown(key: string): void {
  if (key !== UNKNOWN_CLIENT || warnedUnknown) return;
  warnedUnknown = true;
  console.warn(
    '[rate-limit] Counting requests without a client IP address together in one bucket. ' +
      'Check the cf-connecting-ip header that Cloudflare adds.',
  );
}
