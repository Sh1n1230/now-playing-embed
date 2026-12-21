/**
 * Layouts of the SVG card for the sizes at which pages show it.
 *
 * A page can show the image smaller than it is (a column of a table, a phone), and everything in it shrinks, including the logo, which
 * the guidelines never allow below 70px. So the card holds one layout for each range of sizes. Media queries in an SVG that is
 * used as an image see the size at which it is shown, and they pick the layout. Each logo is large enough for the smallest
 * size of its range, and below the last range the card shows neither the track nor the logo. No layout leaves the artwork out
 * to keep the logo large: below the narrow layout the card is out of scope (#120).
 */
import { LOGO_MIN_WIDTH, LOGO_WIDTH } from './layout.js';

/** Widths of the logo in the coordinates of the card, from the layout for the largest size to the one for the smallest. */
export const LOGO_WIDTHS = { full: LOGO_WIDTH, narrow: 108 } as const;

export type SizeName = keyof typeof LOGO_WIDTHS;
export type LayerName = SizeName | 'tiny';

const LAYERS: readonly LayerName[] = ['full', 'narrow', 'tiny'];

export interface CardSize {
  width: number;
  height: number;
}

const layerClass = (name: LayerName, idSuffix: string) => `now-playing-${name}-${idSuffix}`;

/** Only the full layout is visible where CSS is not applied. */
export function renderLayers(layers: Record<LayerName, string>, idSuffix: string): string {
  return LAYERS.map(
    (name) =>
      `<g class="${layerClass(name, idSuffix)}"${name === 'full' ? '' : ' display="none"'}>
    ${layers[name]}
    </g>`,
  ).join('\n    ');
}

/**
 * Each rule replaces the layout before it, as soon as the logo of that one would be shown smaller than the minimum.
 *
 * @param artClass The artwork, which the full and the narrow layout share, and which the tiny layout hides with the track
 */
export function layerStyles({ width, height }: CardSize, idSuffix: string, artClass: string): string {
  const rules = Object.values(LOGO_WIDTHS).map((logoWidth, i) => {
    const scale = LOGO_MIN_WIDTH / logoWidth;
    // The image is fitted into the box that the page gives it, so a low box shrinks it as much as a narrow one.
    // Rounded up, and the limit itself belongs to the smaller layout, so that rounding never ends below the minimum
    const limit = (length: number) => Math.ceil(length * scale);
    const [from, to] = [LAYERS[i], LAYERS[i + 1]] as [LayerName, LayerName];
    const art = to === 'tiny' ? ` .${artClass} { display: none; }` : '';
    return `@media (max-width: ${limit(width)}px), (max-height: ${limit(height)}px) { .${layerClass(from, idSuffix)} { display: none; } .${layerClass(to, idSuffix)} { display: inline; }${art} }`;
  });
  return `<style>
    ${rules.join('\n    ')}
    </style>`;
}
