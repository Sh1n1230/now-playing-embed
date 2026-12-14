import { readSpotifyJson, spotifyFetch } from './client.js';
import { isCatalogTrack, toTrackSummary } from './track.js';
import type { SpotifyPlaybackState, TrackSummary } from '../types/index.js';

const NOW_PLAYING_PATH = '/me/player/currently-playing?additional_types=track';

export interface PlaybackData {
  isPlaying: boolean;
  track: TrackSummary;
  /** When the playback state last changed (play, pause, skip, and so on). For a paused track, when it was paused. */
  changedAt: Date;
}

/**
 * The track that is playing or paused. Null if there is neither.
 * A paused track may be missing from the playback history (recentlyPlayed.ts), so pick it up here.
 */
export async function fetchNowPlaying(): Promise<PlaybackData | null> {
  const res = await spotifyFetch(NOW_PLAYING_PATH);
  if (!res) return null;

  // A 200 or 202 without a body, and tracks outside the catalog (local files), count as no track
  const state = await readSpotifyJson<SpotifyPlaybackState>(res, NOW_PLAYING_PATH);
  if (!state?.item || !isCatalogTrack(state.item)) return null;
  return { isPlaying: state.is_playing, track: toTrackSummary(state.item), changedAt: toPastDate(state.timestamp) };
}

/** Converts Spotify's timestamp (milliseconds) to a date. Missing, unreadable, or future values become the current time. */
function toPastDate(timestamp: number | undefined): Date {
  const now = Date.now();
  return new Date(timestamp !== undefined && timestamp > 0 && timestamp < now ? timestamp : now);
}
