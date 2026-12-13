/** 外部（Spotify とジャケットの CDN）への fetch に付ける User-Agent。相手側のログで、どのアプリかを切り分けられるようにする。 */
export const USER_AGENT = 'now-playing-embed (+https://github.com/Sh1n1230/now-playing-embed)';

/** init の headers に User-Agent を足す（呼び出し側が指定していればそれを残す）。 */
export function withUserAgent(headers?: HeadersInit): Headers {
  const merged = new Headers(headers);
  if (!merged.has('User-Agent')) merged.set('User-Agent', USER_AGENT);
  return merged;
}
