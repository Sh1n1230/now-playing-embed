/** Fictional tracks, in the form of Spotify's responses. Apart from support.ts, so that e2e/ can use them without Vitest. */
import type { SpotifyTrack } from '../types/index.js';

export const ART_640 = 'https://i.scdn.co/image/ab67616d0000b273deadbeefdeadbeefdeadbeef';
export const ART_300 = 'https://i.scdn.co/image/ab67616d00001e02deadbeefdeadbeefdeadbeef';

/** A track in the form of Spotify's response. */
export function aSpotifyTrack(overrides: Partial<SpotifyTrack> = {}): SpotifyTrack {
  return {
    id: 'track-1',
    name: 'Midnight Drive',
    artists: [{ name: 'Neon District' }],
    album: {
      images: [
        { url: ART_640, width: 640, height: 640 },
        { url: ART_300, width: 300, height: 300 },
      ],
    },
    external_urls: { spotify: 'https://open.spotify.com/track/track-1' },
    ...overrides,
  };
}

/** Stands in for the Spotify logo: a plain box over the whole viewBox, so that tests can measure its size. */
export const FICTIONAL_LOGO: readonly string[] = ['M0 0H823.46V225.25H0z'];
