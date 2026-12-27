/** What the public endpoints promise (what the cards show, how failures appear, headers, rate limiting). */
import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';

import { createApp } from '../app.js';
import { MARK_TTL_MS } from '../cache/fetchOnce.js';
import { artCache, nowPlayingCache } from '../cache/index.js';
import { REQUIRED_ENV } from '../config.js';
import { BADGE_DEADLINE_MS } from '../routes/badge.js';
import { collectNowPlaying } from '../core/collect.js';
import { RATE_LIMIT, bindingRateLimiter, rateLimitKey } from '../http/rateLimit.js';
import {
  DEMO_PAGE_CSP,
  EMBED_SCRIPT_CACHE_CONTROL,
  HSTS,
  PERMISSIONS_POLICY,
  REFERRER_POLICY,
} from '../http/securityHeaders.js';
import {
  ART_300,
  NOW_ISO,
  aLocalFile,
  aSpotifyTrack,
  aTrack,
  callsTo,
  givenNothingPlaying,
  givenPaused,
  givenPlaying,
  jsonOk,
  logged,
  respondTo,
} from './support.js';

const get = (path: string, headers: Record<string, string> = {}) => createApp().request(path, { headers });
const rateLimitedApp = () => createApp(() => Promise.resolve({ allowed: false, retryAfterSeconds: 60 }));

describe('the playback state', () => {
  it('has the playing track with only the fields that the card uses', async () => {
    givenPlaying(aSpotifyTrack());
    expect(await collectNowPlaying()).toEqual({
      is_playing: true,
      track: aTrack(),
      played_at: null,
      fetched_at: NOW_ISO,
    });
  });

  it.each([
    ['an ad or podcast', () => jsonOk({ is_playing: true, item: null })],
    ['a local file', () => jsonOk({ is_playing: true, item: aLocalFile() })],
    ['a 200 without a body', () => new Response('')],
    ['a 202 without a body', () => new Response('', { status: 202 })],
  ])('treats %s as no track', async (_name, respond) => {
    givenNothingPlaying();
    respondTo('/me/player/currently-playing', respond);
    expect(await collectNowPlaying()).toMatchObject({ is_playing: false, track: null });
  });

  it('does not call Spotify for 30 seconds, then fetches again', async () => {
    givenPlaying(aSpotifyTrack());
    await get('/embed');
    vi.setSystemTime(Date.now() + 29_999);
    await get('/badge.svg');
    expect(callsTo('/currently-playing')).toHaveLength(1);
    vi.setSystemTime(Date.now() + 1);
    await get('/embed');
    expect(callsTo('/currently-playing')).toHaveLength(2);
  });

  it('makes /embed say that the track could not be loaded when the configuration is missing, without naming the variables', async () => {
    vi.stubEnv('SPOTIFY_CLIENT_ID', '');
    const res = await get('/embed');
    expect(res.status).toBe(503);
    const body = await res.text();
    expect(body).toContain('<main class="root" lang="" data-refresh="30"><div class="card">');
    expect(body).toContain('Could not load the track');
    expect(body).not.toContain('SPOTIFY_CLIENT_ID');
  });

  it('keeps the body of a Spotify error out of /embed, and does not let failures be stored', async () => {
    respondTo('/currently-playing', () => new Response('internal detail', { status: 500 }));
    const res = await get('/embed');
    expect(res.status).toBe(503);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    const body = await res.text();
    expect(body).toContain('Could not load the track');
    expect(body).not.toContain('internal detail');
  });

  it('has no JSON endpoint (track information leaves only in cards with the logo and a link)', async () => {
    givenPlaying(aSpotifyTrack());
    expect((await get('/api/now-playing')).status).toBe(404);
    expect(callsTo('spotify.com')).toHaveLength(0);
  });
});

describe('returns the last played track when nothing is playing', () => {
  const PLAYED_AT = '2026-09-21T10:00:00.000Z';
  const json = () => collectNowPlaying();

  it('returns the paused track and when it was paused, without calling the playback history', async () => {
    givenPaused(aSpotifyTrack(), Date.parse(PLAYED_AT));
    expect(await json()).toEqual({ is_playing: false, track: aTrack(), played_at: PLAYED_AT, fetched_at: NOW_ISO });
    expect(callsTo('/recently-played')).toHaveLength(0);
  });

  it.each([undefined, 0, Date.parse(NOW_ISO) + 60_000])(
    'uses the current time if the pause time is %s',
    async (timestamp) => {
      givenPaused(aSpotifyTrack(), timestamp);
      expect(await json()).toMatchObject({ played_at: NOW_ISO });
    },
  );

  it('falls back to the latest track in the playback history, skipping local files', async () => {
    givenNothingPlaying([
      { track: aLocalFile(), played_at: NOW_ISO },
      { track: aSpotifyTrack(), played_at: PLAYED_AT },
    ]);
    expect(await json()).toEqual({ is_playing: false, track: aTrack(), played_at: PLAYED_AT, fetched_at: NOW_ISO });
  });

  it('cuts the time when the track was paused or last played down to the minute', async () => {
    givenPaused(aSpotifyTrack(), Date.parse('2026-09-21T10:00:42.123Z'));
    expect(await json()).toMatchObject({ played_at: PLAYED_AT });
    vi.advanceTimersByTime(60_000);
    givenNothingPlaying([{ track: aSpotifyTrack(), played_at: '2026-09-21T10:00:59.999Z' }]);
    expect(await json()).toMatchObject({ played_at: PLAYED_AT });
  });

  it('does not fetch the playback history again for 30 seconds, and never while playing', async () => {
    givenNothingPlaying();
    await json();
    await json();
    expect(callsTo('/recently-played')).toHaveLength(1);
    vi.setSystemTime(Date.now() + 30_000);
    givenPlaying(aSpotifyTrack());
    await json();
    expect(callsTo('/recently-played')).toHaveLength(1);
  });

  it('returns no track instead of failing when only the playback history fails, and logs it', async () => {
    givenNothingPlaying();
    respondTo('/recently-played', () => new Response('', { status: 403 }));
    expect(await json()).toMatchObject({ is_playing: false, track: null, played_at: null });
    expect(logged('warn')).toContain('Could not fetch the playback history');
  });

  it('leaves out only the time when the history has an unreadable one', async () => {
    givenNothingPlaying([{ track: aSpotifyTrack(), played_at: 'broken' }]);
    expect(await json()).toMatchObject({ track: aTrack(), played_at: null });
    expect(await (await get('/badge.svg')).text()).toContain('>LAST PLAYED<');
  });

  it('shows the last played time in UTC on /badge.svg', async () => {
    givenPaused(aSpotifyTrack(), Date.parse(PLAYED_AT));
    const svg = await (await get('/badge.svg')).text();
    expect(svg).toContain('LAST PLAYED · Sep 21 10:00 UTC');
    expect(svg).toContain('aria-label="Last played (Sep 21 10:00 UTC): Midnight Drive by Neon District"');
    expect(svg).not.toContain('now-playing-eq');
  });

  it('has the width set by CARD_WIDTH, also without a track', async () => {
    vi.stubEnv('CARD_WIDTH', '400');
    givenNothingPlaying();
    expect(await (await get('/badge.svg')).text()).toContain('width="400" height="174"');
  });

  it('shows that time in the zone set by TIME_ZONE', async () => {
    vi.stubEnv('TIME_ZONE', 'Asia/Tokyo');
    givenPaused(aSpotifyTrack(), Date.parse(PLAYED_AT));
    expect(await (await get('/badge.svg')).text()).toContain('LAST PLAYED · Sep 21 19:00 GMT+9');
  });
});

describe('/open', () => {
  const HOME = 'https://open.spotify.com/';
  const open = async (app = createApp()) => {
    const res = await app.request('/open');
    expect(res.status).toBe(302);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    return res.headers.get('Location');
  };

  it('redirects to the page of the track on the card', async () => {
    givenPlaying(aSpotifyTrack());
    expect(await open()).toBe('https://open.spotify.com/track/track-1');
  });

  it.each(['https://evil.example/', 'https://open.spotify.com.evil.example/', 'javascript:alert(1)'])(
    'does not redirect outside Spotify (%s)',
    async (spotify) => {
      givenPlaying(aSpotifyTrack({ external_urls: { spotify } }));
      expect(await open()).toBe(HOME);
    },
  );

  it('still goes to the track over the rate limit while it is cached, without calling Spotify', async () => {
    givenPlaying(aSpotifyTrack());
    await get('/badge.svg');
    const before = callsTo('').length;
    expect(await open(rateLimitedApp())).toBe('https://open.spotify.com/track/track-1');
    vi.setSystemTime(Date.now() + 30_000);
    expect(await open(rateLimitedApp())).toBe(HOME);
    expect(callsTo('')).toHaveLength(before);
  });

  it('goes to the Spotify home page without a track, after a failure, or over the rate limit', async () => {
    givenNothingPlaying();
    expect(await open()).toBe(HOME);
    expect(await open(rateLimitedApp())).toBe(HOME);
    vi.setSystemTime(Date.now() + 30_000);
    respondTo('/currently-playing', () => new Response('', { status: 500 }));
    expect(await open()).toBe(HOME);
  });
});

describe('/badge.svg', () => {
  it('returns an SVG with the artwork as a data URI (GitHub camo cannot draw external images)', async () => {
    givenPlaying(aSpotifyTrack());
    const res = await get('/badge.svg');
    expect(res.headers.get('Content-Type')).toContain('image/svg+xml');
    expect(res.headers.get('Cache-Control')).toContain('no-store');
    expect(res.headers.get('Content-Security-Policy')).toBe(
      "default-src 'none'; img-src data:; style-src 'unsafe-inline'",
    );
    const svg = await res.text();
    expect(svg).toContain('Midnight Drive');
    expect(svg).toContain('href="data:image/jpeg;base64,AQID"');
  });

  // camo (Fastly) keeps responses without max-age for minutes even with no-store (#63)
  it('sets private and max-age=0 so that GitHub camo does not keep old cards, failed ones included', async () => {
    givenPlaying(aSpotifyTrack());
    expect((await get('/badge.svg')).headers.get('Cache-Control')).toBe(
      'private, max-age=0, no-cache, no-store, must-revalidate',
    );
    vi.setSystemTime(Date.now() + 30_000);
    respondTo('/currently-playing', () => new Response('', { status: 500 }));
    const failed = await get('/badge.svg');
    expect(failed.headers.get('X-Now-Playing-Error')).toBe('spotify_unavailable');
    expect(failed.headers.get('Cache-Control')).toBe('private, max-age=0, no-cache, no-store, must-revalidate');
  });

  it('does not fetch the same artwork again', async () => {
    givenPlaying(aSpotifyTrack());
    await get('/badge.svg');
    await get('/badge.svg');
    expect(callsTo('i.scdn.co')).toHaveLength(1);
  });

  it('remembers failed artwork fetches for 15 seconds too', async () => {
    givenPlaying(aSpotifyTrack());
    respondTo('i.scdn.co', () => new Response('', { status: 500 }));
    await get('/badge.svg');
    await get('/badge.svg');
    expect(callsTo('i.scdn.co')).toHaveLength(1);
    vi.setSystemTime(Date.now() + 15_000);
    await get('/badge.svg');
    expect(callsTo('i.scdn.co')).toHaveLength(2);
  });

  it('shows the track even without the artwork', async () => {
    givenPlaying(aSpotifyTrack());
    respondTo('i.scdn.co', () => new Response('', { status: 500 }));
    const svg = await (await get('/badge.svg')).text();
    expect(svg).toContain('Midnight Drive');
    expect(svg).toContain('no art');
  });

  it('returns 200 with the "could not load" card when Spotify fails (camo hides images unless the status is 2xx)', async () => {
    respondTo('/currently-playing', () => new Response('', { status: 500 }));
    const res = await get('/badge.svg');
    expect(res.status).toBe(200);
    expect(res.headers.get('X-Now-Playing-Error')).toBe('spotify_unavailable');
    expect(await res.text()).toContain('Could not load the track');
  });
});

describe('requests to Spotify for one /badge.svg', () => {
  const requests = () => callsTo('').map(({ url }) => new URL(url).pathname.split('/').at(-1));

  it('are the token, the playing track, and the artwork at first, and none for the next view', async () => {
    givenPlaying(aSpotifyTrack());
    const svg = await (await get('/badge.svg')).text();
    expect(requests()).toEqual(['token', 'currently-playing', ART_300.split('/').at(-1)]);
    await get('/badge.svg');
    expect(requests()).toHaveLength(3);
    // The image itself loads nothing, because GitHub shows it without any requests from inside
    expect(svg.match(/(?:href|src)="(?!data:)[^"]*"|url\((?!#)[^)]*\)/g)).toBeNull();
  });

  it('add only the history when nothing is playing', async () => {
    givenNothingPlaying([{ track: aSpotifyTrack(), played_at: '2026-09-21T10:00:00Z' }]);
    await get('/badge.svg');
    expect(requests()).toEqual(['token', 'currently-playing', 'recently-played', ART_300.split('/').at(-1)]);
  });
});

describe('/badge.svg when Spotify is slow', () => {
  const never = () => new Promise<Response>(() => {});
  const ctx = { waitUntil: vi.fn(), passThroughOnException: () => {}, props: {} };
  const view = async (ms: number) => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    let res: Response | undefined;
    void Promise.resolve(createApp().request('/badge.svg', {}, {}, ctx)).then((value) => (res = value));
    await vi.advanceTimersByTimeAsync(ms);
    return res;
  };

  it('says that the track could not be loaded at the deadline, before camo gives up', async () => {
    respondTo('/currently-playing', never);
    expect(await view(BADGE_DEADLINE_MS - 1)).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1);
    const res = await view(BADGE_DEADLINE_MS);
    expect(res?.status).toBe(200);
    expect(res?.headers.get('X-Now-Playing-Error')).toBe('spotify_unavailable');
  });

  it('shows the track without the artwork if only that is late, with one deadline for both', async () => {
    const late = () =>
      new Promise<Response>((resolve) =>
        setTimeout(() => resolve(jsonOk({ is_playing: true, item: aSpotifyTrack() })), 5_000),
      );
    respondTo('/currently-playing', late);
    respondTo('i.scdn.co', never);
    const svg = await (await view(BADGE_DEADLINE_MS))?.text();
    expect(svg).toContain('Midnight Drive');
    expect(svg).toContain('no art');
  });

  it('keeps fetching after the response, so that the next view gets the track from the cache', async () => {
    const late = () =>
      new Promise<Response>((resolve) =>
        setTimeout(() => resolve(jsonOk({ is_playing: true, item: aSpotifyTrack() })), 9_000),
      );
    respondTo('/currently-playing', late);
    expect((await view(BADGE_DEADLINE_MS))?.headers.get('X-Now-Playing-Error')).toBe('spotify_unavailable');
    expect(ctx.waitUntil).toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(await (await get('/badge.svg')).text()).toContain('Midnight Drive');
    expect(callsTo('/currently-playing')).toHaveLength(1);
  });
});

describe('/embed', () => {
  it('draws the card on the server, with a link to the track and the logo', async () => {
    givenPlaying(aSpotifyTrack());
    const res = await get('/embed');
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain(
      '<a class="card" href="https://open.spotify.com/track/track-1" target="_blank" rel="noopener noreferrer"',
    );
    expect(html).toContain('<p class="track">Midnight Drive</p>');
    expect(html).toContain('<img class="logo" src="/spotify-logo.svg?theme=dark" alt="Spotify">');
    expect(html).toContain('<script src="/embed-refresh.js"></script>');
  });

  it('does not let the query or strings from Spotify inject attributes or tags', async () => {
    givenPlaying(aSpotifyTrack({ name: '<img src=x>', external_urls: { spotify: 'javascript:alert(1)' } }));
    const html = await (await get(`/embed?max_width=${encodeURIComponent('"><script>alert(1)</script>')}`)).text();
    expect(html).not.toContain('<script>alert');
    expect(html.match(/<script/g)).toHaveLength(1);
    expect(html).toContain('<p class="track">&lt;img src=x&gt;</p>');
    expect(html).not.toContain('javascript:');
  });

  it.each([
    ['', 'dark', true],
    ['?theme=nope', 'dark', true],
    ['?theme=light', 'light', false],
    ['?theme=dark', 'dark', false],
  ])(
    'uses the theme for %s (logo: %s, follows the viewer: %s), without painting outside the card',
    async (query, logo, auto) => {
      givenPlaying(aSpotifyTrack());
      const html = await (await get(`/embed${query}`)).text();
      expect(html).toContain(`src="/spotify-logo.svg?theme=${logo}"`);
      expect(html.includes('prefers-color-scheme: light')).toBe(auto);
      expect(html).toContain('body { margin: 0; padding: 4px; }');
      // With the name of a theme, the background would turn opaque in iframes on sites with another color scheme
      expect(html).toContain('<meta name="color-scheme" content="light dark">');
    },
  );

  it('allows only same-origin scripts, can be put in an iframe, and lets nothing along the way store it', async () => {
    givenPlaying(aSpotifyTrack());
    const res = await get('/embed');
    expect(res.headers.get('Content-Security-Policy')).toContain("script-src 'self'");
    expect(res.headers.get('Content-Security-Policy')).not.toContain('frame-ancestors');
    expect(res.headers.get('X-Frame-Options')).toBeNull();
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(res.headers.get('Cross-Origin-Resource-Policy')).toBe('cross-origin');
  });

  it('is shown by the demo page in an iframe, as on other sites', () => {
    expect(readFileSync('public/index.html', 'utf8')).toContain('<iframe src="/embed"');
  });
});

describe('/spotify-logo.svg', () => {
  it('can be loaded as an image by /embed, and is not rate limited', async () => {
    const res = await rateLimitedApp().request('/spotify-logo.svg?theme=light');
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toContain('image/svg+xml');
    expect(await res.text()).toContain('fill="#000"');
  });
});

describe('shared headers', () => {
  it.each(['/open', '/badge.svg', '/health', '/unknown'])('%s cannot be put in an iframe', async (path) => {
    givenNothingPlaying();
    const res = await get(path);
    expect(res.headers.get('X-Frame-Options')).toBe('DENY');
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
  });

  it('gives static files, which skip the Worker, the same values through public/_headers', () => {
    const headers = readFileSync('public/_headers', 'utf8');
    expect(headers).toContain(`Referrer-Policy: ${REFERRER_POLICY}`);
    expect(headers).toContain(`Permissions-Policy: ${PERMISSIONS_POLICY}`);
    expect(headers).toContain(`Strict-Transport-Security: ${HSTS}`);
    expect(headers.split(`Content-Security-Policy: ${DEMO_PAGE_CSP}`)).toHaveLength(3); // / and /index.html
    expect(headers).toContain(`/embed-refresh.js\n  Cache-Control: ${EMBED_SCRIPT_CACHE_CONTROL}`);
  });

  it('returns a JSON 404 for unknown paths', async () => {
    const res = await get('/unknown');
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ code: 'not_found' });
  });

  it('returns 200 for /health without calling Spotify, and lets nothing store it', async () => {
    const res = await get('/health');
    expect(await res.json()).toEqual({ status: 'ok' });
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(callsTo('spotify.com')).toHaveLength(0);
  });
});

describe('rate limiting', () => {
  it('returns 429 with Retry-After over the limit, and a card that says so in the iframe, without calling Spotify', async () => {
    const res = await rateLimitedApp().request('/embed');
    expect(res.status).toBe(429);
    expect(res.headers.get('Retry-After')).toBe('60');
    expect(await res.text()).toContain('Could not load the track');
    expect(callsTo('spotify.com')).toHaveLength(0);
  });

  it('shows the cached track over the limit in the iframe, as /open goes to it, until the cache expires', async () => {
    givenPlaying(aSpotifyTrack());
    await get('/embed');
    const before = callsTo('').length;
    // Halfway through the 30 seconds of the cache, so that a 429 that kept the track longer would show at the end
    vi.setSystemTime(Date.now() + 15_000);
    const res = await rateLimitedApp().request('/embed');
    expect(res.status).toBe(429);
    expect(res.headers.get('Retry-After')).toBe('60');
    expect(await res.text()).toContain('Midnight Drive');
    vi.setSystemTime(Date.now() + 15_000);
    const expired = await rateLimitedApp().request('/embed');
    expect(expired.status).toBe(429);
    expect(await expired.text()).toContain('Could not load the track');
    expect(callsTo('')).toHaveLength(before);
  });

  it('does not count /badge.svg (camo fetches it for everyone, so all readers of a README would share one bucket)', async () => {
    givenPlaying(aSpotifyTrack());
    const res = await rateLimitedApp().request('/badge.svg');
    expect(await res.text()).toContain('NOW PLAYING');
  });

  it.each(['/health', '/spotify-logo.svg'])('does not count %s, which never calls Spotify', async (path) => {
    expect((await rateLimitedApp().request(path)).status).toBe(200);
  });

  it('counts per client IP', async () => {
    const limit = vi.fn(() => Promise.resolve({ success: true }));
    givenNothingPlaying();
    await createApp(bindingRateLimiter({ limit })).request('/embed', {
      headers: { 'cf-connecting-ip': '192.0.2.1' },
    });
    expect(limit).toHaveBeenCalledWith({ key: '192.0.2.1' });
  });

  it.each([
    ['192.0.2.1', '192.0.2.1'],
    ['::ffff:192.0.2.1', '192.0.2.1'],
    // Users can change the lower 64 bits at will, so count per /64
    ['2001:db8:1:2:aaaa::1', '2001:db8:1:2::/64'],
    ['2001:db8:1:2:bbbb::2', '2001:db8:1:2::/64'],
    ['999.0.2.1', 'unknown'],
    [undefined, 'unknown'],
  ])('counts %s as %s', (address, key) => {
    expect(rateLimitKey(address)).toBe(key);
  });

  it('has the same limit as cloudflare.config.ts', () => {
    const config = readFileSync('cloudflare.config.ts', 'utf8');
    expect(config).toContain(`{ limit: ${RATE_LIMIT.limit}, period: ${RATE_LIMIT.windowSeconds} }`);
  });
});

describe('simultaneous requests', () => {
  const tenTimes = (path: string) => Promise.all(Array.from({ length: 10 }, async () => get(path)));
  const callCounts = () => ['/api/token', '/currently-playing', 'i.scdn.co'].map((url) => callsTo(url).length);

  it('call Spotify and fetch the artwork once, and all get the card', async () => {
    givenPlaying(aSpotifyTrack());
    const svgs = await Promise.all((await tenTimes('/badge.svg')).map((res) => res.text()));
    expect(callCounts()).toEqual([1, 1, 1]);
    expect(svgs.filter((svg) => svg.includes('Midnight Drive') && svg.includes('data:image/jpeg'))).toHaveLength(10);
  });

  it('call Spotify once during an outage too, and all get the failure', async () => {
    respondTo('/currently-playing', () => new Response('', { status: 500 }));
    expect((await tenTimes('/embed')).map((res) => res.status)).toEqual(Array(10).fill(503));
    expect(callCounts()).toEqual([1, 1, 0]);
  });

  it('do not wait forever for a request that was stopped while fetching', async () => {
    let first = true;
    respondTo('/currently-playing', () => {
      if (!first) return Response.json({ is_playing: true, item: aSpotifyTrack() });
      first = false;
      return new Promise(() => {});
    });
    void get('/embed');
    const waiting = get('/embed');
    await vi.waitFor(() => expect(callsTo('/currently-playing')).toHaveLength(1));
    vi.setSystemTime(Date.now() + MARK_TTL_MS);
    expect((await waiting).status).toBe(200);
    expect(callsTo('/currently-playing')).toHaveLength(2);
  });
});

describe('expired data from Spotify', () => {
  it('is deleted by the next request, even if that request does not read it', async () => {
    givenPlaying(aSpotifyTrack());
    await get('/badge.svg');
    expect([nowPlayingCache.size, artCache.size]).toEqual([1, 1]);
    vi.setSystemTime(Date.now() + 30_000);
    await get('/health');
    expect([nowPlayingCache.size, artCache.size]).toEqual([0, 1]);
    vi.setSystemTime(Date.now() + 570_000);
    await get('/health');
    expect([nowPlayingCache.size, artCache.size]).toEqual([0, 0]);
  });
});

describe('unexpected errors', () => {
  it('return 500 and go to the log only, not to the response', async () => {
    const app = createApp(() => Promise.reject(new Error('internal detail')));
    const res = await app.request('/embed');
    const body = await res.text();
    expect(res.status).toBe(500);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(JSON.parse(body)).toMatchObject({ code: 'internal_error' });
    expect(body).not.toContain('internal detail');
    expect(logged('error')).toContain('internal detail');
    vi.mocked(console.error).mockClear(); // support.ts fails the test on unexpected [error] logs
  });
});

describe('settings in cloudflare.config.ts', () => {
  // Forks get the defaults, and a deployment can choose other values without changing the file
  it.each([
    ['TIME_ZONE', undefined, 'UTC'],
    ['TIME_ZONE', '', 'UTC'],
    ['TIME_ZONE', 'Asia/Tokyo', 'Asia/Tokyo'],
    ['CARD_WIDTH', undefined, '460'],
    ['CARD_WIDTH', '', '460'],
    ['CARD_WIDTH', '400', '400'],
  ])('%s has its default unless the environment that builds sets it (%s)', async (name, value, expected) => {
    vi.stubEnv(name, value);
    vi.resetModules();
    const { default: config } = await import('../../cloudflare.config.js');
    expect(config).toMatchObject({ worker: { env: { [name]: { value: expected } } } });
  });
});

describe('declared credentials', () => {
  // Without the declaration, cf dev does not pass the values in .dev.vars to the Worker
  it('declares every required environment variable as a secret in cloudflare.config.ts', () => {
    const declared = [
      ...readFileSync('cloudflare.config.ts', 'utf8').matchAll(/^\s*(\w+): bindings\.secret\(\)/gm),
    ].map((m) => m[1]);
    expect(declared).toEqual([...REQUIRED_ENV]);
  });
});
