/**
 * The track that finished playing most recently. Needs the `user-read-recently-played` scope.
 */
import { readSpotifyJson, spotifyFetch } from './client.js';
import { isCatalogTrack, toTrackSummary } from './track.js';
import type { SpotifyTrack, TrackSummary } from '../types/index.js';

/**
 * How many entries to look at, newest first. More than one, so that a catalog track is found
 * even if the latest entry is a local file (Spotify accepts 1 to 50).
 */
const HISTORY_LIMIT = 10;

interface RecentlyPlayedResponse {
  // Spotify's response can have gaps (matches the checks below)
  items?: ({ track: SpotifyTrack | null; played_at: string } | null)[];
}

export interface RecentlyPlayedData {
  track: TrackSummary;
  /** When it was played (ISO 8601). Null if Spotify's value is not a date */
  playedAt: string | null;
}

export async function fetchRecentlyPlayed(): Promise<RecentlyPlayedData | null> {
  const path = `/me/player/recently-played?limit=${HISTORY_LIMIT}`;
  const res = await spotifyFetch(path);
  if (!res) return null;

  const data = await readSpotifyJson<RecentlyPlayedResponse>(res, path);
  // Local files and episodes may have no id (same check as for now playing).
  // Entries are newest first, so the first catalog track is the last played one.
  for (const item of data?.items ?? []) {
    if (item?.track && isCatalogTrack(item.track)) {
      return {
        track: toTrackSummary(item.track),
        playedAt: Number.isNaN(Date.parse(item.played_at)) ? null : item.played_at,
      };
    }
  }
  return null;
}
