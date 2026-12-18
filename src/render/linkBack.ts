/**
 * The band at the bottom of a card with a track: "LISTEN ON SPOTIFY" and an arrow, right aligned below a divider.
 *
 * Spotify's Design & Branding Guidelines ("Linking to Spotify") ask that the link to Spotify says OPEN SPOTIFY, PLAY ON SPOTIFY,
 * or LISTEN ON SPOTIFY. The whole card is that link (the HTML card itself, and the README image through /open), so the band
 * names it (docs/display-rules.md). It is in the color of the artist, so that the track stays the main thing on the card.
 */
import { STRINGS } from './strings.js';
import { visualWidth } from './text.js';

/** Height of the band below the divider (px) */
export const LINK_BAND_HEIGHT = 34;
/** Font size in the full layout and in the HTML card (px) */
export const LINK_FONT_SIZE = 10.5;
export const LINK_LETTER_SPACING = 0.8;

/** Side of the arrow, and the space between the text and the arrow, for a font size */
const arrowSize = (fontSize: number) => Math.round(fontSize * 0.67 * 10) / 10;
const arrowGap = (fontSize: number) => Math.round(fontSize * 0.55 * 10) / 10;

/** Width of the text and the arrow (px) */
export function linkWidth(fontSize: number): number {
  const text = STRINGS.listenOnSpotify;
  const spacing = (LINK_LETTER_SPACING * fontSize) / LINK_FONT_SIZE;
  return visualWidth(text) * fontSize + text.length * spacing + arrowGap(fontSize) + arrowSize(fontSize);
}

/** The arrow as a path from its bottom left corner, drawn with a stroke. Used by the HTML card too, inside a 1×1 box. */
export const ARROW_PATH = 'M0 1L1 0M0.3 0H1V0.7';

export interface LinkBandPlacement {
  /** Left and right ends of the divider (px) */
  left: number;
  right: number;
  /** Top of the band, where the divider is (px) */
  top: number;
  fontSize: number;
}

/**
 * SVG of the band.
 * @param divider Fill attributes of the divider
 * @param text Fill attributes of the text
 * @param arrow Stroke attributes of the arrow
 */
export function renderLinkBand(
  { left, right, top, fontSize }: LinkBandPlacement,
  { divider, text, arrow }: { divider: string; text: string; arrow: string },
): string {
  const size = arrowSize(fontSize);
  const baseline = top + LINK_BAND_HEIGHT / 2 + fontSize * 0.36;
  const arrowX = right - size;
  const arrowY = baseline - fontSize * 0.72;
  const spacing = (LINK_LETTER_SPACING * fontSize) / LINK_FONT_SIZE;
  // A letter-spaced line ends with spacing after its last letter, which would widen the gap before the arrow
  const textEnd = arrowX - arrowGap(fontSize) + spacing;
  return `<g class="now-playing-link">
    <rect x="${left}" y="${top}" width="${right - left}" height="1" ${divider}/>
    <text lang="en" x="${textEnd.toFixed(1)}" y="${baseline.toFixed(1)}" font-size="${fontSize}" font-weight="700" letter-spacing="${spacing.toFixed(2)}" text-anchor="end" ${text}>${STRINGS.listenOnSpotify}</text>
    <path d="${ARROW_PATH}" transform="translate(${arrowX.toFixed(1)} ${arrowY.toFixed(1)}) scale(${size})" fill="none" stroke-width="${(1.6 / size).toFixed(3)}" stroke-linecap="round" stroke-linejoin="round" ${arrow}/>
    </g>`;
}
