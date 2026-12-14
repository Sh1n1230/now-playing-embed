/**
 * Converts artwork to a data URI.
 *
 * GitHub's camo proxy does not draw external resources referenced
 * from an SVG (<image href="https://...">). For an SVG that works in a README,
 * the image itself has to be embedded as base64.
 */
import { withUserAgent } from '../util/userAgent.js';
import { discardBody } from '../util/body.js';

/** Time limit for fetching artwork. Short, because a failure only results in a placeholder. */
const IMAGE_TIMEOUT_MS = 5_000;

/** Larger images are not embedded (the SVG would get bloated and render unreliably). */
const MAX_IMAGE_BYTES = 512 * 1024;

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

/**
 * The path prefix of a Spotify artwork URL encodes its size.
 * There are three sizes (640px, 300px, 64px), so switch to the one needed.
 * URLs in an unknown form are used as they are.
 */
export const SIZE_PREFIX: Record<640 | 300 | 64, string> = {
  640: 'ab67616d0000b273',
  300: 'ab67616d00001e02',
  64: 'ab67616d00004851',
};

const KNOWN_PREFIXES = Object.values(SIZE_PREFIX);

export function albumArtAtSize(url: string, size: 640 | 300 | 64): string {
  if (!url) return url;
  const target = SIZE_PREFIX[size];

  for (const prefix of KNOWN_PREFIXES) {
    if (url.includes(prefix)) return url.replace(prefix, target);
  }
  return url;
}

/** How many redirects to follow. Spotify's CDN normally does not redirect. */
const MAX_REDIRECTS = 3;

/**
 * img-src of the CSP for pages (/embed and the demo page). Artwork is loaded from Spotify's CDN.
 * Track artwork comes from i.scdn.co (*.scdn.co also covers siblings such as mosaic.scdn.co).
 * Spotify also serves some images from image-cdn-*.spotifycdn.com, so allow that too to avoid missing images.
 * What gets embedded in the SVG (isAllowedImageUrl) decides what ends up in READMEs, so it stays with the narrower *.scdn.co.
 */
export const IMAGE_CSP_SOURCES = 'https://*.scdn.co https://*.spotifycdn.com data:';

/** Whether the image may be embedded. Only https URLs on Spotify's CDN (*.scdn.co). */
function isAllowedImageUrl(url: URL): boolean {
  return url.protocol === 'https:' && url.hostname.endsWith('.scdn.co');
}

/**
 * Fetches an image as a data URI. Returns null on failure (the caller
 * draws a placeholder), so that network problems do not break the whole card.
 *
 * This is the boundary for what gets embedded in SVGs shown in GitHub READMEs, so only let through images that are all of:
 * - https on *.scdn.co (redirect targets are checked the same way; left to fetch, the final location would go unchecked)
 * - content-type jpeg, png, webp, or gif (not image/svg+xml, to avoid embedding an SVG inside the SVG)
 * - at most MAX_IMAGE_BYTES, refused early by Content-Length, or cut off while reading if the header is missing
 */
export async function fetchImageDataUri(url: string): Promise<string | null> {
  if (!url) return null;

  try {
    // A timeout also ends in the catch below as null (a placeholder). The limit covers everything, including redirects
    const res = await fetchAllowedImage(url, AbortSignal.timeout(IMAGE_TIMEOUT_MS));
    if (!res) return null;

    if (!res.ok) {
      console.warn(`[image] Fetch failed (${res.status}): ${url}`);
      await discardBody(res);
      return null;
    }

    const contentType = (res.headers.get('content-type') ?? '').split(';')[0]?.trim() ?? '';
    if (!ALLOWED_TYPES.has(contentType)) {
      console.warn(`[image] Unsupported content-type: ${contentType}`);
      await discardBody(res);
      return null;
    }

    const declared = Number(res.headers.get('content-length'));
    if (Number.isFinite(declared) && declared > MAX_IMAGE_BYTES) {
      console.warn(`[image] Skipped because it is too large: ${declared} bytes`);
      await discardBody(res);
      return null;
    }

    const buffer = await readAtMost(res, MAX_IMAGE_BYTES);
    if (!buffer) {
      console.warn(`[image] Skipped because it is too large: more than ${MAX_IMAGE_BYTES} bytes`);
      return null;
    }
    // An empty body would become an empty data URI, which draws a broken image and stays in the cache
    if (buffer.length === 0) {
      console.warn('[image] Skipped because the body is empty');
      return null;
    }

    return `data:${contentType};base64,${buffer.toString('base64')}`;
  } catch (err) {
    console.warn('[image] Error while fetching:', url, err);
    return null;
  }
}

/** Follows redirects by hand and checks every location. Null if one is not allowed. */
async function fetchAllowedImage(url: string, signal: AbortSignal): Promise<Response | null> {
  let target = url;
  for (let hops = 0; ; hops++) {
    let parsed: URL;
    try {
      parsed = new URL(target);
    } catch {
      return null;
    }
    if (!isAllowedImageUrl(parsed)) {
      console.warn(`[image] Skipped because of an unexpected location: ${parsed.protocol}//${parsed.hostname}`);
      return null;
    }

    const res = await fetch(parsed.href, { signal, redirect: 'manual', headers: withUserAgent() });
    if (res.status < 300 || res.status >= 400) return res;

    const location = res.headers.get('location');
    await discardBody(res);
    if (!location || hops >= MAX_REDIRECTS) {
      console.warn(`[image] Could not follow the redirect (${res.status}): ${parsed.href}`);
      return null;
    }
    target = new URL(location, parsed).href;
  }
}

/** Reads up to limit bytes of the body. Stops and returns null beyond that. */
async function readAtMost(res: Response, limit: number): Promise<Buffer | null> {
  if (!res.body) return Buffer.alloc(0);
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) {
      await reader.cancel().catch(() => {
        // A failed cancel does not affect releasing the connection, so ignore it
      });
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}
