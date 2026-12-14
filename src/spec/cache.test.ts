/** The in-memory cache (src/cache). Its size limit keeps the Worker within its memory limit. */
import { describe, expect, it, vi } from 'vitest';

import { TtlCache } from '../cache/index.js';

describe('TtlCache at its size limit', () => {
  it('evicts the least recently read entry first', () => {
    const cache = new TtlCache<number>(60, 2);
    cache.set('a', 1);
    cache.set('b', 2);
    cache.get('a');
    cache.set('c', 3);
    expect([cache.get('a'), cache.get('b'), cache.get('c')]).toEqual([1, undefined, 3]);
  });

  it('evicts only expired entries if there are any', () => {
    vi.useFakeTimers({ now: 0 });
    try {
      const cache = new TtlCache<number>(60, 2);
      cache.set('old', 1);
      vi.setSystemTime(30_000);
      cache.set('new', 2);
      cache.get('old');
      vi.setSystemTime(60_000);
      cache.set('added', 3);
      expect([cache.get('old'), cache.get('new'), cache.get('added')]).toEqual([undefined, 2, 3]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('evicts nothing when overwriting a key', () => {
    const cache = new TtlCache<number>(60, 2);
    cache.set('a', 1);
    cache.set('b', 2);
    cache.set('b', 3);
    expect([cache.get('a'), cache.get('b')]).toEqual([1, 3]);
  });
});
