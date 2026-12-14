/** Converts raw Spotify tracks to the public form (TrackSummary in src/types/index.ts). This is the only place that maps them. */
import type { SpotifyImage, SpotifyTrack, TrackSummary } from '../types/index.js';

/** A track in the Spotify catalog. Its `id` is always a string. */
export type CatalogTrack = SpotifyTrack & { id: string };

/**
 * The largest image of at least 300px (usually 640px). Otherwise the first one, or an empty string without images.
 * A smaller version can be derived from a large one by changing the URL (albumArtAtSize) but not the other way around, so take the largest.
 */
export function pickAlbumArt(images: SpotifyImage[]): string {
  const large = images
    .filter((img) => img.width !== null && img.width >= 300)
    .sort((a, b) => (b.width ?? 0) - (a.width ?? 0));
  return (large[0] ?? images[0])?.url ?? '';
}

/**
 * Whether the track is in the Spotify catalog.
 *
 * For local files (`is_local: true`), the `id`, the `external_urls`, and the `id` of the artists
 * are all empty. They cannot link to Spotify, so they are not used.
 * https://developer.spotify.com/documentation/web-api/concepts/playlists#local-files
 */
export function isCatalogTrack(item: SpotifyTrack): item is CatalogTrack {
  return item.is_local !== true && typeof item.id === 'string' && item.id !== '';
}

/** Converts a raw Spotify track to the public schema. */
export function toTrackSummary(item: CatalogTrack): TrackSummary {
  return {
    id: item.id,
    name: item.name,
    artist: item.artists.map((a) => a.name).join(', '),
    album_art_url: pickAlbumArt(item.album.images),
    spotify_url: item.external_urls?.spotify ?? '',
  };
}
