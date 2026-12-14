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

/** The cards draw the artwork at 112px. The 300px version stays sharp on 2x screens, and the 640px one is visibly slower. */
export const CARD_ART_SIZE = 300;

export function albumArtAtSize(url: string, size: 640 | 300 | 64): string {
  const known = Object.values(SIZE_PREFIX).find((prefix) => url.includes(prefix));
  return known ? url.replace(known, SIZE_PREFIX[size]) : url;
}
