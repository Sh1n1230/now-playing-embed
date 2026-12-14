/** The part of the Authorization Code flow that setup (src/cli/setup.ts) uses. */
import { fetchWithTimeout, SPOTIFY_TIMEOUT_MS } from './timeout.js';

export const SCOPES = [
  'user-read-currently-playing',
  'user-read-recently-played',
] as const;

export interface OAuthApp {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

/**
 * The authorization URL. show_dialog=true makes Spotify show its authorization page every time, even for an approved app.
 * Without it, running setup again returns at once with the account that is logged in to the browser, and there is no way to switch accounts
 * (the authorization page shows the current account and a link to switch). Only setup uses this URL, to get
 * a new token, so always include it.
 * https://developer.spotify.com/documentation/web-api/tutorials/code-flow
 */
export function buildAuthorizeUrl(app: OAuthApp, state: string): string {
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: app.clientId,
    scope: SCOPES.join(' '),
    redirect_uri: app.redirectUri,
    state,
    show_dialog: 'true',
  });
  return `https://accounts.spotify.com/authorize?${params}`;
}

const TOKEN_URL = 'https://accounts.spotify.com/api/token';

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
}

/**
 * Advice on what to fix for each `error` of the token endpoint (the fixed vocabulary of RFC 6749 §5.2).
 * The body can be any string, so it is used neither in messages nor in logs. Only an `error` found in this list is used
 * (never `error_description` or values outside the list).
 */
const TOKEN_ERROR_HELP: Record<string, string> = {
  invalid_client:
    'The Client ID or Client Secret is wrong. Check the values (run `npm run setup` again to replace them).',
  invalid_grant:
    'The authorization code has expired or was already used, or the Redirect URI does not match the one registered in the Spotify Dashboard. ' +
    'Check the Redirect URI and authorize again.',
  invalid_request: 'The request parameters were not accepted (this may be a bug in this app).',
  unauthorized_client: 'This Spotify app is not allowed to use the Authorization Code flow. Check the app settings in the Dashboard.',
  unsupported_grant_type: 'The grant_type was not accepted (this may be a bug in this app).',
};

/** Reads `error` from a failed response. Null for values outside the list or a body that is not JSON. */
async function tokenErrorCode(res: Response): Promise<string | null> {
  try {
    const error = ((await res.json()) as { error?: unknown }).error;
    return typeof error === 'string' && Object.hasOwn(TOKEN_ERROR_HELP, error) ? error : null;
  } catch {
    return null;
  }
}

/** Exchanges an authorization code for a refresh_token. Throws with the reason on failure. */
export async function exchangeCodeForTokens(
  app: OAuthApp,
  code: string
): Promise<TokenResponse> {
  const credentials = Buffer.from(`${app.clientId}:${app.clientSecret}`).toString('base64');

  // Without a timeout here, setup would wait for its 5-minute timer and misreport the cause as an authorization timeout
  const res = await fetchWithTimeout(
    TOKEN_URL,
    {
      method: 'POST',
      headers: {
        Authorization: `Basic ${credentials}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: app.redirectUri,
      }),
    },
    SPOTIFY_TIMEOUT_MS,
    TOKEN_URL
  );

  if (!res.ok) {
    const error = await tokenErrorCode(res);
    const detail =
      (error && TOKEN_ERROR_HELP[error]) ??
      (res.status === 400 ? 'Check the Client ID, the Client Secret, and the registered Redirect URI.' : '');
    throw new Error(`Token exchange failed (${res.status}${error ? ` ${error}` : ''}). ${detail}`);
  }

  let data: Partial<TokenResponse>;
  try {
    data = (await res.json()) as Partial<TokenResponse>;
  } catch {
    throw new Error('Could not read the token exchange response (not JSON). Wait a while and try again.');
  }
  // Without a refresh_token, saving would be useless, because tokens could not be refreshed later
  if (typeof data.refresh_token !== 'string' || data.refresh_token === '') {
    throw new Error(
      'The token exchange response has no refresh_token. Check the settings of your Spotify app (Redirect URI) and try again.'
    );
  }
  return data as TokenResponse;
}
