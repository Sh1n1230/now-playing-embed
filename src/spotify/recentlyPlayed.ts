/**
 * 直近に再生し終えた曲。`user-read-recently-played` スコープが必要。
 */
import { readSpotifyJson, spotifyFetch } from './client.js';
import { isCatalogTrack, toTrackSummary } from './track.js';
import type { SpotifyTrack, TrackSummary } from '../types/index.js';

/**
 * 新しい順に何件まで見るか。先頭がローカルファイルでも、その前に聴いたカタログの曲を拾えるように
 * 1件より多く取る（Spotify は 1〜50 を受け付ける）。
 */
const HISTORY_LIMIT = 10;

interface RecentlyPlayedResponse {
  // Spotify の応答は欠けることがある（下の守りと合わせている）
  items?: ({ track: SpotifyTrack | null; played_at: string } | null)[];
}

export interface RecentlyPlayedData {
  track: TrackSummary;
  /** 再生した時刻（ISO 8601）。Spotify の値が日時として読めなければ null */
  playedAt: string | null;
}

export async function fetchRecentlyPlayed(): Promise<RecentlyPlayedData | null> {
  const path = `/me/player/recently-played?limit=${HISTORY_LIMIT}`;
  const res = await spotifyFetch(path);
  if (!res) return null;

  const data = await readSpotifyJson<RecentlyPlayedResponse>(res, path);
  // ローカルファイルやエピソードは id が無いことがある（now-playing と同じ判定）。
  // 新しい順に並んでいるので、最初のカタログの曲が「最後に聴いた曲」になる。
  for (const item of data?.items ?? []) {
    if (item?.track && isCatalogTrack(item.track)) {
      return { track: toTrackSummary(item.track), playedAt: Number.isNaN(Date.parse(item.played_at)) ? null : item.played_at };
    }
  }
  return null;
}
