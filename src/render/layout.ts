/** Sizes (px) that the SVG card (card.ts) and the HTML card (src/embed) share. */

/** The card shrinks to fit its content (a short title leaves no empty space on the right) and never gets wider than this. */
export const MAX_WIDTH = 460;
export const PADDING = 14;
export const CORNER_RADIUS = 12;

export const ART_SIZE = 112;
/** How many pixels wide the image file should be at least, so that the artwork stays sharp on 2x screens */
export const ART_MIN_PIXELS = ART_SIZE * 2;
/** The guidelines ask for 4px on small and medium devices and 8px on large ones (docs/display-rules.md explains the choice). */
export const ART_RADIUS = 4;
/** Between the artwork and the text */
export const ART_GAP = 16;

export const LABEL_SIZE = 12;
export const LABEL_SPACING = 1;
export const TITLE_SIZE = 17;
export const TITLE_LINE_HEIGHT = 21;
export const ARTIST_SIZE = 12;

/**
 * The Spotify logo is never shown smaller than this. The guidelines require 70px, and the official file has an empty margin of
 * about 1.5% on both sides, so this keeps the part that is drawn at 70px too.
 */
export const LOGO_MIN_WIDTH = 73;
export const LOGO_WIDTH = 80;
