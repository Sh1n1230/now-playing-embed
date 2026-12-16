/**
 * Interactive setup (npm run setup). Gets a refresh_token through Spotify's authorization and saves it to .dev.vars.
 *
 * npm run dev reads .dev.vars, and npm run deploy registers its values with the deployment.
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

/** Spotify only allows plain http for loopback addresses (and not localhost). Must match the value registered in the Dashboard. */
const REDIRECT_URI = 'http://127.0.0.1:8899/callback';

const CALLBACK_TIMEOUT_MS = 5 * 60 * 1000;

/**
 * Lifetime of a Spotify refresh_token. Using it does not extend it.
 * https://developer.spotify.com/documentation/web-api/tutorials/refreshing-tokens
 */
const REFRESH_TOKEN_LIFETIME_MONTHS = 6;

export async function setup(): Promise<void> {
  // Without a terminal (a pipe or /dev/null), setup would end halfway with its questions unanswered
  if (!process.stdin.isTTY) {
    throw new Error('npm run setup is interactive. Run it in a terminal.');
  }

  const path = resolve(VARS_FILE);
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    console.log('\nnow-playing-embed setup\n');
    const { clientId, clientSecret } = await askSpotifyApp(
      (query, secret) => ask(rl, query, secret),
      readVarsFile(path),
    );

    console.log('\nOpening the Spotify authorization page in your browser...');
    const refreshToken = await runOAuthFlow({ clientId, clientSecret, redirectUri: REDIRECT_URI });

    upsertVarsFile(path, {
      SPOTIFY_CLIENT_ID: clientId,
      SPOTIFY_CLIENT_SECRET: clientSecret,
      SPOTIFY_REFRESH_TOKEN: refreshToken,
    });
    console.log(`✓ Saved to ${VARS_FILE} (Git ignores this file)`);
    console.log(
      `  The refresh_token expires in ${REFRESH_TOKEN_LIFETIME_MONTHS} months. Run npm run setup again by ${renewalDate(new Date())}.`,
    );
    console.log('\nNext steps:');
    console.log('  npm run dev       Run it locally');
    console.log('  npm run deploy    Register the credentials and deploy (also needed after renewing them)\n');
  } finally {
    rl.close();
  }
}

/** Renewal deadline (YYYY-MM-DD, 6 months after issuance). */
export function renewalDate(issuedAt: Date): string {
  const renewal = new Date(issuedAt);
  const day = renewal.getUTCDate();
  renewal.setUTCMonth(renewal.getUTCMonth() + REFRESH_TOKEN_LIFETIME_MONTHS);
  // If that day does not exist in the target month (6 months after 8/31), the date rolls over. Go back to the end of the month, so that we never announce a date past the deadline
  if (renewal.getUTCDate() !== day) renewal.setUTCDate(0);
  return renewal.toISOString().slice(0, 10);
}

// ── Input ────────────────────────────────────────────────────────────

/** Asks for one line. Tests replace it with a function that returns fixed answers. */
export type Prompt = (query: string, secret: boolean) => Promise<string>;

type Vars = Partial<Record<RequiredEnv, string>>;

/** Client ID and Secret. If they are already saved, asks whether to replace them (for example after rotating the Client Secret). */
export async function askSpotifyApp(prompt: Prompt, saved: Vars): Promise<{ clientId: string; clientSecret: string }> {
  const { SPOTIFY_CLIENT_ID: savedId, SPOTIFY_CLIENT_SECRET: savedSecret } = saved;
  if (savedId && savedSecret) {
    console.log(`✓ The Client ID and Client Secret are already saved in ${VARS_FILE}`);
    const answer = (await prompt('  Replace them? (y/N): ', false)).trim().toLowerCase();
    if (answer !== 'y' && answer !== 'yes') return { clientId: savedId, clientSecret: savedSecret };
  } else {
    console.log('Create an app at https://developer.spotify.com/dashboard');
    console.log(`and add ${REDIRECT_URI} to its Redirect URIs.\n`);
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
    console.log('  The value cannot be empty or contain spaces or symbols. Try again.');
  }
}

/**
 * Whether the value only has characters that Spotify uses in IDs, secrets, and refresh_tokens. The value becomes one `KEY=value`
 * line in .dev.vars, so reject newlines (which could inject another line) and quotes and # (which change how it is read).
 */
function isToken(value: string): boolean {
  return /^[\w.~+/=-]+$/.test(value);
}

export function ask(rl: Interface, query: string, secret: boolean): Promise<string> {
  if (!secret) return questionOrFail(rl, query);

  // Hide the typed characters. This uses an internal API of readline; where it is missing, the input stays visible (setup still works)
  const target = rl as unknown as { _writeToOutput?: (text: string) => void };
  const original = target._writeToOutput?.bind(rl);
  if (original) {
    // After Backspace and similar keys, the prompt and the typed text arrive together, so mask everything but the prompt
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

/** If the input closes while waiting (Ctrl+D, for example), throw instead of ending silently. */
function questionOrFail(rl: Interface, query: string): Promise<string> {
  return new Promise((done, fail) => {
    const onClose = () => fail(new Error('Setup was canceled because the input was closed.'));
    rl.once('close', onClose);
    rl.question(query, (answer) => {
      rl.off('close', onClose);
      done(answer);
    });
  });
}

// ── OAuth ────────────────────────────────────────────────────────────

/** Headers of the result page. The URL contains the authorization code, so do not cache the response or allow scripts. */
const RESULT_PAGE_HEADERS = {
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'no-store',
  'Content-Security-Policy': "default-src 'none'",
};

/**
 * Starts a temporary local server and waits for the browser to come back from the authorization.
 * @param open Opens the authorization URL (tests replace it)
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

      // Only refuse requests whose state does not match (such as an old tab), and keep waiting for the right callback
      if (url.searchParams.get('state') !== state) {
        respond(400, 'The state does not match. Open the URL shown in the terminal again.');
        return;
      }
      const code = url.searchParams.get('code');
      if (!code) {
        const message = `Authorization was not granted (${url.searchParams.get('error') ?? 'no code'})`;
        finish(400, message, new Error(message));
        return;
      }

      exchangeCodeForTokens(app, code).then(
        (tokens) => {
          finish(200, 'Authorization complete. Return to the terminal.');
          done(tokens.refresh_token);
        },
        (err: unknown) => {
          const failure = err instanceof Error ? err : new Error(String(err));
          finish(500, failure.message, failure);
        },
      );
    });

    const timer = setTimeout(() => {
      server.close();
      fail(new Error('Authorization timed out after 5 minutes. Run setup again.'));
    }, CALLBACK_TIMEOUT_MS);

    server.on('error', (err: NodeJS.ErrnoException) => {
      clearTimeout(timer);
      const inUse = err.code === 'EADDRINUSE';
      fail(
        inUse ? new Error(`Port ${callback.port} is in use. Stop the program that uses it and run setup again.`) : err,
      );
    });

    server.listen(Number(callback.port), callback.hostname, () => {
      const authorizeUrl = buildAuthorizeUrl(app, state);
      open(authorizeUrl);
      console.log('  If it does not open, open this URL:');
      console.log(`  ${authorizeUrl}\n`);
    });
  });
}

/**
 * Command that opens a URL in the default browser. On Windows, cmd.exe's start would treat the & in the URL as a command
 * separator and cut the authorization URL short, so pass it to rundll32 as a single argument.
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
    // If it cannot be opened, the user opens the printed URL by hand
  });
  child.unref();
}

function resultPage(message: string): string {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>now-playing-embed</title></head>
<body><p>${escapeXml(message)}</p></body></html>`;
}

// ── Saving ───────────────────────────────────────────────────────────

function readVarsFile(path: string): Vars {
  return existsSync(path) ? parseEnv(readFileSync(path, 'utf8')) : {};
}

/** Replaces only the relevant lines of .dev.vars. Other lines and comments stay as they are. */
export function upsertVarsFile(path: string, values: Record<RequiredEnv, string>): void {
  const lines = existsSync(path) ? readFileSync(path, 'utf8').trimEnd().split('\n') : [];
  for (const name of REQUIRED_ENV) {
    // Check the refresh_token received from Spotify right before writing, too
    if (!isToken(values[name]))
      throw new Error(`${name} contains characters that are not allowed, so nothing was written.`);
    const entry = `${name}=${values[name]}`;
    const index = lines.findIndex((line) => /^\s*(?:export\s+)?([^\s=]+)\s*=/.exec(line)?.[1] === name);
    if (index >= 0) lines[index] = entry;
    else lines.push(entry);
  }
  writeFileSync(path, `${lines.join('\n')}\n`, { mode: 0o600 });
  // The mode of writeFileSync does not apply to an existing file
  chmodSync(path, 0o600);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  setup().catch((err: unknown) => {
    console.error(`\n${err instanceof Error ? err.message : String(err)}`);
    process.exitCode = 1;
  });
}
