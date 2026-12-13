/**
 * 設定の読み取り。値はすべて環境変数から読む（Workers では nodejs_compat が Secrets と vars を process.env に入れる）。
 *
 * import した時点では読まず、使うときに読む。Workers の環境変数はリクエスト時に解決され、
 * setup（src/cli/setup.ts）は設定がまだ無い状態で動くため。
 */
import { parseCorsOrigins } from './corsOrigins.js';

/** これが無いと何も取得できない環境変数。setup が .dev.vars に書くのもこの3つだけ。 */
export const REQUIRED_ENV = ['SPOTIFY_CLIENT_ID', 'SPOTIFY_CLIENT_SECRET', 'SPOTIFY_REFRESH_TOKEN'] as const;
export type RequiredEnv = (typeof REQUIRED_ENV)[number];

/**
 * 必須の設定が無い。コードの不具合ではなく運用者が直す設定の欠落なので、500 ではなく 503 で返す
 * （環境変数名は公開エンドポイントには出さず、ログにだけ出す）。
 */
export class MissingConfigError extends Error {
  constructor(names: readonly string[]) {
    super(
      `${names.join(', ')} が設定されていません。\`npm run setup\` を実行し、` +
        'デプロイ先には `npx wrangler secret bulk .dev.vars` で登録してください。'
    );
    this.name = 'MissingConfigError';
  }
}

const warnedInnerWhitespace = new Set<string>();

/**
 * 環境変数の値。前後の空白・改行を取り除き、空なら未設定（undefined）とする。
 *
 * 改行付きでパイプした値や、ダッシュボードに行末ごと貼り付けた値は末尾に改行が付く。そのままだと
 * Basic 認証の値がずれて Spotify は invalid_client を返し、値そのものは正しいので原因にたどり着けない。
 * 前後を除いても空白・制御文字が残る値は、貼り付けの誤りの可能性が高いので、値を出さずに一度だけ知らせる。
 */
export function readEnv(name: RequiredEnv): string | undefined {
  const cleaned = process.env[name]?.trim();
  if (!cleaned) return undefined;
  if (/[\s\p{Cc}]/u.test(cleaned) && !warnedInnerWhitespace.has(name)) {
    warnedInnerWhitespace.add(name);
    console.warn(`[config] ${name} に空白か制御文字が含まれています。貼り付けた値を確かめてください。`);
  }
  return cleaned;
}

function requireEnv(name: RequiredEnv): string {
  const value = readEnv(name);
  if (!value) throw new MissingConfigError([name]);
  return value;
}

/** 必須項目のうち未設定のもの。空配列なら動作できる。 */
export function missingEnv(): RequiredEnv[] {
  return REQUIRED_ENV.filter((name) => readEnv(name) === undefined);
}

export const config = {
  spotify: {
    get clientId(): string {
      return requireEnv('SPOTIFY_CLIENT_ID');
    },
    get clientSecret(): string {
      return requireEnv('SPOTIFY_CLIENT_SECRET');
    },
    get refreshToken(): string {
      return requireEnv('SPOTIFY_REFRESH_TOKEN');
    },
  },
  /** 他サイトの JavaScript に読み取りを許すオリジン。未設定なら空（どこにも許可しない）。 */
  get corsOrigins(): string[] {
    return parseCorsOrigins(process.env['CORS_ORIGIN']);
  },
};
