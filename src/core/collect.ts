/** 再生状況の収集。/api/now-playing と /badge.svg は、どちらもここから同じ値を得る。 */
import { fetchNowPlaying } from '../spotify/nowPlaying.js';
import { nowPlayingCache } from '../cache/index.js';
import type { NowPlayingResponse } from '../types/index.js';

const CACHE_KEY = 'now-playing';

export async function collectNowPlaying(): Promise<NowPlayingResponse> {
  const cached = nowPlayingCache.get(CACHE_KEY);
  if (cached) return cached;

  const track = await fetchNowPlaying();
  const response: NowPlayingResponse = {
    is_playing: track !== null,
    track,
    fetched_at: new Date().toISOString(),
  };
  nowPlayingCache.set(CACHE_KEY, response);
  return response;
}
