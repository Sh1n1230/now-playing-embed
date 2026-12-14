/**
 * Shared parts of the specs. Importing this registers the common beforeEach and afterEach.
 *
 * - Mocks work at the level of fetch (to also check which URL was called with which headers)
 * - The time is fixed
 * - No real Spotify data. Every track is fictional
 */
import { afterEach, beforeEach, expect, vi } from 'vitest';

import { resetFetchOnce } from '../cache/fetchOnce.js';
import { artCache, artFailureCache, failureCache, nowPlayingCache } from '../cache/index.js';
import { resetAccessToken } from '../spotify/auth.js';
import { resetSpotifyRateLimit } from '../spotify/client.js';
import type { NowPlayingResponse, SpotifyTrack, TrackSummary } from '../types/index.js';

export const NOW = new Date('2026-09-21T12:00:00.000Z');
export const NOW_ISO = NOW.toISOString();

export const ART_640 = 'https://i.scdn.co/image/ab67616d0000b273deadbeefdeadbeefdeadbeef';
export const ART_300 = 'https://i.scdn.co/image/ab67616d00001e02deadbeefdeadbeefdeadbeef';

export interface RecordedCall {
  url: string;
  init: RequestInit | undefined;
}

/** Returning null means "this handler does not take it". Handlers added later win. */
export type Responder = (url: string, init: RequestInit | undefined) => Response | Promise<Response> | null;

let handlers: Responder[] = [];
let calls: RecordedCall[] = [];

export function respondWith(handler: Responder): void {
  handlers.push(handler);
}

/** Sets the response for URLs that contain fragment. */
export function respondTo(fragment: string, respond: () => Response | Promise<Response>): void {
  respondWith((url) => (url.includes(fragment) ? respond() : null));
}

export function callsTo(fragment: string): RecordedCall[] {
  return calls.filter((call) => call.url.includes(fragment));
}

export function jsonOk(body: unknown): Response {
  return Response.json(body);
}

/** Everything logged so far. */
export function logged(method: 'info' | 'warn' | 'error'): string {
  return vi.mocked(console)[method].mock.calls.flat().join('\n');
}

// ── Fixtures ─────────────────────────────────────────────────────────────────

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

/** A local file on the user's device. Returned without an ID or a link. */
export function aLocalFile(): SpotifyTrack {
  return aSpotifyTrack({ id: null, is_local: true, external_urls: {} as { spotify: string } });
}

/** A track in the public form. */
export function aTrack(overrides: Partial<TrackSummary> = {}): TrackSummary {
  return {
    id: 'track-1',
    name: 'Midnight Drive',
    artist: 'Neon District',
    album_art_url: ART_640,
    spotify_url: 'https://open.spotify.com/track/track-1',
    ...overrides,
  };
}

export function aNowPlaying(overrides: Partial<NowPlayingResponse> = {}): NowPlayingResponse {
  return { is_playing: true, track: aTrack(), played_at: null, fetched_at: NOW_ISO, ...overrides };
}

export function givenPlaying(track: SpotifyTrack): void {
  respondTo('/me/player/currently-playing', () => jsonOk({ is_playing: true, item: track }));
}

/** Paused. timestamp is when the playback state last changed. */
export function givenPaused(track: SpotifyTrack, timestamp?: number): void {
  respondTo('/me/player/currently-playing', () => jsonOk({ is_playing: false, item: track, timestamp }));
}

/** No device, for example. Spotify returns 204 (no body). The history is newest first. */
export function givenNothingPlaying(history: { track: SpotifyTrack; played_at: string }[] = []): void {
  respondTo('/me/player/currently-playing', () => new Response(null, { status: 204 }));
  respondTo('/me/player/recently-played', () => jsonOk({ items: history }));
}

// ── Setup ────────────────────────────────────────────────────────────────────

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  vi.stubEnv('SPOTIFY_CLIENT_ID', 'spec-client-id');
  vi.stubEnv('SPOTIFY_CLIENT_SECRET', 'spec-client-secret');
  vi.stubEnv('SPOTIFY_REFRESH_TOKEN', 'spec-refresh-token');
  vi.stubEnv('CORS_ORIGIN', '');
  vi.stubEnv('TIME_ZONE', '');

  // State shared within the isolate. If it stayed, results would depend on the order of the tests
  nowPlayingCache.flushAll();
  failureCache.flushAll();
  artCache.flushAll();
  artFailureCache.flushAll();
  resetFetchOnce();
  resetAccessToken();
  resetSpotifyRateLimit();

  calls = [];
  handlers = [];
  respondTo('accounts.spotify.com/api/token', () => jsonOk({ access_token: 'spec-access-token', expires_in: 3600 }));
  respondTo('i.scdn.co', () => new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/jpeg' } }));

  vi.stubGlobal('fetch', async (input: string | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init });
    for (const handler of [...handlers].reverse()) {
      const res = await handler(url, init);
      if (res) return res;
    }
    throw new Error(`Request without a mock: ${url}`);
  });

  for (const method of ['log', 'info', 'warn', 'error'] as const) {
    vi.spyOn(console, method).mockImplementation(() => {});
  }
});

afterEach(() => {
  // Do not let an unexpected 500 hide in the silenced logs
  const unexpected = vi.mocked(console.error).mock.calls.filter(([first]) => first === '[error]');
  expect(unexpected, 'There was an unexpected [error] log').toEqual([]);
  vi.useRealTimers();
});
