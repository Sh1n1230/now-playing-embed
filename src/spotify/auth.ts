import { config } from '../config.js';
import { SpotifyApiError, SpotifyRateLimitError, parseRetryAfter } from './errors.js';
import { fetchWithTimeout, readBodyText, SPOTIFY_TIMEOUT_MS } from './timeout.js';
import { discardBody } from '../util/body.js';

const TOKEN_URL = 'https://accounts.spotify.com/api/token';
/** エラーメッセージとログに出す、トークンエンドポイントの短い名前 */
const TOKEN_PATH = '/api/token';

/** expires_in が無い・不正なときに使うアクセストークンの寿命（秒）。Spotify の既定は 3600。 */
const DEFAULT_EXPIRES_IN_SECONDS = 3600;
/** 期限の少し前に取り直す余裕（秒）。寿命が短いときは寿命の半分まで。 */
const EXPIRY_MARGIN_SECONDS = 60;

interface TokenState {
  accessToken: string;
  expiresAt: number;
}

let tokenState: TokenState | null = null;

/**
 * 更新の応答で Spotify が新しい refresh_token を返したときの値。isolate の中では
 * 以降これを使う（古い方が失効していても止まらないように）。
 */
let rotatedRefreshToken: string | null = null;

/**
 * 設定を直さない限り回復しない認証の失敗（invalid_grant・invalid_client）と、そのときの認証情報。
 * 同じ認証情報のままなら、トークンエンドポイントを呼ばずに同じ失敗を返す（Spotify は invalid_grant の後に
 * 更新を再試行しないよう求めている）。認証情報が変わればまた試す。
 * https://developer.spotify.com/documentation/web-api/tutorials/refreshing-tokens
 */
let rememberedFailure: { credentials: string; reason: SpotifyAuthFailure } | null = null;

/** テスト用。アクセストークンと、覚えている認証の失敗を捨てる。 */
export function resetAccessToken(): void {
  tokenRateLimitedUntil = 0;
  tokenState = null;
  rotatedRefreshToken = null;
  rememberedFailure = null;
}

/** 認証情報の組を比べるためのキー。値そのものはどこにも出さない。 */
function credentialsKey(refreshToken: string): string {
  return [config.spotify.clientId, config.spotify.clientSecret, refreshToken].join('\n');
}

/**
 * 認証の失敗。設定（refresh_token や Client ID / Secret）を直さない限り回復しない。
 *
 * - `invalid_grant`: refresh_token が失効・取り消し済み（連携解除、Secret の再発行など）
 * - `invalid_client`: Client ID / Client Secret が違う
 * - `unauthorized`: トークンを取り直しても Spotify API が 401 を返す
 *
 * client.ts が import する側なので、循環しないようここで定義して client.ts から再 export する。
 */
export type SpotifyAuthFailure = 'invalid_grant' | 'invalid_client' | 'unauthorized';

export class SpotifyAuthError extends Error {
  reason: SpotifyAuthFailure;
  /** 覚えていた失敗をそのまま返した（Spotify は呼んでいない）。案内のログを繰り返さないために使う */
  repeated: boolean;
  constructor(reason: SpotifyAuthFailure = 'unauthorized', repeated = false) {
    super(describeAuthFailure(reason));
    this.name = 'SpotifyAuthError';
    this.reason = reason;
    this.repeated = repeated;
  }
}

function describeAuthFailure(reason: SpotifyAuthFailure): string {
  switch (reason) {
    case 'invalid_grant':
      return 'Spotify の refresh_token が無効です（invalid_grant）。`npm run setup` で取り直してください。';
    case 'invalid_client':
      return 'Spotify の Client ID / Client Secret が正しくありません（invalid_client）。設定を確認してください。';
    default:
      return 'Spotify の認証に失敗しました（unauthorized）。トークンを取り直しても 401 のため、スコープの不足や連携の解除が考えられます。`npm run setup` で取り直してください。';
  }
}

/**
 * トークンエンドポイントの失敗のうち、設定の問題によるものを見分ける。
 * 応答は RFC 6749 5.2 の形（`{"error":"invalid_grant", ...}`）。
 */
function authFailureOf(status: number, body: string): SpotifyAuthFailure | null {
  if (status !== 400 && status !== 401) return null;
  let error: unknown;
  try {
    error = (JSON.parse(body) as { error?: unknown }).error;
  } catch {
    return null;
  }
  return error === 'invalid_grant' || error === 'invalid_client' ? error : null;
}

/** トークン更新で 429 を受けたら、この時刻までは送らない。 */
let tokenRateLimitedUntil = 0;

async function fetchAccessToken(): Promise<TokenState> {
  const waitMs = tokenRateLimitedUntil - Date.now();
  if (waitMs > 0) throw new SpotifyRateLimitError(Math.ceil(waitMs / 1000));

  const refreshToken = rotatedRefreshToken ?? config.spotify.refreshToken;
  const credentials = Buffer.from(
    `${config.spotify.clientId}:${config.spotify.clientSecret}`
  ).toString('base64');

  const res = await fetchWithTimeout(
    TOKEN_URL,
    {
      method: 'POST',
      headers: {
        Authorization: `Basic ${credentials}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
      }),
    },
    SPOTIFY_TIMEOUT_MS,
    TOKEN_URL
  );

  if (!res.ok) {
    // 429 は Spotify API と同じく Retry-After を伝える
    if (res.status === 429) {
      await discardBody(res);
      const retryAfter = parseRetryAfter(res.headers.get('Retry-After'));
      tokenRateLimitedUntil = Date.now() + retryAfter * 1000;
      throw new SpotifyRateLimitError(retryAfter);
    }
    const body = await readBodyText(res, TOKEN_PATH, SPOTIFY_TIMEOUT_MS);
    const failure = authFailureOf(res.status, body);
    if (failure) {
      rememberedFailure = { credentials: credentialsKey(refreshToken), reason: failure };
      // 入れ替わった refresh_token で失敗したなら捨てる。設定されている方が直されていれば、次はそちらで試せる
      rotatedRefreshToken = null;
      throw new SpotifyAuthError(failure);
    }
    // 5xx などは設定の問題ではないので、認証エラーにはしない。SpotifyApiError にして 502 と、
    // 本文を切り詰めたログを Spotify API の失敗と共有する
    throw new SpotifyApiError(res.status, TOKEN_PATH, body);
  }

  const text = await readBodyText(res, TOKEN_PATH, SPOTIFY_TIMEOUT_MS);
  let data: { access_token?: unknown; expires_in?: unknown; refresh_token?: unknown };
  try {
    data = JSON.parse(text) as typeof data;
  } catch {
    throw new SpotifyApiError(res.status, TOKEN_PATH, `JSON ではない応答: ${text}`);
  }
  if (typeof data.access_token !== 'string' || data.access_token === '') {
    throw new SpotifyApiError(res.status, TOKEN_PATH, '応答に access_token がありません');
  }
  /** refresh_token は返らないこともある。返らなければ今のものを使い続ける。 */
  if (typeof data.refresh_token === 'string' && data.refresh_token && data.refresh_token !== refreshToken) {
    adoptRotatedRefreshToken(data.refresh_token);
  }
  // expires_in が無い・不正だと期限が NaN になり、以降のすべての呼び出しで取り直してしまう
  const expiresIn =
    typeof data.expires_in === 'number' && Number.isFinite(data.expires_in) && data.expires_in > 0
      ? data.expires_in
      : DEFAULT_EXPIRES_IN_SECONDS;
  const margin = Math.min(EXPIRY_MARGIN_SECONDS, expiresIn / 2);
  return {
    accessToken: data.access_token,
    expiresAt: Date.now() + (expiresIn - margin) * 1000,
  };
}

/**
 * Spotify が refresh_token を入れ替えてきた。古い方がいずれ失効すると、ある日突然
 * invalid_grant で止まるので、この isolate では新しい方を使い、登録値の更新が必要だと知らせる
 * （Secrets は Worker から書き換えられない）。値はログに出さない。
 * https://developer.spotify.com/documentation/web-api/tutorials/refreshing-tokens
 */
function adoptRotatedRefreshToken(token: string): void {
  rotatedRefreshToken = token;
  console.warn(
    '[spotify] Spotify が新しい refresh_token を発行しました。この isolate では新しい方を使いますが、' +
      '登録している SPOTIFY_REFRESH_TOKEN は古いままです。' +
      '`npm run setup` で取り直して登録し直してください。'
  );
}

/**
 * @param forceRefresh 401 を受けた後の取り直し
 * @param staleToken 401 を受けたトークン。別のリクエストがすでに取り直していれば、もう一度更新を送らない
 */
export async function getAccessToken(forceRefresh = false, staleToken?: string): Promise<string> {
  const replaced = staleToken !== undefined && tokenState?.accessToken !== staleToken;
  if ((!forceRefresh || replaced) && tokenState && Date.now() < tokenState.expiresAt) {
    return tokenState.accessToken;
  }
  if (rememberedFailure) {
    if (rememberedFailure.credentials === credentialsKey(rotatedRefreshToken ?? config.spotify.refreshToken)) {
      throw new SpotifyAuthError(rememberedFailure.reason, true);
    }
    rememberedFailure = null;
  }
  // 進行中の更新は共有しない（理由は src/cache/index.ts）。共有するのは取得できた値（tokenState）だけ
  tokenState = await fetchAccessToken();
  return tokenState.accessToken;
}
