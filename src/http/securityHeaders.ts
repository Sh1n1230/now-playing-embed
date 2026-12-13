/**
 * セキュリティヘッダー。
 *
 * public/ は Worker より先に Static Assets として配られるので、静的ファイルの分は public/_headers に
 * 同じ値を書いている（一致は spec で確かめている）。
 */
import { IMAGE_CSP_SOURCES } from '../render/image.js';

/**
 * 参照元（Referer）はどこにも送らない。/embed は他人のサイトの iframe の中で開かれるので、
 * どのサイトにカードが貼られているかを Spotify や画像の CDN に知らせない。
 */
export const REFERRER_POLICY = 'no-referrer';

export const PERMISSIONS_POLICY = 'camera=(), microphone=(), geolocation=(), payment=(), usb=()';

/** 1年。includeSubDomains は付けない（独自ドメインで運用する人の他のサブドメインまで縛るため）。 */
export const HSTS = 'max-age=31536000';

/** embed.js を読むページに共通の CSP。style-src は、embed.js が Shadow DOM に入れる <style> のため。 */
const CARD_PAGE_CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'unsafe-inline'",
  `img-src 'self' ${IMAGE_CSP_SOURCES}`,
  "connect-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
];

/** /embed。frame-ancestors は付けない（他サイトの iframe に入るためのページなので）。 */
export const EMBED_PAGE_CSP = CARD_PAGE_CSP.join('; ');

/** デモ画面（public/index.html）。 */
export const DEMO_PAGE_CSP = [...CARD_PAGE_CSP, "frame-ancestors 'none'"].join('; ');

/**
 * 他サイトに埋め込まれるためのパス。Cross-Origin-Embedder-Policy: require-corp のサイトは、
 * このヘッダーが無い他オリジンの画像・iframe・スクリプトを読み込まない。
 */
export const EMBEDDABLE_PATHS: readonly string[] = [
  '/badge.svg',
  '/embed',
  '/api/now-playing',
  '/spotify-logo.svg',
];
export const CROSS_ORIGIN_RESOURCE_POLICY = 'cross-origin';

/** embed.js は他人のサイトに貼られるので、修正が届くまでの時間を決めておく。 */
export const EMBED_SCRIPT_CACHE_CONTROL = 'public, max-age=300, must-revalidate';
