/** 設定まわり（Worker の入口での知らせ方、npm run setup）。 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createInterface } from 'node:readline';
import { PassThrough } from 'node:stream';
import { join } from 'node:path';
import type { ExecutionContext } from '@cloudflare/workers-types';

import { ask, askSpotifyApp, browserCommand, renewalDate, runOAuthFlow, upsertVarsFile } from '../cli/setup.js';
import { corsNotice } from '../corsOrigins.js';
import { givenNothingPlaying, jsonOk, logged, respondTo } from './support.js';

describe('Client Secret の入力', () => {
  // Backspace や矢印キーのあとは、readline がプロンプトと入力済みの文字をまとめて書き直す
  it.each([
    ['そのまま入力', [...'sEcReT'], 'sEcReT'],
    ['Backspace で直す', [...'sEcReTx', '\x7f'], 'sEcReT'],
    ['途中に戻って書き足す', [...'sEcRe', '\x1b[D', '\x1b[D', 'X'], 'sEcXRe'],
  ])('画面に出さない: %s', async (_name, keys, expected) => {
    const input = new PassThrough();
    const output = new PassThrough();
    let screen = '';
    output.on('data', (chunk: Buffer) => (screen += chunk.toString()));
    vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    const rl = createInterface({ input, output, terminal: true });

    const answer = ask(rl, '  Client Secret: ', true);
    for (const key of keys) input.write(key);
    input.write('\r');

    expect(await answer).toBe(expected);
    rl.close();
    expect(screen).toContain('Client Secret: ');
    expect(screen.replaceAll('Client Secret: ', '')).not.toMatch(/[sEcRTxX]{2}|[sERTxX]/);
  });
});

describe('Worker の入口', () => {
  const request = async (env: object = {}) => {
    vi.resetModules();
    const { default: worker } = await import('../worker.js');
    return worker.fetch(new Request('https://card.example/api/now-playing'), env, {} as ExecutionContext);
  };

  it('設定の漏れをログで知らせ、リクエストには 503 で答える', async () => {
    vi.stubEnv('SPOTIFY_REFRESH_TOKEN', '');
    expect((await request()).status).toBe(503);
    expect(logged('error')).toContain('SPOTIFY_REFRESH_TOKEN');
    expect(logged('error')).toContain('npm run setup');
  });

  it('レート制限のバインディングが無ければ、制限せずに動き、そのことを知らせる', async () => {
    givenNothingPlaying();
    expect((await request()).status).toBe(200);
    expect(logged('warn')).toContain('RATE_LIMITER');
  });

  it('バインディングがあれば使う', async () => {
    const res = await request({ RATE_LIMITER: { limit: () => Promise.resolve({ success: false }) } });
    expect(res.status).toBe(429);
  });

  it('CORS_ORIGIN の読めない値と、空のときの影響を知らせる', async () => {
    vi.stubEnv('CORS_ORIGIN', 'a.example');
    givenNothingPlaying();
    await request();
    expect(logged('warn')).toContain('a.example');
    expect(logged('info')).toContain('embed.js からは読めません');
    expect(corsNotice(['*'])).toContain('どのサイトからでも');
    expect(corsNotice(['https://a.example'])).toBeNull();
  });
});

describe('npm run setup', () => {
  const answers = (...values: string[]) => {
    const queries: string[] = [];
    return { queries, prompt: (query: string) => (queries.push(query), Promise.resolve(values.shift() ?? '')) };
  };

  it('Client ID と Secret を聞き、使えない値は聞き直す', async () => {
    const { prompt, queries } = answers('', 'my-id', 'bad\nSECRET=x', ' my-secret ');
    expect(await askSpotifyApp(prompt, {})).toEqual({ clientId: 'my-id', clientSecret: 'my-secret' });
    expect(queries).toHaveLength(4);
  });

  it('保存済みなら既定でそれを使い、y なら入れ替える', async () => {
    const saved = { SPOTIFY_CLIENT_ID: 'id', SPOTIFY_CLIENT_SECRET: 'secret' };
    expect(await askSpotifyApp(answers('').prompt, saved)).toEqual({ clientId: 'id', clientSecret: 'secret' });
    expect(await askSpotifyApp(answers('y', 'id2', 'secret2').prompt, saved)).toEqual({
      clientId: 'id2',
      clientSecret: 'secret2',
    });
  });

  it('取り直しの期限は6か月後。その日が無い月では月末にする', () => {
    expect(renewalDate(new Date('2026-12-14T00:00:00Z'))).toBe('2027-06-14');
    expect(renewalDate(new Date('2026-08-31T00:00:00Z'))).toBe('2027-02-28');
  });

  it('Windows では、& を含む URL を1つの引数のまま渡す', () => {
    const url = 'https://accounts.spotify.com/authorize?a=1&b=2';
    expect(browserCommand(url, 'win32')).toEqual({ command: 'rundll32.exe', args: ['url.dll,FileProtocolHandler', url] });
    expect(browserCommand(url, 'darwin')).toEqual({ command: 'open', args: [url] });
  });

  describe('.dev.vars', () => {
    let dir: string;
    beforeEach(() => void (dir = mkdtempSync(join(tmpdir(), 'now-playing-embed-'))));
    afterEach(() => rmSync(dir, { recursive: true }));
    const values = { SPOTIFY_CLIENT_ID: 'id', SPOTIFY_CLIENT_SECRET: 'secret', SPOTIFY_REFRESH_TOKEN: 'AQ-token_1' };

    it('本人だけが読めるファイルに、Spotify の3つだけを書く', () => {
      const path = join(dir, '.dev.vars');
      upsertVarsFile(path, values);
      expect(readFileSync(path, 'utf8')).toBe(
        'SPOTIFY_CLIENT_ID=id\nSPOTIFY_CLIENT_SECRET=secret\nSPOTIFY_REFRESH_TOKEN=AQ-token_1\n'
      );
      expect(statSync(path).mode & 0o777).toBe(0o600);
    });

    it('すでにある行は差し替え、ほかの行は残す', () => {
      const path = join(dir, '.dev.vars');
      writeFileSync(path, '# memo\nexport SPOTIFY_CLIENT_ID = old\nOTHER=1\n');
      upsertVarsFile(path, values);
      expect(readFileSync(path, 'utf8').split('\n').slice(0, 3)).toEqual(['# memo', 'SPOTIFY_CLIENT_ID=id', 'OTHER=1']);
    });

    it('別の行を差し込める値は書かない', () => {
      const path = join(dir, '.dev.vars');
      expect(() => upsertVarsFile(path, { ...values, SPOTIFY_REFRESH_TOKEN: 'a\nCORS_ORIGIN=*' })).toThrow();
    });

    it('Git に入らない', () => {
      expect(readFileSync('.gitignore', 'utf8')).toMatch(/^\.dev\.vars\*$/m);
    });
  });

  describe('ブラウザの承認', () => {
    const port = 18_899;
    const app = { clientId: 'id', clientSecret: 'secret', redirectUri: `http://127.0.0.1:${port}/callback` };
    // support.ts が fetch を差し替えているので、一時サーバーには node:http で届ける
    const visit = async (query: string) => {
      const { get } = await import('node:http');
      return new Promise<number | undefined>((done, fail) => {
        get(`${app.redirectUri}?${query}`, { agent: false }, (res) => (res.resume(), done(res.statusCode))).on('error', fail);
      });
    };
    const start = () => {
      let opened: (state: string) => void;
      const state = new Promise<string>((done) => (opened = done));
      const token = runOAuthFlow(app, (url) => opened(new URL(url).searchParams.get('state') ?? ''));
      return { state, token };
    };

    it('state の合わない戻りは断って待ち続け、正しい戻りで refresh_token を返す', async () => {
      respondTo('/api/token', () => jsonOk({ access_token: 'a', refresh_token: 'granted', expires_in: 3600 }));
      const { state, token } = start();
      const expected = await state;
      expect(await visit('state=wrong&code=c')).toBe(400);
      expect(await visit(`state=${expected}&code=c`)).toBe(200);
      expect(await token).toBe('granted');
    });

    it('承認しなかったら、理由を示して終わる', async () => {
      const { state, token } = start();
      const failure = expect(token).rejects.toThrow('access_denied');
      expect(await visit(`state=${await state}&error=access_denied`)).toBe(400);
      await failure;
    });
  });
});
