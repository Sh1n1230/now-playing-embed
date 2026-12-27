/** How we deal with Spotify (token refresh, 429, kinds of failures, track conversion). */
import { describe, expect, it, vi } from 'vitest';

import { createApp } from '../app.js';
import { collectNowPlaying } from '../core/collect.js';
import { getAccessToken } from '../spotify/auth.js';
import { parseRetryAfter } from '../spotify/errors.js';
import { SCOPES, exchangeCodeForTokens } from '../spotify/oauth.js';
import { pickAlbumArt, toTrackSummary } from '../spotify/track.js';
import {
  NOW,
  aSpotifyTrack,
  callsTo,
  givenNothingPlaying,
  givenPlaying,
  jsonOk,
  logged,
  respondTo,
} from './support.js';

const TOKEN = 'accounts.spotify.com/api/token';
const PLAYING = '/me/player/currently-playing';
/** Loads the card as an iframe does. Failures are 503, and the log or collectNowPlaying() tells what kind they are */
const api = () => createApp().request('/embed');
const tokenError =
  (error: string, status = 400) =>
  () =>
    Response.json({ error }, { status });
const sentForm = (index: number) => Object.fromEntries(callsTo(TOKEN)[index]?.init?.body as URLSearchParams);

describe('track conversion', () => {
  it('joins several artists with commas', () => {
    const track = toTrackSummary({ ...aSpotifyTrack({ artists: [{ name: 'A' }, { name: 'B' }] }), id: 'x' });
    expect(track.artist).toBe('A, B');
  });

  it('keeps the explicit flag of Spotify as it is, and treats a missing one as not explicit', () => {
    const convert = (overrides: Parameters<typeof aSpotifyTrack>[0]) =>
      toTrackSummary({ ...aSpotifyTrack(overrides), id: 'x' }).explicit;
    expect(convert({ explicit: true })).toBe(true);
    expect(convert({ explicit: false })).toBe(false);
    expect(convert({})).toBe(false);
  });

  it('picks the smallest artwork that is sharp on 2x screens, else the first, or an empty string without images', () => {
    const image = (width: number | null) => ({ url: String(width), width, height: width });
    expect(pickAlbumArt([image(640), image(300), image(64)])).toBe('300');
    expect(pickAlbumArt([image(640), image(223)])).toBe('640');
    expect(pickAlbumArt([image(64), image(null)])).toBe('64');
    expect(pickAlbumArt([])).toBe('');
  });
});

describe('access token', () => {
  it('comes from the refresh_token and is reused until 60 seconds before it expires', async () => {
    await getAccessToken();
    expect(sentForm(0)).toEqual({ grant_type: 'refresh_token', refresh_token: 'spec-refresh-token' });
    vi.setSystemTime(NOW.getTime() + 3_539_000);
    await getAccessToken();
    expect(callsTo(TOKEN)).toHaveLength(1);
    vi.setSystemTime(NOW.getTime() + 3_540_000);
    await getAccessToken();
    expect(callsTo(TOKEN)).toHaveLength(2);
  });

  it('authenticates with the trimmed Secret even if it is surrounded by newlines', async () => {
    vi.stubEnv('SPOTIFY_CLIENT_SECRET', 'spec-client-secret\n');
    await getAccessToken();
    expect(new Headers(callsTo(TOKEN)[0]?.init?.headers).get('Authorization')).toBe(
      `Basic ${btoa('spec-client-id:spec-client-secret')}`,
    );
  });

  it('is refreshed on a 401, with a single retry', async () => {
    let first = true;
    respondTo(PLAYING, () => {
      const status = first ? 401 : 204;
      first = false;
      return new Response(null, { status });
    });
    expect((await api()).status).toBe(200);
    expect(callsTo(TOKEN)).toHaveLength(2);
  });

  it('reports an authentication failure if a new token still gets a 401', async () => {
    respondTo(PLAYING, () => new Response(null, { status: 401 }));
    const res = await api();
    expect(res.status).toBe(503);
    // What the operator has to do goes to the log only
    expect(await res.text()).not.toContain('npm run setup');
    expect(logged('error')).toContain('npm run setup');
    expect(callsTo(PLAYING)).toHaveLength(2);
  });

  it.each(['invalid_grant', 'invalid_client'])(
    'is not refreshed after %s until the credentials change, and the advice is logged only once',
    async (error) => {
      respondTo(TOKEN, tokenError(error));
      await api();
      expect((await api()).status).toBe(503);
      expect(callsTo(TOKEN)).toHaveLength(1);
      expect(console.error).toHaveBeenCalledTimes(1);
      expect(logged('error')).toContain(error);

      vi.stubEnv('SPOTIFY_REFRESH_TOKEN', 'new-refresh-token');
      await api();
      expect(callsTo(TOKEN)).toHaveLength(2);
    },
  );

  it('does not treat a 5xx as an authentication failure, and tries again after 15 seconds', async () => {
    respondTo(TOKEN, () => new Response('', { status: 503 }));
    await expect(collectNowPlaying()).rejects.toMatchObject({ name: 'SpotifyApiError', status: 503 });
    vi.setSystemTime(NOW.getTime() + 15_000);
    await api();
    expect(callsTo(TOKEN)).toHaveLength(2);
  });

  it('uses a new refresh_token once one is returned, and asks to register it without showing the value', async () => {
    respondTo(TOKEN, () => jsonOk({ access_token: 'a', expires_in: 3600, refresh_token: 'rotated-token' }));
    await getAccessToken();
    await getAccessToken(true);
    expect(sentForm(1)['refresh_token']).toBe('rotated-token');
    expect(logged('warn')).toContain('npm run setup');
    expect(logged('warn')).not.toContain('rotated-token');
  });

  it('falls back to the registered refresh_token when the rotated one is revoked', async () => {
    respondTo(TOKEN, () => jsonOk({ access_token: 'a', expires_in: 3600, refresh_token: 'rotated-token' }));
    await getAccessToken();
    respondTo(TOKEN, tokenError('invalid_grant'));
    await expect(getAccessToken(true)).rejects.toThrow('invalid_grant');
    respondTo(TOKEN, () => jsonOk({ access_token: 'b', expires_in: 3600 }));
    expect(await getAccessToken(true)).toBe('b');
    expect(sentForm(2)['refresh_token']).toBe('spec-refresh-token');
  });

  describe('when refreshes overlap and Spotify accepts the old refresh_token only once', () => {
    const rotated = () => jsonOk({ access_token: 'a', expires_in: 3600, refresh_token: 'rotated-token' });

    /** Starts two refreshes with the registered refresh_token. The test decides which one gets its response first. */
    function startTwoRefreshes() {
      const respond: ((res: Response) => void)[] = [];
      respondTo(TOKEN, () => new Promise((resolve) => respond.push(resolve)));
      const refreshes = [getAccessToken(true), getAccessToken(true)] as const;
      return { respond, refreshes };
    }

    async function expectRotatedTokenInUse() {
      respondTo(TOKEN, () => jsonOk({ access_token: 'b', expires_in: 3600 }));
      expect(await getAccessToken(true)).toBe('b');
      expect(sentForm(2)['refresh_token']).toBe('rotated-token');
    }

    it('uses the result of the refresh that succeeded if the other one fails after it', async () => {
      const { respond, refreshes } = startTwoRefreshes();
      respond[0]?.(rotated());
      expect(await refreshes[0]).toBe('a');
      respond[1]?.(tokenError('invalid_grant')());
      expect(await refreshes[1]).toBe('a');
      await expectRotatedTokenInUse();
    });

    it('recovers if the other one fails before it', async () => {
      const { respond, refreshes } = startTwoRefreshes();
      respond[1]?.(tokenError('invalid_grant')());
      await expect(refreshes[1]).rejects.toThrow('invalid_grant');
      respond[0]?.(rotated());
      expect(await refreshes[0]).toBe('a');
      await expectRotatedTokenInUse();
    });
  });
});

describe('429', () => {
  it('does not call Spotify until Retry-After has passed, and returns the remaining seconds', async () => {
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

  it('also waits after a 429 while refreshing the token', async () => {
    respondTo(TOKEN, () => new Response(null, { status: 429, headers: { 'Retry-After': '120' } }));
    await api();
    vi.setSystemTime(NOW.getTime() + 60_000);
    expect((await api()).headers.get('Retry-After')).toBe('60');
    expect(callsTo(TOKEN)).toHaveLength(1);
  });

  it.each([
    ['Quota', { error: { status: 429, message: 'Too many requests', reason: 'QUOTA_EXCEEDED' } }],
    ['Short-term rate limit', { error: { status: 429, message: 'Too many requests' } }],
  ])('logs which limit was exceeded: %s', async (name, body) => {
    respondTo(PLAYING, () => new Response(JSON.stringify(body), { status: 429, headers: { 'Retry-After': '30' } }));
    await api();
    expect(logged('warn')).toContain(`${name} exceeded`);
  });

  it.each([
    ['30', 30],
    ['1e+21', 1],
    // Exceeded quota. Not cut short even for a whole day
    ['86400', 86_400],
    ['99999999999', 24 * 86_400],
    ['Mon, 21 Sep 2026 12:00:10 GMT', 10],
    [null, 1],
  ])('reads Retry-After: %s as %d seconds', (value, seconds) => {
    expect(parseRetryAfter(value, NOW.getTime())).toBe(seconds);
  });
});

describe('missing and unreadable responses', () => {
  it.each([
    ['timeout', () => Promise.reject(new DOMException('timeout', 'TimeoutError')), 'SpotifyTimeoutError'],
    ['failed connection', () => Promise.reject(new TypeError('fetch failed')), 'SpotifyNetworkError'],
    ['body that is not JSON', () => new Response('<html>'), 'SpotifyApiError'],
  ])('%s', async (_name, respond, name) => {
    respondTo(PLAYING, respond);
    await expect(collectNowPlaying()).rejects.toMatchObject({ name });
    expect((await api()).status).toBe(503);
  });

  it('remembers an outage for 15 seconds without calling Spotify, then fetches again', async () => {
    respondTo(PLAYING, () => new Response('', { status: 500 }));
    expect((await api()).status).toBe(503);
    givenPlaying(aSpotifyTrack());
    vi.setSystemTime(NOW.getTime() + 14_999);
    expect((await api()).status).toBe(503);
    expect(callsTo(PLAYING)).toHaveLength(1);
    vi.setSystemTime(NOW.getTime() + 15_000);
    expect((await api()).status).toBe(200);
  });

  it('remembers a 401 with a new token for 15 seconds too, and logs the advice only once', async () => {
    respondTo(PLAYING, () => new Response(null, { status: 401 }));
    await api();
    const calls = callsTo('spotify.com').length;
    expect((await api()).status).toBe(503);
    expect(callsTo('spotify.com')).toHaveLength(calls);
    expect(logged('error').split('unauthorized')).toHaveLength(2);
  });

  it('limits how long calls to Spotify may take', async () => {
    givenPlaying(aSpotifyTrack());
    await api();
    expect(callsTo(TOKEN)[0]?.init?.signal).toBeInstanceOf(AbortSignal);
    expect(callsTo(PLAYING)[0]?.init?.signal).toBeInstanceOf(AbortSignal);
  });
});

describe('the log of a failed response', () => {
  const spotifyError = { error: { status: 403, message: 'Insufficient client scope' }, item: aSpotifyTrack() };

  it.each([
    [
      'the error message of the Spotify API',
      PLAYING,
      () => Response.json(spotifyError, { status: 403 }),
      'Insufficient client scope',
    ],
    ['the error code of the token endpoint', TOKEN, tokenError('invalid_request'), 'invalid_request'],
    [
      'only the status for other JSON',
      PLAYING,
      () => Response.json({ item: aSpotifyTrack() }, { status: 500 }),
      '(500)',
    ],
    [
      'only the status for a body that is not JSON',
      PLAYING,
      () => new Response('Midnight Drive', { status: 500 }),
      '(500)',
    ],
    ['no part of an unreadable success', PLAYING, () => new Response('{"item":{"name":"Midnight Drive"'), 'not JSON'],
  ])('has %s, and never track information', async (_name, url, respond, reason) => {
    respondTo(url, respond);
    await api();
    expect(logged('error')).toContain(reason);
    expect(logged('error')).not.toContain('Midnight Drive');
  });
});

it('explains a 403 with the conditions of the Personal Tier first', async () => {
  respondTo(PLAYING, () => new Response('', { status: 403 }));
  await api();
  expect(logged('error')).toMatch(/Spotify Premium.*User Management.*scope/);
});

describe('OAuth', () => {
  const app = { clientId: 'id', clientSecret: 'secret', redirectUri: 'http://127.0.0.1:8899/callback' };

  it('asks only for the scopes of the playing track and the playback history', () => {
    expect(SCOPES).toEqual(['user-read-currently-playing', 'user-read-recently-played']);
  });

  it('exchanges an authorization code for a refresh_token', async () => {
    respondTo(TOKEN, () => jsonOk({ access_token: 'a', refresh_token: 'r', expires_in: 3600 }));
    expect(await exchangeCodeForTokens(app, 'the-code')).toMatchObject({ refresh_token: 'r' });
    expect(sentForm(0)).toEqual({ grant_type: 'authorization_code', code: 'the-code', redirect_uri: app.redirectUri });
  });

  it('explains what to fix when the refresh_token is missing or the exchange fails', async () => {
    await expect(exchangeCodeForTokens(app, 'c')).rejects.toThrow('has no refresh_token');
    respondTo(TOKEN, tokenError('invalid_client', 401));
    await expect(exchangeCodeForTokens(app, 'c')).rejects.toThrow('Client ID or Client Secret');
  });
});
