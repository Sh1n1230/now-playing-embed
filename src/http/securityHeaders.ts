/**
 * Security headers.
 *
 * Static Assets serves public/ before the Worker, so public/_headers repeats the same values
 * for static files (a spec checks that they match).
 */
import { IMAGE_CSP_SOURCES } from '../render/image.js';

/**
 * Never send a Referer. /embed is opened inside iframes on other people's sites, so do not tell
 * Spotify or its image CDN which sites show a card.
 */
export const REFERRER_POLICY = 'no-referrer';

export const PERMISSIONS_POLICY = 'camera=(), microphone=(), geolocation=(), payment=(), usb=()';

/** One year. No includeSubDomains (it would bind the other subdomains of people who use their own domain). */
export const HSTS = 'max-age=31536000';

/** CSP shared by the pages that load embed.js. style-src is for the <style> that embed.js puts in its Shadow DOM. */
const CARD_PAGE_CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'unsafe-inline'",
  `img-src 'self' ${IMAGE_CSP_SOURCES}`,
  "connect-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
];

/** /embed. No frame-ancestors (the page exists to be put in iframes on other sites). */
export const EMBED_PAGE_CSP = CARD_PAGE_CSP.join('; ');

/** Demo page (public/index.html). */
export const DEMO_PAGE_CSP = [...CARD_PAGE_CSP, "frame-ancestors 'none'"].join('; ');

/**
 * Paths that other sites embed. Sites with Cross-Origin-Embedder-Policy: require-corp do not load
 * images, iframes, or scripts from other origins without this header.
 */
export const EMBEDDABLE_PATHS: readonly string[] = [
  '/badge.svg',
  '/embed',
  '/api/now-playing',
  '/spotify-logo.svg',
];
export const CROSS_ORIGIN_RESOURCE_POLICY = 'cross-origin';

/** Other people's sites load embed.js and /embed, so limit how long a fix takes to arrive. */
export const EMBED_CACHE_CONTROL = 'public, max-age=300, must-revalidate';
