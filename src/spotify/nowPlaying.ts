import { readSpotifyJson, spotifyFetch } from './client.js';
import { isCatalogTrack, toTrackSummary } from './track.js';
import type { SpotifyPlaybackState, TrackSummary } from '../types/index.js';

const NOW_PLAYING_PATH = '/me/player/currently-playing?additional_types=track';

export interface PlaybackData {
  isPlaying: boolean;
  track: TrackSummary;
  /** 再生・停止・曲送りなど、再生状態が最後に変わった時刻。一時停止中なら、止めた時刻にあたる。 */
  changedAt: Date;
}

/**
 * 再生中、または一時停止中の曲。どちらも無ければ null。
 * 一時停止した曲は再生履歴（recentlyPlayed.ts）に載らないことがあるので、ここで拾う。
 */
export async function fetchNowPlaying(): Promise<PlaybackData | null> {
  const res = await spotifyFetch(NOW_PLAYING_PATH);
  if (!res) return null;

  // 本文の無い 200・202 と、カタログに無い曲（ローカルファイル）は、曲が無いのと同じ扱いにする
  const state = await readSpotifyJson<SpotifyPlaybackState>(res, NOW_PLAYING_PATH);
  if (!state?.item || !isCatalogTrack(state.item)) return null;
  return { isPlaying: state.is_playing, track: toTrackSummary(state.item), changedAt: toPastDate(state.timestamp) };
}

/** Spotify の timestamp（ミリ秒）を日時にする。無い・読めない・未来の値なら、今の時刻で代える。 */
function toPastDate(timestamp: number | undefined): Date {
  const now = Date.now();
  return new Date(timestamp !== undefined && timestamp > 0 && timestamp < now ? timestamp : now);
}
