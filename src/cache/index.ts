/**
 * In-memory cache inside a Workers isolate. It disappears with the isolate, and isolates do not share it.
 *
 * Only fetched values are shared, never requests in progress (Promises). If one request awaits a Promise that another
 * request created, its continuation can hang when the request that created the Promise finishes first.
 * https://developers.cloudflare.com/workers/best-practices/workers-best-practices/#do-not-store-request-scoped-state-in-global-scope
 * fetchOnce.ts keeps simultaneous requests from all fetching the same value.
 *
 * Workers do not allow timers in the global scope, so nothing can delete an entry at the moment it expires. Expired entries are
 * never returned, and evictAllExpired() deletes them at the start of the next request (src/app.ts).
 */
import type { NowPlayingResponse } from '../types/index.js';

export class TtlCache<V = unknown> {
  private readonly entries = new Map<string, { value: V; expiresAt: number }>();

  /** @param maxKeys When full, set() first removes expired entries, then evicts the least recently read one (LRU) */
  constructor(
    private readonly ttlSeconds: number,
    private readonly maxKeys: number,
  ) {}

  get(key: string): V | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= Date.now()) {
      this.entries.delete(key);
      return undefined;
    }
    // A Map keeps insertion order, so reinserting on every read leaves the least recently read entry first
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
    // Overwriting also moves the entry to the end (as the most recently used)
    this.entries.delete(key);
    this.entries.set(key, { value, expiresAt });
  }

  flushAll(): void {
    this.entries.clear();
  }

  /** Entries in memory, including expired ones that have not been deleted yet */
  get size(): number {
    return this.entries.size;
  }

  evictExpired(): void {
    const now = Date.now();
    for (const [key, entry] of this.entries) {
      if (entry.expiresAt <= now) this.entries.delete(key);
    }
  }
}

// 30 seconds. Shorter gets close to Spotify's limits, and longer makes "now playing" stale
export const nowPlayingCache = new TtlCache<NowPlayingResponse>(30, 1);
// Failures last 15 seconds. This avoids calling and waiting on every request during an outage (/badge.svg is not rate limited, so it is contained here).
// Kept short, so that the card recovers soon after the problem is fixed
const FAILURE_TTL_SECONDS = 15;
export const failureCache = new TtlCache<Error>(FAILURE_TTL_SECONDS, 1);
// Keyed by image URL. Reuses the data URI that gets embedded in the SVG. Only one track shows at a time, so a few entries are enough
// (each is base64 of an image of up to 512KB; 20 of them are about 14MB, well below the 128MB limit of Workers)
// 10 minutes, because reuse only matters while one track plays. Spotify's terms allow temporary storage for as long as it is needed
export const artCache = new TtlCache<string>(600, 20);
export const artFailureCache = new TtlCache<true>(FAILURE_TTL_SECONDS, 20);

/** Deletes everything that has expired, not only what a request reads, so that Spotify's data does not stay longer than needed. */
export function evictAllExpired(): void {
  for (const cache of [nowPlayingCache, failureCache, artCache, artFailureCache]) cache.evictExpired();
}
