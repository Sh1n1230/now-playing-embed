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

/**
 * /embed. The script loads the page again to update the card (connect-src). No frame-ancestors (the page exists to be put
 * in iframes on other sites).
 */
export const EMBED_PAGE_CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'unsafe-inline'",
  `img-src 'self' ${IMAGE_CSP_SOURCES}`,
  "connect-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

/** Demo page (public/index.html), which shows /embed in an iframe as other sites do. */
export const DEMO_PAGE_CSP = [
  "default-src 'none'",
  "style-src 'unsafe-inline'",
  "frame-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ');

/**
 * Paths that other sites embed. Sites with Cross-Origin-Embedder-Policy: require-corp do not load
 * images, iframes, or scripts from other origins without this header.
 */
export const EMBEDDABLE_PATHS: readonly string[] = ['/badge.svg', '/embed'];
export const CROSS_ORIGIN_RESOURCE_POLICY = 'cross-origin';

/** The script of /embed (public/embed-refresh.js). Limits how long a fix takes to arrive. */
export const EMBED_SCRIPT_CACHE_CONTROL = 'public, max-age=300, must-revalidate';
