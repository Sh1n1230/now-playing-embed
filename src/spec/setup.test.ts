/** Configuration (what the Worker reports at startup, and npm run setup). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createInterface } from 'node:readline';
import { PassThrough } from 'node:stream';
import { join } from 'node:path';
import type { ExecutionContext } from '@cloudflare/workers-types';

import { ask, askSpotifyApp, browserCommand, renewalDate, runOAuthFlow, upsertVarsFile } from '../cli/setup.js';
import { analyzeCardWidth } from '../cardWidth.js';
import { analyzeTimeZone } from '../timeZone.js';
import { givenNothingPlaying, jsonOk, logged, respondTo } from './support.js';

describe('typing the Client Secret', () => {
  // After Backspace or an arrow key, readline rewrites the prompt and the typed text together
  it.each([
    ['plain typing', [...'sEcReT'], 'sEcReT'],
    ['correcting with Backspace', [...'sEcReTx', '\x7f'], 'sEcReT'],
    ['moving back to insert', [...'sEcRe', '\x1b[D', '\x1b[D', 'X'], 'sEcXRe'],
  ])('does not show it on the screen: %s', async (_name, keys, expected) => {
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

describe('Worker entry point', () => {
  const loadWorker = async () => {
    vi.resetModules();
    return (await import('../worker.js')).default;
  };
  const request = async (env: object = {}) =>
    (await loadWorker()).fetch(new Request('https://card.example/embed'), env, {} as ExecutionContext);

  it('logs missing settings and answers requests with 503', async () => {
    vi.stubEnv('SPOTIFY_REFRESH_TOKEN', '');
    expect((await request()).status).toBe(503);
    expect(logged('error')).toContain('SPOTIFY_REFRESH_TOKEN');
    expect(logged('error')).toContain('npm run setup');
  });

  it('logs missing settings once, not on every view (/badge.svg is not rate limited)', async () => {
    vi.stubEnv('SPOTIFY_REFRESH_TOKEN', '');
    const worker = await loadWorker();
    for (const path of ['/badge.svg', '/badge.svg', '/open', '/embed']) {
      await worker.fetch(new Request(`https://card.example${path}`), {}, {} as ExecutionContext);
    }
    expect(vi.mocked(console.error).mock.calls).toHaveLength(1);
  });

  it('runs without limits if the rate limiting binding is missing, and says so', async () => {
    givenNothingPlaying();
    expect((await request()).status).toBe(200);
    expect(logged('warn')).toContain('RATE_LIMITER');
  });

  it('uses the binding if there is one', async () => {
    const res = await request({ RATE_LIMITER: { limit: () => Promise.resolve({ success: false }) } });
    expect(res.status).toBe(429);
  });

  it('reports an unreadable TIME_ZONE and uses UTC instead', async () => {
    vi.stubEnv('TIME_ZONE', 'Tokyo');
    givenNothingPlaying();
    expect((await request()).status).toBe(200);
    expect(logged('warn')).toContain('Tokyo is not a time zone');
    expect(analyzeTimeZone('Tokyo').timeZone).toBe('UTC');
    expect(analyzeTimeZone(' Asia/Tokyo ')).toEqual({ timeZone: 'Asia/Tokyo', problem: null });
    expect(analyzeTimeZone('')).toEqual({ timeZone: 'UTC', problem: null });
  });

  it('reports a CARD_WIDTH that cannot be used and uses 460 instead', async () => {
    vi.stubEnv('CARD_WIDTH', '100%');
    givenNothingPlaying();
    expect((await request()).status).toBe(200);
    expect(logged('warn')).toContain('100% is not a whole number from 280 to 800');
    for (const value of ['279', '801', '300.5', '-300', '3e2']) {
      expect(analyzeCardWidth(value), value).toMatchObject({ cardWidth: 460, problem: expect.any(String) as string });
    }
    for (const value of ['280', ' 400 ', '800']) {
      expect(analyzeCardWidth(value), value).toEqual({ cardWidth: Number(value), problem: null });
    }
    expect(analyzeCardWidth('')).toEqual({ cardWidth: 460, problem: null });
  });
});

describe('npm run setup', () => {
  const answers = (...values: string[]) => {
    const queries: string[] = [];
    return { queries, prompt: (query: string) => (queries.push(query), Promise.resolve(values.shift() ?? '')) };
  };

  it('asks for the Client ID and Secret, and asks again for unusable values', async () => {
    const { prompt, queries } = answers('', 'my-id', 'bad\nSECRET=x', ' my-secret ');
    expect(await askSpotifyApp(prompt, {})).toEqual({ clientId: 'my-id', clientSecret: 'my-secret' });
    expect(queries).toHaveLength(4);
  });

  it('uses the saved values by default, and replaces them on y', async () => {
    const saved = { SPOTIFY_CLIENT_ID: 'id', SPOTIFY_CLIENT_SECRET: 'secret' };
    expect(await askSpotifyApp(answers('').prompt, saved)).toEqual({ clientId: 'id', clientSecret: 'secret' });
    expect(await askSpotifyApp(answers('y', 'id2', 'secret2').prompt, saved)).toEqual({
      clientId: 'id2',
      clientSecret: 'secret2',
    });
  });

  it('announces a deadline 6 months later, or the end of the month if that day does not exist', () => {
    expect(renewalDate(new Date('2026-12-14T00:00:00Z'))).toBe('2027-06-14');
    expect(renewalDate(new Date('2026-08-31T00:00:00Z'))).toBe('2027-02-28');
  });

  it('passes a URL with & as a single argument on Windows', () => {
    const url = 'https://accounts.spotify.com/authorize?a=1&b=2';
    expect(browserCommand(url, 'win32')).toEqual({
      command: 'rundll32.exe',
      args: ['url.dll,FileProtocolHandler', url],
    });
    expect(browserCommand(url, 'darwin')).toEqual({ command: 'open', args: [url] });
  });

  describe('.dev.vars', () => {
    let dir: string;
    beforeEach(() => void (dir = mkdtempSync(join(tmpdir(), 'now-playing-embed-'))));
    afterEach(() => rmSync(dir, { recursive: true }));
    const values = { SPOTIFY_CLIENT_ID: 'id', SPOTIFY_CLIENT_SECRET: 'secret', SPOTIFY_REFRESH_TOKEN: 'AQ-token_1' };

    it('writes only the three Spotify values, to a file that only the user can read', () => {
      const path = join(dir, '.dev.vars');
      upsertVarsFile(path, values);
      expect(readFileSync(path, 'utf8')).toBe(
        'SPOTIFY_CLIENT_ID=id\nSPOTIFY_CLIENT_SECRET=secret\nSPOTIFY_REFRESH_TOKEN=AQ-token_1\n',
      );
      expect(statSync(path).mode & 0o777).toBe(0o600);
    });

    it('replaces existing lines and keeps the others', () => {
      const path = join(dir, '.dev.vars');
      writeFileSync(path, '# memo\nexport SPOTIFY_CLIENT_ID = old\nOTHER=1\n');
      upsertVarsFile(path, values);
      expect(readFileSync(path, 'utf8').split('\n').slice(0, 3)).toEqual(['# memo', 'SPOTIFY_CLIENT_ID=id', 'OTHER=1']);
    });

    it('refuses values that could inject another line', () => {
      const path = join(dir, '.dev.vars');
      expect(() => upsertVarsFile(path, { ...values, SPOTIFY_REFRESH_TOKEN: 'a\nCORS_ORIGIN=*' })).toThrow();
    });

    it('stays out of Git', () => {
      expect(readFileSync('.gitignore', 'utf8')).toMatch(/^\.dev\.vars\*$/m);
    });
  });

  describe('browser authorization', () => {
    const port = 18_899;
    const app = { clientId: 'id', clientSecret: 'secret', redirectUri: `http://127.0.0.1:${port}/callback` };
    // support.ts replaces fetch, so reach the temporary server through node:http
    const visit = async (query: string) => {
      const { get } = await import('node:http');
      return new Promise<number | undefined>((done, fail) => {
        get(`${app.redirectUri}?${query}`, { agent: false }, (res) => (res.resume(), done(res.statusCode))).on(
          'error',
          fail,
        );
      });
    };
    const start = () => {
      let opened: (state: string) => void;
      const state = new Promise<string>((done) => (opened = done));
      const token = runOAuthFlow(app, (url) => opened(new URL(url).searchParams.get('state') ?? ''));
      return { state, token };
    };

    it('refuses a callback with the wrong state, keeps waiting, and returns the refresh_token from the right one', async () => {
      respondTo('/api/token', () => jsonOk({ access_token: 'a', refresh_token: 'granted', expires_in: 3600 }));
      const { state, token } = start();
      const expected = await state;
      expect(await visit('state=wrong&code=c')).toBe(400);
      expect(await visit(`state=${expected}&code=c`)).toBe(200);
      expect(await token).toBe('granted');
    });

    it('ends with the reason when authorization is not granted', async () => {
      const { state, token } = start();
      const failure = expect(token).rejects.toThrow('access_denied');
      expect(await visit(`state=${await state}&error=access_denied`)).toBe(400);
      await failure;
    });
  });
});
