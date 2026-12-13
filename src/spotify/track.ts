/** Spotify の生のトラックを、公開する形（src/types/index.ts の TrackSummary）に直す。対応づけはこの1か所に置く。 */
import type { SpotifyImage, SpotifyTrack, TrackSummary } from '../types/index.js';

/** Spotify のカタログにある曲。`id` が必ず文字列になる。 */
export type CatalogTrack = SpotifyTrack & { id: string };

/**
 * 300px 以上の最大サイズ（通常は 640px 版）。無ければ先頭、画像が無ければ空文字。
 * 大きい版から小さい版は URL の差し替えで作れる（albumArtAtSize）が、逆はできないので最大のものを入れる。
 */
export function pickAlbumArt(images: SpotifyImage[]): string {
  const large = images
    .filter((img) => img.width !== null && img.width >= 300)
    .sort((a, b) => (b.width ?? 0) - (a.width ?? 0));
  return (large[0] ?? images[0])?.url ?? '';
}

/**
 * Spotify のカタログにある曲か。
 *
 * ローカルファイル（`is_local: true`）は `id`・`external_urls`・アーティストの `id` が
 * すべて空で返る。Spotify へのリンクを張れないので採らない。
 * https://developer.spotify.com/documentation/web-api/concepts/playlists#local-files
 */
export function isCatalogTrack(item: SpotifyTrack): item is CatalogTrack {
  return item.is_local !== true && typeof item.id === 'string' && item.id !== '';
}

/** Spotify の生のトラックを、公開スキーマの形に揃える。 */
export function toTrackSummary(item: CatalogTrack): TrackSummary {
  return {
    id: item.id,
    name: item.name,
    artist: item.artists.map((a) => a.name).join(', '),
    album_art_url: pickAlbumArt(item.album.images),
    spotify_url: item.external_urls?.spotify ?? '',
  };
}
