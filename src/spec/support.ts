/**
 * spec の共通部分。import すると、共通の beforeEach / afterEach を登録する。
 *
 * - モックは fetch の層で行う（どの URL を、どのヘッダーで呼んだかも検証するため）
 * - 時刻は固定する
 * - Spotify の実データは使わない。曲はすべて架空のもの
 */
import { afterEach, beforeEach, expect, vi } from 'vitest';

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

/** null を返すと「このハンドラは担当しない」の意味。後から足したものが優先。 */
export type Responder = (url: string, init: RequestInit | undefined) => Response | Promise<Response> | null;

let handlers: Responder[] = [];
let calls: RecordedCall[] = [];

export function respondWith(handler: Responder): void {
  handlers.push(handler);
}

/** fragment を含む URL への応答を決める。 */
export function respondTo(fragment: string, respond: () => Response | Promise<Response>): void {
  respondWith((url) => (url.includes(fragment) ? respond() : null));
}

export function callsTo(fragment: string): RecordedCall[] {
  return calls.filter((call) => call.url.includes(fragment));
}

export function jsonOk(body: unknown): Response {
  return Response.json(body);
}

/** それまでにログに出た文。 */
export function logged(method: 'info' | 'warn' | 'error'): string {
  return vi.mocked(console)[method].mock.calls.flat().join('\n');
}

// ── フィクスチャ ─────────────────────────────────────────────────────────────

/** Spotify の応答の形の曲。 */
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

/** 端末に取り込んだローカルファイル。ID もリンクも空で返る。 */
export function aLocalFile(): SpotifyTrack {
  return aSpotifyTrack({ id: null, is_local: true, external_urls: {} as { spotify: string } });
}

/** 公開する形の曲。 */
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

/** 一時停止中。timestamp は再生状態が最後に変わった時刻。 */
export function givenPaused(track: SpotifyTrack, timestamp?: number): void {
  respondTo('/me/player/currently-playing', () => jsonOk({ is_playing: false, item: track, timestamp }));
}

/** デバイスが無いときなど。Spotify は 204（本文なし）を返す。再生履歴は新しい順。 */
export function givenNothingPlaying(history: { track: SpotifyTrack; played_at: string }[] = []): void {
  respondTo('/me/player/currently-playing', () => new Response(null, { status: 204 }));
  respondTo('/me/player/recently-played', () => jsonOk({ items: history }));
}

// ── セットアップ ─────────────────────────────────────────────────────────────

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  vi.stubEnv('SPOTIFY_CLIENT_ID', 'spec-client-id');
  vi.stubEnv('SPOTIFY_CLIENT_SECRET', 'spec-client-secret');
  vi.stubEnv('SPOTIFY_REFRESH_TOKEN', 'spec-refresh-token');
  vi.stubEnv('CORS_ORIGIN', '');

  // isolate の中で共有する状態。消さないとテストの順序で結果が変わる
  nowPlayingCache.flushAll();
  failureCache.flushAll();
  artCache.flushAll();
  artFailureCache.flushAll();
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
    throw new Error(`モックされていないリクエスト: ${url}`);
  });

  for (const method of ['log', 'info', 'warn', 'error'] as const) {
    vi.spyOn(console, method).mockImplementation(() => {});
  }
});

afterEach(() => {
  // 想定外の 500 を、黙らせたログの中に埋もれさせない
  const unexpected = vi.mocked(console.error).mock.calls.filter(([first]) => first === '[error]');
  expect(unexpected, '想定外の [error] ログが出ました').toEqual([]);
  vi.useRealTimers();
});
