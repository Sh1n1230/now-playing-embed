/**
 * CORS_ORIGIN の解釈。カンマ区切りで複数のオリジンを書ける。未設定・空なら、どのオリジンにも許可しない。
 *
 * ブラウザの Origin ヘッダーは「スキーム://ホスト[:ポート]」の形なので、各値もその形（URL の origin）に
 * そろえる。末尾のスラッシュは黙って取り除き、パス付き・スキームの無い値など、オリジンとして読めない値は
 * 使わずに警告する（そのまま使うと、どのオリジンとも一致せず CORS が黙って効かなくなる）。
 * '*' と個別のオリジンが混ざっていたら、安全側に倒して '*' を使わない（個別のオリジンだけにする）。
 */
export interface CorsOriginSettings {
  origins: string[];
  /** 設定の誤り。isolate ごとに一度だけ表示する */
  problems: string[];
}

export function analyzeCorsOrigins(raw: string | undefined): CorsOriginSettings {
  const values = (raw ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin !== '');
  if (values.length === 0) return { origins: [], problems: [] };

  const problems: string[] = [];
  const origins: string[] = [];
  for (const value of values) {
    if (value === '*') continue;
    const origin = toOrigin(value);
    if (origin) {
      if (!origins.includes(origin)) origins.push(origin);
    } else {
      problems.push(
        `CORS_ORIGIN の ${value} はオリジンとして読めないため使いません。https://a.example のように、スキームとホスト（とポート）だけを書いてください。`
      );
    }
  }
  if (values.includes('*')) {
    if (origins.length === 0 && problems.length === 0) return { origins: ['*'], problems: [] };
    problems.push('CORS_ORIGIN の * は、ほかのオリジンと一緒には使えないため無視します（書いた個別のオリジンだけを許可します）。');
  }
  return { origins, problems };
}

/** http(s) の URL の origin。パス・クエリ・フラグメント・認証情報があれば null（末尾の / だけは許す）。 */
function toOrigin(value: string): string | null {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (url.pathname !== '/' || url.search || url.hash || url.username || url.password) return null;
  return url.origin;
}

export function parseCorsOrigins(raw: string | undefined): string[] {
  return analyzeCorsOrigins(raw).origins;
}

/**
 * 設定のとおりに動いていても、気付きにくい状態を知らせる文。知らせることが無ければ null。
 * - 空: ほかのサイトに貼った embed.js は「取得できませんでした」としか出せない
 * - *: 他人のサイトに貼られると、自分の Spotify の枠を使われる
 */
export function corsNotice(origins: string[]): string | null {
  if (origins.length === 0) {
    return (
      'CORS_ORIGIN が空なので、ほかのサイトの embed.js からは読めません。' +
      '貼るサイトのオリジン（例: https://yoursite.example）を設定してください。/embed と /badge.svg は、そのままで使えます。'
    );
  }
  if (origins.includes('*')) {
    return 'CORS_ORIGIN が * なので、どのサイトからでも API を呼べます。貼るサイトのオリジンに限ることを勧めます。';
  }
  return null;
}
