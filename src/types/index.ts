/** The parts of Spotify's responses that this app reads. */
export interface SpotifyImage {
  url: string;
  width: number | null;
  height: number | null;
}

export interface SpotifyTrack {
  /**
   * Actually null for local files (`is_local: true`), whose `external_urls` is empty too.
   * `isCatalogTrack()` (src/spotify/track.ts) filters them out before conversion to the public form.
   */
  id: string | null;
  is_local?: boolean;
  name: string;
  artists: { name: string }[];
  album: { images: SpotifyImage[] };
  external_urls?: { spotify?: string };
  /** True if the track has explicit lyrics. False also when it is unknown */
  explicit?: boolean;
}

export interface SpotifyPlaybackState {
  is_playing: boolean;
  /** Null when nothing plays, or during ads, podcasts, and so on. While paused, may hold the paused track */
  item: SpotifyTrack | null;
  /** When the playback state last changed (milliseconds) */
  timestamp?: number;
}

/** Public track information. Only what the card displays. */
export interface TrackSummary {
  id: string;
  name: string;
  /** Separated by commas (for example "Artist A, Artist B") */
  artist: string;
  /** URL of the artwork, in the size that suits the cards (usually 300px). Empty string if there is none */
  album_art_url: string;
  spotify_url: string;
  /** Spotify marks the track as explicit. The cards then show a badge, which Spotify's guidelines require (docs/display-rules.md) */
  explicit: boolean;
}

/** The playback state that the cards show. It never leaves the Worker as data (#98). */
export interface NowPlayingResponse {
  is_playing: boolean;
  /** The playing track, or the last played one. Null if neither is known */
  track: TrackSummary | null;
  /** When the track was last played (ISO 8601). Null while playing or without a track */
  played_at: string | null;
  fetched_at: string;
}
