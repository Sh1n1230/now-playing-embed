/** メモリのキャッシュ（src/cache）。件数の上限が、Worker のメモリの上限を守っている。 */
import { describe, expect, it, vi } from 'vitest';

import { TtlCache } from '../cache/index.js';

describe('TtlCache の件数が上限に達したとき', () => {
  it('最も長く読まれていないものから捨てる', () => {
    const cache = new TtlCache<number>(60, 2);
    cache.set('a', 1);
    cache.set('b', 2);
    cache.get('a');
    cache.set('c', 3);
    expect([cache.get('a'), cache.get('b'), cache.get('c')]).toEqual([1, undefined, 3]);
  });

  it('期限の切れたものがあれば、それだけを捨てる', () => {
    vi.useFakeTimers({ now: 0 });
    try {
      const cache = new TtlCache<number>(60, 2);
      cache.set('古い', 1);
      vi.setSystemTime(30_000);
      cache.set('新しい', 2);
      cache.get('古い');
      vi.setSystemTime(60_000);
      cache.set('追加', 3);
      expect([cache.get('古い'), cache.get('新しい'), cache.get('追加')]).toEqual([undefined, 2, 3]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('同じキーの上書きでは、ほかのものを捨てない', () => {
    const cache = new TtlCache<number>(60, 2);
    cache.set('a', 1);
    cache.set('b', 2);
    cache.set('b', 3);
    expect([cache.get('a'), cache.get('b')]).toEqual([1, 3]);
  });
});
