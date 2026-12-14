/** 公開するエンドポイントの約束（応答の形、失敗の見せ方、ヘッダー、CORS、レート制限）。 */
import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';

import { createApp } from '../app.js';
import { REQUIRED_ENV } from '../config.js';
import { renderNoscriptCard } from '../render/page.js';
import { RATE_LIMIT, bindingRateLimiter, rateLimitKey } from '../http/rateLimit.js';
import {
  DEMO_PAGE_CSP,
  EMBED_SCRIPT_CACHE_CONTROL,
  HSTS,
  PERMISSIONS_POLICY,
  REFERRER_POLICY,
} from '../http/securityHeaders.js';
import {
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

describe('/api/now-playing', () => {
  it('再生中の曲を、カードに使う項目だけで返す', async () => {
    givenPlaying(aSpotifyTrack());
    const res = await get('/api/now-playing');
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({ is_playing: true, track: aTrack(), played_at: null, fetched_at: NOW_ISO });
  });

  it.each([
    ['広告・ポッドキャスト', () => jsonOk({ is_playing: true, item: null })],
    ['ローカルファイル', () => jsonOk({ is_playing: true, item: aLocalFile() })],
    ['本文の無い 200', () => new Response('')],
    ['本文の無い 202', () => new Response('', { status: 202 })],
  ])('%s は、曲が無いものとして扱う', async (_name, respond) => {
    givenNothingPlaying();
    respondTo('/me/player/currently-playing', respond);
    expect(await (await get('/api/now-playing')).json()).toMatchObject({ is_playing: false, track: null });
  });

  it('30秒は Spotify を呼ばず、過ぎたら取り直す', async () => {
    givenPlaying(aSpotifyTrack());
    await get('/api/now-playing');
    vi.setSystemTime(Date.now() + 29_999);
    await get('/api/now-playing');
    expect(callsTo('/currently-playing')).toHaveLength(1);
    vi.setSystemTime(Date.now() + 1);
    await get('/api/now-playing');
    expect(callsTo('/currently-playing')).toHaveLength(2);
  });

  it('設定が無ければ 503 を返し、環境変数名はログにだけ出す', async () => {
    vi.stubEnv('SPOTIFY_CLIENT_ID', '');
    const res = await get('/api/now-playing');
    expect(res.status).toBe(503);
    const body = await res.text();
    expect(JSON.parse(body)).toMatchObject({ code: 'not_configured' });
    expect(body).not.toContain('SPOTIFY_CLIENT_ID');
    expect(vi.mocked(console.error).mock.calls.flat().join()).toContain('SPOTIFY_CLIENT_ID');
  });

  it('Spotify のエラーの本文は返さず、ステータスだけを伝える。失敗は保存させない', async () => {
    respondTo('/currently-playing', () => new Response('internal detail', { status: 500 }));
    const res = await get('/api/now-playing');
    expect(res.status).toBe(502);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    const body = await res.text();
    expect(JSON.parse(body)).toMatchObject({ code: 'spotify_error', spotify_status: 500 });
    expect(body).not.toContain('internal detail');
  });
});

describe('再生していないときは、最後に聴いた曲を返す', () => {
  const PLAYED_AT = '2026-09-21T10:00:00.000Z';
  const json = async (): Promise<unknown> => (await get('/api/now-playing')).json();

  it('一時停止中なら、止めた曲と止めた時刻を返し、再生履歴は呼ばない', async () => {
    givenPaused(aSpotifyTrack(), Date.parse(PLAYED_AT));
    expect(await json()).toEqual({ is_playing: false, track: aTrack(), played_at: PLAYED_AT, fetched_at: NOW_ISO });
    expect(callsTo('/recently-played')).toHaveLength(0);
  });

  it.each([undefined, 0, Date.parse(NOW_ISO) + 60_000])('止めた時刻が %s なら、取得した時刻で代える', async (timestamp) => {
    givenPaused(aSpotifyTrack(), timestamp);
    expect(await json()).toMatchObject({ played_at: NOW_ISO });
  });

  it('止めた曲も分からなければ、再生履歴の最新の曲を返す。ローカルファイルは飛ばす', async () => {
    givenNothingPlaying([
      { track: aLocalFile(), played_at: NOW_ISO },
      { track: aSpotifyTrack(), played_at: PLAYED_AT },
    ]);
    expect(await json()).toEqual({ is_playing: false, track: aTrack(), played_at: PLAYED_AT, fetched_at: NOW_ISO });
  });

  it('再生履歴も 30 秒は取り直さない。再生中は呼ばない', async () => {
    givenNothingPlaying();
    await json();
    await json();
    expect(callsTo('/recently-played')).toHaveLength(1);
    vi.setSystemTime(Date.now() + 30_000);
    givenPlaying(aSpotifyTrack());
    await json();
    expect(callsTo('/recently-played')).toHaveLength(1);
  });

  it('再生履歴だけが失敗したら、失敗にせず曲なしで返し、ログに残す', async () => {
    givenNothingPlaying();
    respondTo('/recently-played', () => new Response('', { status: 403 }));
    expect(await json()).toMatchObject({ is_playing: false, track: null, played_at: null });
    expect(logged('warn')).toContain('再生履歴を取得できませんでした');
  });

  it('再生履歴の時刻が読めなければ、時刻だけを省く', async () => {
    givenNothingPlaying([{ track: aSpotifyTrack(), played_at: 'broken' }]);
    expect(await json()).toMatchObject({ track: aTrack(), played_at: null });
    expect(await (await get('/badge.svg')).text()).toContain('>LAST PLAYED<');
  });

  it('/badge.svg にも、最後に聴いた時刻（日本時間）つきで出す', async () => {
    givenPaused(aSpotifyTrack(), Date.parse(PLAYED_AT));
    const svg = await (await get('/badge.svg')).text();
    expect(svg).toContain('LAST PLAYED · 9/21 19:00');
    expect(svg).toContain('aria-label="最後に再生（9/21 19:00）: Midnight Drive / Neon District"');
    expect(svg).not.toContain('now-playing-eq');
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

  it('カードに出ている曲のページへ転送する', async () => {
    givenPlaying(aSpotifyTrack());
    expect(await open()).toBe('https://open.spotify.com/track/track-1');
  });

  it.each(['https://evil.example/', 'https://open.spotify.com.evil.example/', 'javascript:alert(1)'])(
    'Spotify 以外（%s）へは転送しない',
    async (spotify) => {
      givenPlaying(aSpotifyTrack({ external_urls: { spotify } }));
      expect(await open()).toBe(HOME);
    }
  );

  it('曲が無い・取得できない・回数を超えたときは、Spotify のトップページへ送る', async () => {
    givenNothingPlaying();
    expect(await open()).toBe(HOME);
    expect(await open(rateLimitedApp())).toBe(HOME);
    vi.setSystemTime(Date.now() + 30_000);
    respondTo('/currently-playing', () => new Response('', { status: 500 }));
    expect(await open()).toBe(HOME);
  });
});

describe('/badge.svg', () => {
  it('ジャケットを data URI で埋めた SVG を返す（GitHub の camo は外部の画像を描けない）', async () => {
    givenPlaying(aSpotifyTrack());
    const res = await get('/badge.svg');
    expect(res.headers.get('Content-Type')).toContain('image/svg+xml');
    expect(res.headers.get('Cache-Control')).toContain('no-store');
    expect(res.headers.get('Content-Security-Policy')).toBe("default-src 'none'; img-src data:; style-src 'unsafe-inline'");
    const svg = await res.text();
    expect(svg).toContain('Midnight Drive');
    expect(svg).toContain('href="data:image/jpeg;base64,AQID"');
  });

  it('同じジャケットは取り直さない', async () => {
    givenPlaying(aSpotifyTrack());
    await get('/badge.svg');
    await get('/badge.svg');
    expect(callsTo('i.scdn.co')).toHaveLength(1);
  });

  it('ジャケットの取得の失敗も15秒覚える', async () => {
    givenPlaying(aSpotifyTrack());
    respondTo('i.scdn.co', () => new Response('', { status: 500 }));
    await get('/badge.svg');
    await get('/badge.svg');
    expect(callsTo('i.scdn.co')).toHaveLength(1);
    vi.setSystemTime(Date.now() + 15_000);
    await get('/badge.svg');
    expect(callsTo('i.scdn.co')).toHaveLength(2);
  });

  it('ジャケットが取れなくても、曲は出す', async () => {
    givenPlaying(aSpotifyTrack());
    respondTo('i.scdn.co', () => new Response('', { status: 500 }));
    const svg = await (await get('/badge.svg')).text();
    expect(svg).toContain('Midnight Drive');
    expect(svg).toContain('no art');
  });

  it('Spotify の失敗でも 200 で「取得できませんでした」を返す（camo は 2xx 以外の画像を表示しない）', async () => {
    respondTo('/currently-playing', () => new Response('', { status: 500 }));
    const res = await get('/badge.svg');
    expect(res.status).toBe(200);
    expect(res.headers.get('X-Now-Playing-Error')).toBe('spotify_unavailable');
    expect(await res.text()).toContain('取得できませんでした');
  });
});

describe('/embed', () => {
  it('embed.js を読むだけのページで、Spotify は呼ばない', async () => {
    const res = await get('/embed?theme=light&transparent=true&max_width=full&refresh=60');
    const html = await res.text();
    expect(html).toContain(
      '<script src="/embed.js" data-theme="light" data-transparent="true" data-max-width="full" data-refresh="60"></script>'
    );
    expect(callsTo('spotify.com')).toHaveLength(0);
  });

  it('JavaScript が動かないときは、/badge.svg を /open へのリンクとして出す', async () => {
    const light = await (await get('/embed?theme=light')).text();
    expect(light).toContain(renderNoscriptCard('light'));
    expect(renderNoscriptCard('light')).toContain('<a href="/open" target="_blank" rel="noopener noreferrer">');
    expect(renderNoscriptCard('light')).toContain('src="/badge.svg?theme=light"');
    // auto は閲覧者の設定で切り替える
    expect(renderNoscriptCard('auto')).toContain('media="(prefers-color-scheme: light)" srcset="/badge.svg?theme=light"');
    expect(readFileSync('public/index.html', 'utf8')).toContain(renderNoscriptCard('auto'));
  });

  it('クエリから属性やタグを差し込めない', async () => {
    const html = await (await get(`/embed?max_width=${encodeURIComponent('"><script>alert(1)</script>')}`)).text();
    expect(html).not.toContain('<script>alert');
    expect(html.match(/<script/g)).toHaveLength(1);
  });

  it.each([
    ['', 'dark'],
    ['?theme=light', 'light'],
    ['?theme=auto', 'light dark'],
    // テーマ名のままだと、配色の違うサイトの iframe で背景が不透明になる
    ['?theme=light&transparent=true', 'light dark'],
  ])('%s の color-scheme は %s', async (query, scheme) => {
    expect(await (await get(`/embed${query}`)).text()).toContain(`<meta name="color-scheme" content="${scheme}">`);
  });

  it('スクリプトは同じオリジンのものだけを許し、iframe に入れられる', async () => {
    const res = await get('/embed');
    expect(res.headers.get('Content-Security-Policy')).toContain("script-src 'self'");
    expect(res.headers.get('Content-Security-Policy')).not.toContain('frame-ancestors');
    expect(res.headers.get('X-Frame-Options')).toBeNull();
    expect(res.headers.get('Cross-Origin-Resource-Policy')).toBe('cross-origin');
  });
});

describe('/spotify-logo.svg', () => {
  it('他サイトの embed.js から画像として読める。レート制限では数えない', async () => {
    const res = await rateLimitedApp().request('/spotify-logo.svg?theme=light');
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toContain('image/svg+xml');
    expect(res.headers.get('Cross-Origin-Resource-Policy')).toBe('cross-origin');
    expect(await res.text()).toContain('fill="#000"');
  });
});

describe('共通のヘッダー', () => {
  it.each(['/api/now-playing', '/badge.svg', '/health', '/unknown'])('%s は iframe に入れられない', async (path) => {
    givenNothingPlaying();
    const res = await get(path);
    expect(res.headers.get('X-Frame-Options')).toBe('DENY');
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
  });

  it('Worker を通らない静的ファイルにも、public/_headers で同じ値を付ける', () => {
    const headers = readFileSync('public/_headers', 'utf8');
    expect(headers).toContain(`Referrer-Policy: ${REFERRER_POLICY}`);
    expect(headers).toContain(`Permissions-Policy: ${PERMISSIONS_POLICY}`);
    expect(headers).toContain(`Strict-Transport-Security: ${HSTS}`);
    expect(headers.split(`Content-Security-Policy: ${DEMO_PAGE_CSP}`)).toHaveLength(3); // / と /index.html
    expect(headers).toContain(`Cache-Control: ${EMBED_SCRIPT_CACHE_CONTROL}`);
  });

  it('知らないパスは JSON の 404', async () => {
    const res = await get('/unknown');
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ code: 'not_found' });
  });

  it('/health は Spotify を呼ばずに 200 を返す', async () => {
    expect(await (await get('/health')).json()).toEqual({ status: 'ok' });
    expect(callsTo('spotify.com')).toHaveLength(0);
  });
});

describe('CORS', () => {
  const allowed = async (configured: string, origin: string) => {
    vi.stubEnv('CORS_ORIGIN', configured);
    givenNothingPlaying();
    return (await get('/api/now-playing', { Origin: origin })).headers.get('Access-Control-Allow-Origin');
  };

  it('既定では、どのオリジンにも許可しない', async () => {
    expect(await allowed('', 'https://a.example')).toBeNull();
  });

  it('設定したオリジンにだけ許可する（カンマ区切り、末尾の / は無視）', async () => {
    const configured = 'https://a.example/, https://b.example';
    expect(await allowed(configured, 'https://a.example')).toBe('https://a.example');
    expect(await allowed(configured, 'https://b.example')).toBe('https://b.example');
    expect(await allowed(configured, 'https://evil.example')).toBeNull();
  });

  it('* ならすべてに許可する。ほかのオリジンと一緒に書かれた * は無視する', async () => {
    expect(await allowed('*', 'https://a.example')).toBe('*');
    expect(await allowed('*,https://a.example', 'https://evil.example')).toBeNull();
  });

  it('他オリジンの embed.js が Retry-After を読める', async () => {
    vi.stubEnv('CORS_ORIGIN', 'https://a.example');
    givenNothingPlaying();
    const res = await get('/api/now-playing', { Origin: 'https://a.example' });
    expect(res.headers.get('Access-Control-Expose-Headers')).toContain('Retry-After');
  });
});

describe('レート制限', () => {
  it('超えたら 429 と Retry-After を返し、Spotify は呼ばない', async () => {
    const res = await rateLimitedApp().request('/api/now-playing');
    expect(res.status).toBe(429);
    expect(res.headers.get('Retry-After')).toBe('60');
    expect(await res.json()).toMatchObject({ code: 'rate_limited' });
    expect(callsTo('spotify.com')).toHaveLength(0);
  });

  it('/badge.svg は数えない（camo がまとめて取りに来るので、README を見た全員が同じ枠になる）', async () => {
    givenPlaying(aSpotifyTrack());
    const res = await rateLimitedApp().request('/badge.svg');
    expect(await res.text()).toContain('NOW PLAYING');
  });

  it.each(['/health', '/embed'])('%s は Spotify を呼ばないので、数えない', async (path) => {
    expect((await rateLimitedApp().request(path)).status).toBe(200);
  });

  it('接続元の IP ごとに数える', async () => {
    const limit = vi.fn(() => Promise.resolve({ success: true }));
    givenNothingPlaying();
    await createApp(bindingRateLimiter({ limit })).request('/api/now-playing', {
      headers: { 'cf-connecting-ip': '192.0.2.1' },
    });
    expect(limit).toHaveBeenCalledWith({ key: '192.0.2.1' });
  });

  it.each([
    ['192.0.2.1', '192.0.2.1'],
    ['::ffff:192.0.2.1', '192.0.2.1'],
    // 利用者は下位 64 ビットを自由に変えられるので、/64 でまとめて数える
    ['2001:db8:1:2:aaaa::1', '2001:db8:1:2::/64'],
    ['2001:db8:1:2:bbbb::2', '2001:db8:1:2::/64'],
    ['999.0.2.1', 'unknown'],
    [undefined, 'unknown'],
  ])('%s は %s として数える', (address, key) => {
    expect(rateLimitKey(address)).toBe(key);
  });

  it('上限は cloudflare.config.ts の設定と一致する', () => {
    const config = readFileSync('cloudflare.config.ts', 'utf8');
    expect(config).toContain(`{ limit: ${RATE_LIMIT.limit}, period: ${RATE_LIMIT.windowSeconds} }`);
  });
});

describe('想定外のエラー', () => {
  it('500 を返し、内容は応答に出さずログにだけ残す', async () => {
    const app = createApp(() => Promise.reject(new Error('内部の詳細')));
    const res = await app.request('/api/now-playing');
    const body = await res.text();
    expect(res.status).toBe(500);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(JSON.parse(body)).toMatchObject({ code: 'internal_error' });
    expect(body).not.toContain('内部の詳細');
    expect(logged('error')).toContain('内部の詳細');
    vi.mocked(console.error).mockClear(); // support.ts が、想定外の [error] ログを失敗にするため
  });
});

describe('認証情報の宣言', () => {
  // 宣言が無いと、cf dev は .dev.vars にある値を Worker に渡さない
  it('必須の環境変数は、すべて cloudflare.config.ts に Secrets として宣言してある', () => {
    const declared = [...readFileSync('cloudflare.config.ts', 'utf8').matchAll(/^\s*(\w+): bindings\.secret\(\)/gm)].map((m) => m[1]);
    expect(declared).toEqual([...REQUIRED_ENV]);
  });
});
