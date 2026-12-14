/** 接続元ごとのレート制限。数えるのは Workers の RATE_LIMITER バインディング。 */
import type { Context } from 'hono';

/** 接続元ごとに 60 秒あたり 100 リクエスト。cloudflare.config.ts の RATE_LIMITER と一致することは spec で確かめている。 */
export const RATE_LIMIT = { limit: 100, windowSeconds: 60 } as const;

export interface RateLimitDecision {
  /** 通してよければ true。 */
  allowed: boolean;
  /** 次に通るまでの秒数の目安。429 の Retry-After に使う。 */
  retryAfterSeconds: number;
}

export type RateLimiter = (c: Context) => Promise<RateLimitDecision>;

/** 接続元が分からないリクエストをまとめて数えるキー。 */
const UNKNOWN_CLIENT = 'unknown';

/**
 * 接続元アドレスをレート制限のキーにする。
 *
 * - IPv4 はそのまま
 * - IPv4-mapped IPv6（`::ffff:192.0.2.1`）は IPv4 に戻す
 * - それ以外の IPv6 は先頭 64 ビットに丸める。利用者には /64 以上が割り当てられ、
 *   下位 64 ビットは自由に変えられるので、/128 で数えると上限を簡単に超えられる
 *   （RFC 6177、https://blog.cloudflare.com/introducing-ip-lists）
 * - 取れない・読めないときは UNKNOWN_CLIENT
 */
export function rateLimitKey(address: string | null | undefined): string {
  const raw = address?.trim().replace(/^\[|\]$/g, '').replace(/%.*$/, '') ?? '';
  if (raw === '') return UNKNOWN_CLIENT;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(raw)) {
    // 各オクテットを数にして 0〜255 を確かめ、01 と 1 のような書き方の違いを同じキーにする
    const octets = raw.split('.').map(Number);
    return octets.every((octet) => octet <= 255) ? octets.join('.') : UNKNOWN_CLIENT;
  }

  const groups = expandIpv6(raw);
  if (!groups) return UNKNOWN_CLIENT;

  // ::ffff:a.b.c.d（IPv4-mapped）
  if (groups.slice(0, 5).every((g) => g === 0) && groups[5] === 0xffff) {
    const [hi = 0, lo = 0] = groups.slice(6);
    return [hi >> 8, hi & 0xff, lo >> 8, lo & 0xff].join('.');
  }
  return `${groups.slice(0, 4).map((g) => g.toString(16)).join(':')}::/64`;
}

/** IPv6 を 16 ビット × 8 に展開する。`::` の省略と末尾の IPv4 表記に対応。読めなければ null。 */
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

/** Workers の RATE_LIMITER バインディング（の必要な部分）。 */
export interface RateLimitBinding {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

/**
 * キーは Cloudflare が付ける cf-connecting-ip。バインディングは残り回数を
 * 返さないので、Retry-After は窓の長さを上限として返す。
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
 * 接続元が分からないリクエストは1つの枠をまとめて使う（数えないと制限を素通りできるため）。
 * その枠を1人が使い切ると全員が 429 になるので、起きていることだけはログで分かるようにする。
 */
function warnIfUnknown(key: string): void {
  if (key !== UNKNOWN_CLIENT || warnedUnknown) return;
  warnedUnknown = true;
  console.warn(
    '[rate-limit] 接続元の IP アドレスが取れないリクエストを、1つの枠でまとめて数えています。' +
      'Cloudflare が付ける cf-connecting-ip ヘッダーを確かめてください。'
  );
}
