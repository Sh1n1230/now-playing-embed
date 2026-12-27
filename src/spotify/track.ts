/** Converts raw Spotify tracks to the public form (TrackSummary in src/types/index.ts). This is the only place that maps them. */
import { ART_MIN_PIXELS } from '../render/layout.js';
import type { SpotifyImage, SpotifyTrack, TrackSummary } from '../types/index.js';

/** A track in the Spotify catalog. Its `id` is always a string. */
export type CatalogTrack = SpotifyTrack & { id: string };

/**
 * The smallest image that is sharp enough for the cards (usually the 300px one of 640, 300, and 64). Larger ones are visibly slower.
 * Otherwise the first one, which Spotify lists as the widest, or an empty string without images.
 */
export function pickAlbumArt(images: SpotifyImage[]): string {
  const sharp = images
    .filter((img) => img.width !== null && img.width >= ART_MIN_PIXELS)
    .sort((a, b) => (a.width ?? 0) - (b.width ?? 0));
  return (sharp[0] ?? images[0])?.url ?? '';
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
    // Spotify decides which tracks are explicit. The cards neither hide the badge nor add it on their own judgment
    explicit: item.explicit === true,
  };
}
