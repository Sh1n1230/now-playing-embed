/** CSS of the HTML card on /embed. The page holds nothing else, so the rules can be short. */
import { BAR_GAP, BAR_WIDTH, BARS, BARS_HEIGHT, BARS_TO_LABEL, STILL } from './equalizer.js';
import {
  ARTIST_SIZE,
  ART_GAP,
  ART_RADIUS,
  ART_SIZE,
  CORNER_RADIUS,
  LABEL_SIZE,
  LABEL_SPACING,
  LOGO_WIDTH,
  PADDING,
  TITLE_LINE_HEIGHT,
  TITLE_SIZE,
} from './layout.js';
import type { EmbedOptions } from './embedOptions.js';
import { BADGE_COLORS, explicitBadgeBox } from './explicitBadge.js';
import { LINK_BAND_HEIGHT, LINK_FONT_SIZE, LINK_LETTER_SPACING } from './linkBack.js';
import { STRINGS } from './strings.js';
import { TOO_LOW_CLASS } from './tooLow.js';
import { FONT_STACK, THEMES, type Theme, type ThemeName } from './theme.js';

/** The artwork gives up width before the text gets narrower than this (px), which keeps "NOW PLAYING" on one line. */
const TEXT_MIN_WIDTH = 120;
/** The artwork never gets smaller than this (px). At the minimum max_width it is still larger. */
const ART_MIN_SIZE = 64;
/** Padding of the page around the card (px). It keeps the focus ring of the card from being cut off (page.ts). */
export const PAGE_PADDING = 4;
const BORDER = 1;
/** Space between the artwork and the text when they are stacked (px). */
const STACKED_GAP = 12;
/** Width of the frame that the page and the card take besides their content (px). */
const FRAME = 2 * (PAGE_PADDING + BORDER + PADDING);
/** Below this width of the iframe (238px), the artwork and the text no longer fit side by side, so they are stacked. */
export const STACK_BELOW = FRAME + ART_MIN_SIZE + ART_GAP + TEXT_MIN_WIDTH;
/**
 * Below this width of the iframe (118px), even the stacked card would cut the logo, so the page says that it is too small
 * instead. Track information is never shown without the whole logo (docs/display-rules.md).
 */
export const TOO_SMALL_BELOW = FRAME + LOGO_WIDTH;

/**
 * Below this height of the iframe (240px, as in the example of docs/embedding.md), or where the card would be stacked, viewers
 * without JavaScript see no card, because only the script can tell whether the whole card fits (src/embed/fit.ts).
 */
const SAFE_HEIGHT = 240;

/** Text shown instead of the card in an iframe that is too small for it, the same as on the SVG card. */
export const TOO_SMALL_TEXT = STRINGS.tooSmall.join(' ');

/** Colors as CSS variables. The badge of explicit tracks keeps its own background even on a transparent card */
function variables(name: ThemeName, transparent: boolean): string {
  const theme: Theme = THEMES[name];
  const badge = Object.fromEntries(Object.entries(BADGE_COLORS[name]).map(([role, color]) => [`badge-${role}`, color]));
  return Object.entries({ ...theme, ...(transparent ? { bg: 'transparent' } : {}), ...badge })
    .map(([role, color]) => `--np-${role}: ${color};`)
    .join(' ');
}

const badge = explicitBadgeBox(TITLE_SIZE);

const bars = BARS.map(
  (
    { height, animation, keyframes },
    i,
  ) => `.eq i:nth-child(${i + 1}) { height: ${height}px; animation: eq${i} ${animation}; }
@keyframes eq${i} { ${keyframes} }`,
).join('\n');

export function cardStyles({
  theme,
  transparent,
  maxWidth,
}: Pick<EmbedOptions, 'theme' | 'transparent' | 'maxWidth'>): string {
  // auto starts from dark and switches only when the viewer has chosen light
  const base = variables(theme === 'auto' ? 'dark' : theme, transparent);
  const light =
    theme === 'auto'
      ? `@media (prefers-color-scheme: light) { .root, .too-small { ${variables('light', transparent)} } }`
      : '';
  const full = maxWidth === 'full';

  // - The width fits the content, so that a short title leaves no empty space on the right
  // - The whole card is a link, so its border changes color on hover, and it gets an outline on keyboard focus
  // - The margins put the text at the same height as in the SVG card
  // - The artwork stays in the vertical middle when long text makes the card taller than it
  // - On a narrow card the artwork shrinks as a whole, never cropped. Without the 100% in max-width, the card would overflow instead
  // - Text wraps instead of being truncated (the full text in a title attribute cannot be read by touch or keyboard)
  // - An iframe too narrow for both side by side stacks the artwork above the text. The artwork keeps its size as long as
  //   it fits (#120 does not hide it), the logo keeps its 80px, and the band wraps instead of
  //   running out of the card. Narrower than that, only the text of .too-small is shown
  // - .too-low hides a card that does not fit in the height, but keeps its layout so that the script can measure it. A scroll bar
  //   would change the width while measuring, so there is none
  return `* { box-sizing: border-box; }
.root, .too-small { ${base} }
${light}
.card {
  display: flex; flex-direction: column;
  max-width: ${full ? '100%' : `min(${maxWidth}px, 100%)`}; width: ${full ? '100%' : 'fit-content'};
  padding: ${PADDING}px; border: ${BORDER}px solid var(--np-border); border-radius: ${CORNER_RADIUS}px;
  background: var(--np-bg); color: var(--np-fg); text-decoration: none;
  font-family: ${FONT_STACK};
  transition: border-color .18s ease;
}
.main { display: flex; gap: ${ART_GAP}px; align-items: flex-start; }
a.card:hover { border-color: var(--np-accent); }
a.card:focus-visible { outline: 2px solid var(--np-accent); outline-offset: 2px; }
.art, .art-ph { align-self: center; width: ${ART_SIZE}px; flex: 0 1 auto; min-width: ${ART_MIN_SIZE}px; aspect-ratio: 1; border-radius: ${ART_RADIUS}px; object-fit: contain; background: var(--np-placeholder); }
.art-ph { display: grid; place-items: center; font-size: 12px; color: var(--np-sub); }
.body { min-width: 0; }
.art ~ .body, .art-ph ~ .body { flex: 1 1 0; min-width: ${TEXT_MIN_WIDTH}px; }
.label { display: flex; align-items: center; gap: ${BARS_TO_LABEL}px; font-size: ${LABEL_SIZE}px; line-height: ${BARS_HEIGHT}px; font-weight: 600; letter-spacing: ${LABEL_SPACING}px; color: var(--np-muted); margin-bottom: 4px; }
.label.live { color: var(--np-accent); }
.eq { display: flex; align-items: flex-end; gap: ${BAR_GAP}px; height: ${BARS_HEIGHT}px; }
.eq i { width: ${BAR_WIDTH}px; border-radius: ${BAR_WIDTH / 2}px; background: var(--np-accent); transform-origin: 50% 100%; }
${bars}
.track, .idle { font-size: ${TITLE_SIZE}px; line-height: ${TITLE_LINE_HEIGHT}px; font-weight: 700; margin: 0; overflow-wrap: anywhere; }
.idle { color: var(--np-muted); }
.explicit { display: inline-grid; place-items: center; vertical-align: -0.15em; width: ${badge.diameter}px; height: ${badge.diameter}px; margin-left: ${badge.gap}px; border: ${badge.ring}px solid var(--np-badge-ring); border-radius: 50%; background: var(--np-badge-disc); color: var(--np-badge-text); font-size: ${badge.fontSize}px; font-weight: 800; line-height: 1; }
.artist { font-size: ${ARTIST_SIZE}px; color: var(--np-muted); margin: 3px 0 0; overflow-wrap: anywhere; }
.logo { display: block; width: ${LOGO_WIDTH}px; margin-top: 12px; }
.listen { display: flex; justify-content: flex-end; align-items: center; gap: 6px; height: ${LINK_BAND_HEIGHT}px; margin: ${PADDING}px 0 -${PADDING}px; border-top: 1px solid var(--np-border); font-size: ${LINK_FONT_SIZE}px; font-weight: 700; letter-spacing: ${LINK_LETTER_SPACING}px; color: var(--np-muted); white-space: nowrap; }
.listen svg { flex: none; width: 7px; height: 7px; fill: none; stroke: currentColor; stroke-width: 0.23; stroke-linecap: round; stroke-linejoin: round; }
.too-small { display: none; margin: 0; font-family: ${FONT_STACK}; font-size: 11px; line-height: 1.3; font-weight: 600; color: var(--np-muted); }
@media (width < ${STACK_BELOW}px) {
  .main { flex-direction: column; gap: ${STACKED_GAP}px; }
  .art, .art-ph { align-self: flex-start; max-width: 100%; min-width: 0; }
  .art ~ .body, .art-ph ~ .body { flex: none; min-width: 0; }
  .listen { height: auto; min-height: ${LINK_BAND_HEIGHT}px; padding: 8px 0; line-height: 1.4; text-align: right; white-space: normal; }
}
@media (width < ${TOO_SMALL_BELOW}px) { .root { display: none; } .too-small { display: block; } }
.root.${TOO_LOW_CLASS} { position: fixed; top: ${PAGE_PADDING}px; left: ${PAGE_PADDING}px; right: ${PAGE_PADDING}px; visibility: hidden; }
.root.${TOO_LOW_CLASS} ~ .too-small { display: block; }
@media (scripting: enabled) { html { overflow: hidden; } }
@media (scripting: none) and ((height < ${SAFE_HEIGHT}px) or (width < ${STACK_BELOW}px)) { .root { display: none; } .too-small { display: block; } }
@media (prefers-reduced-motion: reduce) { .eq i:nth-child(n) { animation: none; transform: ${STILL}; } }`;
}
