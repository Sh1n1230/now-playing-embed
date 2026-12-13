/**
 * 対話セットアップ（npm run setup）。Spotify の承認を受けて refresh_token を取り、.dev.vars に保存する。
 *
 * .dev.vars は wrangler dev が読み、デプロイ先への登録（wrangler secret bulk）にも使う。
 */
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { chmodSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { createInterface, type Interface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

import { REQUIRED_ENV, type RequiredEnv } from '../config.js';
import { escapeXml } from '../render/text.js';
import { buildAuthorizeUrl, exchangeCodeForTokens, type OAuthApp } from '../spotify/oauth.js';

const VARS_FILE = '.dev.vars';

/** Spotify はループバックの http だけを許す（localhost は不可）。Dashboard の登録値と一致させること。 */
const REDIRECT_URI = 'http://127.0.0.1:8899/callback';

const CALLBACK_TIMEOUT_MS = 5 * 60 * 1000;

/**
 * Spotify の refresh_token の寿命。使い続けても延びない。
 * https://developer.spotify.com/documentation/web-api/tutorials/refreshing-tokens
 */
const REFRESH_TOKEN_LIFETIME_MONTHS = 6;

export async function setup(): Promise<void> {
  // 入力が端末でない（パイプ・/dev/null）と、質問に答えられないまま途中で終わる
  if (!process.stdin.isTTY) {
    throw new Error('npm run setup は対話が必要です。端末（ターミナル）で実行してください。');
  }

  const path = resolve(VARS_FILE);
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    console.log('\nnow-playing-embed のセットアップ\n');
    const { clientId, clientSecret } = await askSpotifyApp((query, secret) => ask(rl, query, secret), readVarsFile(path));

    console.log('\nブラウザで Spotify の承認画面を開きます...');
    const refreshToken = await runOAuthFlow({ clientId, clientSecret, redirectUri: REDIRECT_URI });

    upsertVarsFile(path, {
      SPOTIFY_CLIENT_ID: clientId,
      SPOTIFY_CLIENT_SECRET: clientSecret,
      SPOTIFY_REFRESH_TOKEN: refreshToken,
    });
    console.log(`✓ ${VARS_FILE} に保存しました（Git には入りません）`);
    console.log(`  refresh_token は${REFRESH_TOKEN_LIFETIME_MONTHS}か月で失効します。${renewalDate(new Date())} までに、もう一度 npm run setup を実行してください。`);
    console.log('\n次の手順:');
    console.log('  npm run dev                             手元で動かす');
    console.log(`  npx wrangler secret bulk ${VARS_FILE}      デプロイ先に登録する（取り直したときも必要）`);
    console.log('  npm run deploy                          デプロイする\n');
  } finally {
    rl.close();
  }
}

/** 取り直しの期限（取得日から6か月後の YYYY-MM-DD）。 */
export function renewalDate(issuedAt: Date): string {
  const renewal = new Date(issuedAt);
  const day = renewal.getUTCDate();
  renewal.setUTCMonth(renewal.getUTCMonth() + REFRESH_TOKEN_LIFETIME_MONTHS);
  // 8/31 の6か月後のように、その日が無い月では翌月にずれる。期限より遅い日を案内しないよう、月末に戻す
  if (renewal.getUTCDate() !== day) renewal.setUTCDate(0);
  return renewal.toISOString().slice(0, 10);
}

// ── 入力 ─────────────────────────────────────────────────────────────

/** 1行を聞く関数。テストでは決まった答えを返すものに差し替える。 */
export type Prompt = (query: string, secret: boolean) => Promise<string>;

type Vars = Partial<Record<RequiredEnv, string>>;

/** Client ID / Secret。保存済みなら、入れ替えるか（Client Secret を再発行した場合など）を聞く。 */
export async function askSpotifyApp(prompt: Prompt, saved: Vars): Promise<{ clientId: string; clientSecret: string }> {
  const { SPOTIFY_CLIENT_ID: savedId, SPOTIFY_CLIENT_SECRET: savedSecret } = saved;
  if (savedId && savedSecret) {
    console.log(`✓ Client ID / Client Secret は ${VARS_FILE} に保存済みです`);
    const answer = (await prompt('  入れ替えますか？ (y/N): ', false)).trim().toLowerCase();
    if (answer !== 'y' && answer !== 'yes') return { clientId: savedId, clientSecret: savedSecret };
  } else {
    console.log('https://developer.spotify.com/dashboard でアプリを作り、');
    console.log(`Redirect URIs に ${REDIRECT_URI} を登録してください。\n`);
  }
  return {
    clientId: await askToken(prompt, '  Client ID: ', false),
    clientSecret: await askToken(prompt, '  Client Secret: ', true),
  };
}

async function askToken(prompt: Prompt, query: string, secret: boolean): Promise<string> {
  for (;;) {
    const answer = (await prompt(query, secret)).trim();
    if (isToken(answer)) return answer;
    console.log('  空の値や、空白・記号を含む値は使えません。もう一度入力してください。');
  }
}

/**
 * Spotify の ID・Secret・refresh_token に使われる文字だけか。値は .dev.vars に `KEY=value` の1行として書くので、
 * 改行（別の行を差し込める）や、引用符・#（読み取りで意味が変わる）を通さない。
 */
function isToken(value: string): boolean {
  return /^[\w.~+/=-]+$/.test(value);
}

export function ask(rl: Interface, query: string, secret: boolean): Promise<string> {
  if (!secret) return questionOrFail(rl, query);

  // 入力エコーを伏せる。readline の内部 API なので、使えない環境ではそのまま表示される（機能は失われない）
  const target = rl as unknown as { _writeToOutput?: (text: string) => void };
  const original = target._writeToOutput?.bind(rl);
  if (original) {
    // Backspace などのあとは「プロンプト＋入力済みの文字」がまとめて来るので、プロンプト以外を必ず伏せる
    target._writeToOutput = (text) => {
      const shown = text.startsWith(query) ? query : '';
      original(shown + text.slice(shown.length).replace(/[^\r\n]/g, '*'));
    };
  }
  return questionOrFail(rl, query).finally(() => {
    if (original) target._writeToOutput = original;
    process.stdout.write('\n');
  });
}

/** 入力待ちの途中で入力が閉じられたら（Ctrl+D など）、黙って終わらずに例外にする。 */
function questionOrFail(rl: Interface, query: string): Promise<string> {
  return new Promise((done, fail) => {
    const onClose = () => fail(new Error('入力が閉じられたため、セットアップを中止しました。'));
    rl.once('close', onClose);
    rl.question(query, (answer) => {
      rl.off('close', onClose);
      done(answer);
    });
  });
}

// ── OAuth ────────────────────────────────────────────────────────────

/** 結果のページの応答。認可コードを含む URL の応答をキャッシュさせず、スクリプトも読ませない。 */
const RESULT_PAGE_HEADERS = {
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'no-store',
  'Content-Security-Policy': "default-src 'none'",
};

/**
 * 手元に一時サーバーを立て、ブラウザの承認が戻ってくるのを待つ。
 * @param open 認可の URL を開く処理（テストで差し替える）
 */
export async function runOAuthFlow(app: OAuthApp, open: (url: string) => void = openBrowser): Promise<string> {
  const callback = new URL(app.redirectUri);
  const state = randomBytes(16).toString('hex');

  return new Promise<string>((done, fail) => {
    const server = createServer((req, res) => {
      const url = new URL(req.url ?? '/', callback);
      if (url.pathname !== callback.pathname) {
        res.writeHead(404).end();
        return;
      }

      const respond = (status: number, message: string): void => {
        res.writeHead(status, RESULT_PAGE_HEADERS);
        res.end(resultPage(message));
      };
      const finish = (status: number, message: string, error?: Error): void => {
        respond(status, message);
        server.close();
        clearTimeout(timer);
        if (error) fail(error);
      };

      // state の合わないリクエスト（古いタブなど）は断るだけにし、正しいコールバックを待ち続ける
      if (url.searchParams.get('state') !== state) {
        respond(400, 'state が一致しません。ターミナルに表示された URL から開き直してください。');
        return;
      }
      const code = url.searchParams.get('code');
      if (!code) {
        const message = `承認されませんでした（${url.searchParams.get('error') ?? 'code がありません'}）`;
        finish(400, message, new Error(message));
        return;
      }

      exchangeCodeForTokens(app, code).then(
        (tokens) => {
          finish(200, '承認が完了しました。ターミナルに戻ってください。');
          done(tokens.refresh_token);
        },
        (err: unknown) => {
          const failure = err instanceof Error ? err : new Error(String(err));
          finish(500, failure.message, failure);
        }
      );
    });

    const timer = setTimeout(() => {
      server.close();
      fail(new Error('承認がタイムアウトしました（5分）。もう一度実行してください。'));
    }, CALLBACK_TIMEOUT_MS);

    server.on('error', (err: NodeJS.ErrnoException) => {
      clearTimeout(timer);
      const inUse = err.code === 'EADDRINUSE';
      fail(inUse ? new Error(`ポート ${callback.port} が使用中です。使っているプログラムを止めて、もう一度実行してください。`) : err);
    });

    server.listen(Number(callback.port), callback.hostname, () => {
      const authorizeUrl = buildAuthorizeUrl(app, state);
      open(authorizeUrl);
      console.log('  開かない場合は、次の URL を開いてください:');
      console.log(`  ${authorizeUrl}\n`);
    });
  });
}

/**
 * 既定のブラウザで URL を開くコマンド。Windows で cmd.exe の start を使うと、URL の & がコマンドの区切りとして
 * 解釈されて認可 URL が途中で切れるので、rundll32 に1つの引数として渡す。
 */
export function browserCommand(url: string, platform: NodeJS.Platform): { command: string; args: string[] } {
  if (platform === 'darwin') return { command: 'open', args: [url] };
  if (platform === 'win32') return { command: 'rundll32.exe', args: ['url.dll,FileProtocolHandler', url] };
  return { command: 'xdg-open', args: [url] };
}

function openBrowser(url: string): void {
  const { command, args } = browserCommand(url, process.platform);
  const child = spawn(command, args, { stdio: 'ignore', detached: true });
  child.on('error', () => {
    // 開けなければ、表示した URL を手動で開いてもらう
  });
  child.unref();
}

function resultPage(message: string): string {
  return `<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><title>now-playing-embed</title></head>
<body><p>${escapeXml(message)}</p></body></html>`;
}

// ── 保存 ─────────────────────────────────────────────────────────────

function readVarsFile(path: string): Vars {
  return existsSync(path) ? parseEnv(readFileSync(path, 'utf8')) : {};
}

/** .dev.vars の該当行だけを差し替える。他の行やコメントは触らない。 */
export function upsertVarsFile(path: string, values: Record<RequiredEnv, string>): void {
  const lines = existsSync(path) ? readFileSync(path, 'utf8').trimEnd().split('\n') : [];
  for (const name of REQUIRED_ENV) {
    // Spotify から受け取った refresh_token も、書く直前に確かめる
    if (!isToken(values[name])) throw new Error(`${name} に使えない文字が含まれているため、書き込みません。`);
    const entry = `${name}=${values[name]}`;
    const index = lines.findIndex((line) => /^\s*(?:export\s+)?([^\s=]+)\s*=/.exec(line)?.[1] === name);
    if (index >= 0) lines[index] = entry;
    else lines.push(entry);
  }
  writeFileSync(path, `${lines.join('\n')}\n`, { mode: 0o600 });
  // 既存のファイルには writeFileSync の mode が効かない
  chmodSync(path, 0o600);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  setup().catch((err: unknown) => {
    console.error(`\n${err instanceof Error ? err.message : String(err)}`);
    process.exitCode = 1;
  });
}
