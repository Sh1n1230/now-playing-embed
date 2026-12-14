/** Spotify との約束（トークンの更新、429、失敗の分類、曲の変換）。 */
import { describe, expect, it, vi } from 'vitest';

import { createApp } from '../app.js';
import { getAccessToken } from '../spotify/auth.js';
import { parseRetryAfter } from '../spotify/errors.js';
import { SCOPES, exchangeCodeForTokens } from '../spotify/oauth.js';
import { pickAlbumArt, toTrackSummary } from '../spotify/track.js';
import { NOW, aSpotifyTrack, callsTo, givenNothingPlaying, givenPlaying, jsonOk, logged, respondTo } from './support.js';

const TOKEN = 'accounts.spotify.com/api/token';
const PLAYING = '/me/player/currently-playing';
const api = () => createApp().request('/api/now-playing');
const tokenError = (error: string, status = 400) => () => Response.json({ error }, { status });
const sentForm = (index: number) => Object.fromEntries(callsTo(TOKEN)[index]?.init?.body as URLSearchParams);

describe('曲の変換', () => {
  it('複数のアーティストはカンマ区切りにまとめる', () => {
    const track = toTrackSummary({ ...aSpotifyTrack({ artists: [{ name: 'A' }, { name: 'B' }] }), id: 'x' });
    expect(track.artist).toBe('A, B');
  });

  it('ジャケットは 300px 以上の最大サイズを選び、無ければ先頭、画像が無ければ空にする', () => {
    const image = (width: number | null) => ({ url: String(width), width, height: width });
    expect(pickAlbumArt([image(300), image(640), image(64)])).toBe('640');
    expect(pickAlbumArt([image(64), image(null)])).toBe('64');
    expect(pickAlbumArt([])).toBe('');
  });
});

describe('アクセストークン', () => {
  it('refresh_token で取り、期限の60秒前まで使い回す', async () => {
    await getAccessToken();
    expect(sentForm(0)).toEqual({ grant_type: 'refresh_token', refresh_token: 'spec-refresh-token' });
    vi.setSystemTime(NOW.getTime() + 3_539_000);
    await getAccessToken();
    expect(callsTo(TOKEN)).toHaveLength(1);
    vi.setSystemTime(NOW.getTime() + 3_540_000);
    await getAccessToken();
    expect(callsTo(TOKEN)).toHaveLength(2);
  });

  it('前後に改行の付いた Secret でも、中身だけで認証する', async () => {
    vi.stubEnv('SPOTIFY_CLIENT_SECRET', 'spec-client-secret\n');
    await getAccessToken();
    expect(new Headers(callsTo(TOKEN)[0]?.init?.headers).get('Authorization')).toBe(
      `Basic ${btoa('spec-client-id:spec-client-secret')}`
    );
  });

  it('401 なら取り直して一度だけ再試行する', async () => {
    let first = true;
    respondTo(PLAYING, () => {
      const status = first ? 401 : 204;
      first = false;
      return new Response(null, { status });
    });
    expect((await api()).status).toBe(200);
    expect(callsTo(TOKEN)).toHaveLength(2);
  });

  it('取り直しても 401 なら、認証の失敗として返す', async () => {
    respondTo(PLAYING, () => new Response(null, { status: 401 }));
    const res = await api();
    expect(res.status).toBe(502);
    expect(await res.json()).toMatchObject({ code: 'spotify_auth_failed' });
    expect(callsTo(PLAYING)).toHaveLength(2);
  });

  it.each(['invalid_grant', 'invalid_client'])(
    '%s の後は、認証情報が変わるまで更新を試さず、案内のログも繰り返さない',
    async (error) => {
      respondTo(TOKEN, tokenError(error));
      await api();
      expect((await api()).status).toBe(502);
      expect(callsTo(TOKEN)).toHaveLength(1);
      expect(console.error).toHaveBeenCalledTimes(1);
      expect(logged('error')).toContain(error);

      vi.stubEnv('SPOTIFY_REFRESH_TOKEN', 'new-refresh-token');
      await api();
      expect(callsTo(TOKEN)).toHaveLength(2);
    }
  );

  it('5xx は認証の失敗として覚えず、15秒たてばまた試す', async () => {
    respondTo(TOKEN, () => new Response('', { status: 503 }));
    expect(await (await api()).json()).toMatchObject({ code: 'spotify_error', spotify_status: 503 });
    vi.setSystemTime(NOW.getTime() + 15_000);
    await api();
    expect(callsTo(TOKEN)).toHaveLength(2);
  });

  it('新しい refresh_token が返ったら以後はそれを使い、登録し直すよう値を出さずに知らせる', async () => {
    respondTo(TOKEN, () => jsonOk({ access_token: 'a', expires_in: 3600, refresh_token: 'rotated-token' }));
    await getAccessToken();
    await getAccessToken(true);
    expect(sentForm(1)['refresh_token']).toBe('rotated-token');
    expect(logged('warn')).toContain('npm run setup');
    expect(logged('warn')).not.toContain('rotated-token');
  });

  it('入れ替わった refresh_token が失効したら、登録されている方で試す', async () => {
    respondTo(TOKEN, () => jsonOk({ access_token: 'a', expires_in: 3600, refresh_token: 'rotated-token' }));
    await getAccessToken();
    respondTo(TOKEN, tokenError('invalid_grant'));
    await expect(getAccessToken(true)).rejects.toThrow('invalid_grant');
    respondTo(TOKEN, () => jsonOk({ access_token: 'b', expires_in: 3600 }));
    expect(await getAccessToken(true)).toBe('b');
    expect(sentForm(2)['refresh_token']).toBe('spec-refresh-token');
  });
});

describe('429', () => {
  it('Retry-After が明けるまで Spotify を呼ばず、残りの秒数を返す', async () => {
    respondTo(PLAYING, () => new Response(null, { status: 429, headers: { 'Retry-After': '120' } }));
    const first = await api();
    expect(first.status).toBe(503);
    expect(first.headers.get('Retry-After')).toBe('120');

    givenNothingPlaying();
    vi.setSystemTime(NOW.getTime() + 60_000);
    const second = await api();
    expect(second.headers.get('Retry-After')).toBe('60');
    expect(callsTo(PLAYING)).toHaveLength(1);

    vi.setSystemTime(NOW.getTime() + 120_000);
    expect((await api()).status).toBe(200);
  });

  it('トークン更新の 429 でも、明けるまで送らない', async () => {
    respondTo(TOKEN, () => new Response(null, { status: 429, headers: { 'Retry-After': '120' } }));
    await api();
    vi.setSystemTime(NOW.getTime() + 60_000);
    expect((await api()).headers.get('Retry-After')).toBe('60');
    expect(callsTo(TOKEN)).toHaveLength(1);
  });

  it.each([
    ['クォータ', { error: { status: 429, message: 'Too many requests', reason: 'QUOTA_EXCEEDED' } }],
    ['短時間の呼び出し上限', { error: { status: 429, message: 'Too many requests' } }],
  ])('%s の超過だと、ログで分かる', async (name, body) => {
    respondTo(PLAYING, () => new Response(JSON.stringify(body), { status: 429, headers: { 'Retry-After': '30' } }));
    await api();
    expect(logged('warn')).toContain(`${name}を超えました`);
  });

  it.each([
    ['30', 30],
    ['1e+21', 1],
    // クォータの超過。1日でも短く切らない
    ['86400', 86_400],
    ['99999999999', 24 * 86_400],
    ['Mon, 21 Sep 2026 12:00:10 GMT', 10],
    [null, 1],
  ])('Retry-After: %s は %d 秒と読む', (value, seconds) => {
    expect(parseRetryAfter(value, NOW.getTime())).toBe(seconds);
  });
});

describe('届かない・読めない応答', () => {
  it.each([
    ['時間切れ', () => Promise.reject(new DOMException('timeout', 'TimeoutError')), 504, 'spotify_timeout'],
    ['接続の失敗', () => Promise.reject(new TypeError('fetch failed')), 502, 'spotify_unreachable'],
    ['JSON でない本文', () => new Response('<html>'), 502, 'spotify_error'],
  ])('%s', async (_name, respond, status, code) => {
    respondTo(PLAYING, respond);
    const res = await api();
    expect(res.status).toBe(status);
    expect(await res.json()).toMatchObject({ code });
  });

  it('障害は15秒覚え、その間は Spotify を呼ばない。過ぎたら取り直す', async () => {
    respondTo(PLAYING, () => new Response('', { status: 500 }));
    expect((await api()).status).toBe(502);
    givenPlaying(aSpotifyTrack());
    vi.setSystemTime(NOW.getTime() + 14_999);
    expect((await api()).status).toBe(502);
    expect(callsTo(PLAYING)).toHaveLength(1);
    vi.setSystemTime(NOW.getTime() + 15_000);
    expect((await api()).status).toBe(200);
  });

  it('取り直しても 401 になる失敗も15秒覚え、案内は1度だけログに出す', async () => {
    respondTo(PLAYING, () => new Response(null, { status: 401 }));
    await api();
    const calls = callsTo('spotify.com').length;
    expect((await api()).status).toBe(502);
    expect(callsTo('spotify.com')).toHaveLength(calls);
    expect(logged('error').split('unauthorized')).toHaveLength(2);
  });

  it('Spotify への呼び出しには、時間の上限を付ける', async () => {
    givenPlaying(aSpotifyTrack());
    await api();
    expect(callsTo(TOKEN)[0]?.init?.signal).toBeInstanceOf(AbortSignal);
    expect(callsTo(PLAYING)[0]?.init?.signal).toBeInstanceOf(AbortSignal);
  });
});

describe('OAuth', () => {
  const app = { clientId: 'id', clientSecret: 'secret', redirectUri: 'http://127.0.0.1:8899/callback' };

  it('求めるスコープは、再生中の曲と再生履歴だけ', () => {
    expect(SCOPES).toEqual(['user-read-currently-playing', 'user-read-recently-played']);
  });

  it('認可コードを refresh_token に交換する', async () => {
    respondTo(TOKEN, () => jsonOk({ access_token: 'a', refresh_token: 'r', expires_in: 3600 }));
    expect(await exchangeCodeForTokens(app, 'the-code')).toMatchObject({ refresh_token: 'r' });
    expect(sentForm(0)).toEqual({ grant_type: 'authorization_code', code: 'the-code', redirect_uri: app.redirectUri });
  });

  it('refresh_token が無い応答や、失敗の応答は、直す場所の分かるエラーにする', async () => {
    await expect(exchangeCodeForTokens(app, 'c')).rejects.toThrow('refresh_token がありません');
    respondTo(TOKEN, tokenError('invalid_client', 401));
    await expect(exchangeCodeForTokens(app, 'c')).rejects.toThrow('Client ID / Client Secret');
  });
});
