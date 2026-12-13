import { readSpotifyJson, spotifyFetch } from './client.js';
import { isCatalogTrack, toTrackSummary } from './track.js';
import type { SpotifyPlaybackState, TrackSummary } from '../types/index.js';

const NOW_PLAYING_PATH = '/me/player/currently-playing?additional_types=track';

/** 再生中の曲。再生していなければ null。 */
export async function fetchNowPlaying(): Promise<TrackSummary | null> {
  const res = await spotifyFetch(NOW_PLAYING_PATH);
  if (!res) return null;

  // 本文の無い 200・202 と、カタログに無い曲（ローカルファイル）は、再生していないのと同じ扱いにする
  const state = await readSpotifyJson<SpotifyPlaybackState>(res, NOW_PLAYING_PATH);
  if (!state?.is_playing || !state.item || !isCatalogTrack(state.item)) return null;
  return toTrackSummary(state.item);
}
