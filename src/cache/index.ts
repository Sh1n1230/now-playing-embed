/**
 * Workers の isolate 内のメモリキャッシュ。isolate が捨てられれば消え、isolate どうしでは共有されない。
 *
 * 共有するのは取得できた値だけで、進行中の取得（Promise）は共有しない。あるリクエストの中で作った Promise を
 * 別のリクエストが待つと、作った側が先に終わったときに待っている側の継続が止まることがある。
 * https://developers.cloudflare.com/workers/best-practices/workers-best-practices/#do-not-store-request-scoped-state-in-global-scope
 *
 * Workers はグローバルスコープでのタイマーを許さないため、期限切れは読み出し時に判定する。
 */
import type { NowPlayingResponse } from '../types/index.js';

export class TtlCache<V = unknown> {
  private readonly entries = new Map<string, { value: V; expiresAt: number }>();

  /** @param maxKeys 満杯のときの set は、期限切れを掃除しても空かなければ、最も長く読まれていないものを捨てて入れる（LRU） */
  constructor(
    private readonly ttlSeconds: number,
    private readonly maxKeys: number
  ) {}

  get(key: string): V | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= Date.now()) {
      this.entries.delete(key);
      return undefined;
    }
    // Map は挿入順を保つので、読むたびに入れ直すと、先頭が最も長く読まれていないものになる
    this.entries.delete(key);
    this.entries.set(key, entry);
    return entry.value;
  }

  set(key: string, value: V): void {
    if (!this.entries.has(key) && this.entries.size >= this.maxKeys) {
      this.evictExpired();
      if (this.entries.size >= this.maxKeys) {
        const leastRecentlyUsed = this.entries.keys().next().value;
        if (leastRecentlyUsed !== undefined) this.entries.delete(leastRecentlyUsed);
      }
    }
    const expiresAt = Date.now() + this.ttlSeconds * 1000;
    // 上書きのときも最後に回す（最も新しく使ったものにする）
    this.entries.delete(key);
    this.entries.set(key, { value, expiresAt });
  }

  flushAll(): void {
    this.entries.clear();
  }

  private evictExpired(): void {
    const now = Date.now();
    for (const [key, entry] of this.entries) {
      if (entry.expiresAt <= now) this.entries.delete(key);
    }
  }
}

// 30 秒。短いと Spotify の制限に近づき、長いと「再生中」の表示が古くなる
export const nowPlayingCache = new TtlCache<NowPlayingResponse>(30, 1);
// 失敗は 15 秒。障害中に、リクエストのたびに呼んで待つのを防ぐ（/badge.svg は回数制限の対象外なので、ここで抑える）。
// 短くして、直ったらすぐ戻るようにする
const FAILURE_TTL_SECONDS = 15;
export const failureCache = new TtlCache<Error>(FAILURE_TTL_SECONDS, 1);
// キーは画像の URL。SVG に焼き込む data URI を使い回す。同時に表示するのは1曲なので少数で足りる
// （1件は最大 512KB の画像の base64。20 件でも約 14MB で、Workers の上限 128MB に対して十分小さい）
// 10 分。1曲を聴いている間だけ使い回せればよい。Spotify の規約は、必要な間だけの一時的な保存を認めている
export const artCache = new TtlCache<string>(600, 20);
export const artFailureCache = new TtlCache<true>(FAILURE_TTL_SECONDS, 20);
