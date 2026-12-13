/** Spotify の応答のうち、このアプリが読む部分。 */
export interface SpotifyImage {
  url: string;
  width: number | null;
  height: number | null;
}

export interface SpotifyTrack {
  /**
   * ローカルファイル（`is_local: true`）では実際には null が返り、`external_urls` も空になる。
   * 公開する形に直す前に `isCatalogTrack()`（src/spotify/track.ts）で弾く。
   */
  id: string | null;
  is_local?: boolean;
  name: string;
  artists: { name: string }[];
  album: { images: SpotifyImage[] };
  external_urls: { spotify: string };
}

export interface SpotifyPlaybackState {
  is_playing: boolean;
  /** 再生中のものが無い・広告などのときは null */
  item: SpotifyTrack | null;
}

/** 公開する曲の情報。カードの表示に使うものだけを返す。 */
export interface TrackSummary {
  id: string;
  name: string;
  /** カンマ区切り（例: "Artist A, Artist B"） */
  artist: string;
  /** ジャケット画像の URL（300px 以上の最大サイズ）。無ければ空文字 */
  album_art_url: string;
  spotify_url: string;
}

/** /api/now-playing の応答。 */
export interface NowPlayingResponse {
  is_playing: boolean;
  track: TrackSummary | null;
  fetched_at: string;
}
