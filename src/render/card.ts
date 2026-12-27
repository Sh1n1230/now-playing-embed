/** SVG of the now-playing card (/badge.svg). */
import type { NowPlayingResponse, TrackSummary } from '../types/index.js';
import { LABEL_SEPARATOR, describeCard, type CardContent } from './content.js';
import { BARS, BARS_TO_LABEL, BARS_WIDTH, BAR_GAP, BAR_WIDTH, STILL } from './equalizer.js';
import {
  ARTIST_SIZE,
  ART_GAP,
  ART_RADIUS,
  ART_SIZE,
  CORNER_RADIUS,
  LABEL_SIZE,
  LABEL_SPACING,
  PADDING,
  TITLE_LINE_HEIGHT,
  TITLE_SIZE,
} from './layout.js';
import { THEMES, FONT_STACK, type Theme, type ThemeName, type ThemeOption } from './theme.js';
import { explicitBadgeLightRules, explicitBadgeSpace, renderExplicitBadge } from './explicitBadge.js';
import { LINK_BAND_HEIGHT, LINK_FONT_SIZE, renderLinkBand } from './linkBack.js';
import { escapeXml, svgIdSuffix, truncateToWidth, visualWidth, wrapToWidth } from './text.js';
import { LOGO_WIDTHS, layerStyles, renderLayers, type CardSize, type SizeName } from './sizes.js';
import { LOGO_COLORS, logoBox, renderSpotifyLogo } from './spotifyLogo.js';
import { STRINGS } from './strings.js';

/** Height of the part with the track. The band with the link to Spotify is below it */
const HEIGHT = PADDING + ART_SIZE + PADDING;
/**
 * Font size of the band in each layout. A layout for a smaller size is shown smaller, so its text is larger, as the other
 * text of the layout is. Small enough that the band fits in the narrowest card (MIN_CARD_WIDTH)
 */
const LINK_SIZES: Record<SizeName, number> = { full: LINK_FONT_SIZE, narrow: 13 };
const TEXT_X = PADDING + ART_SIZE + ART_GAP;
// SVG places text by its baseline, so these have no counterpart in the CSS of the HTML card
const LABEL_Y = 24;
const ARTIST_LINE_HEIGHT = 15;
/** Lines of the title and the artist together. The height of the card is fixed, and more would push the logo into the bottom padding */
const MAX_TEXT_LINES = 3;
/** From the baseline of the last text line to the top of the logo. Wider than the required clear space (half the height of the icon, about 11px) */
const LOGO_GAP = 16;

/** The label with the time shrinks down to this to fit, before the time is left out */
const LABEL_MIN_SIZE = 10;
const NARROW_LABEL_SIZE = 14;
/** The same in the narrow layout, where the label is never smaller than in the full one */
const NARROW_LABEL_MIN_SIZE = LABEL_SIZE;

export interface CardInput {
  nowPlaying: NowPlayingResponse;
  /** Data URI of the artwork. If null, only a placeholder is drawn */
  artDataUri: string | null;
  theme: ThemeOption;
  /** IANA name of the time zone for the time of the last played track */
  timeZone: string;
  /** Width of the card (px), the same for every track (src/cardWidth.ts) */
  cardWidth: number;
}

export function renderNowPlayingCard({
  nowPlaying,
  artDataUri,
  theme: option,
  timeZone,
  cardWidth,
}: CardInput): string {
  const content = describeCard(nowPlaying, timeZone);
  const { playing, track } = content;
  if (!track) return renderMessageCard(content, option, cardWidth);

  const colors = new Colors(option);
  // Add a suffix derived from the content, so that ids do not collide when several cards are inlined in one page
  const idSuffix = svgIdSuffix(option, track.id);
  const size = frameSize(cardWidth);
  const space = cardWidth - TEXT_X - PADDING;
  const labelOffset = playing ? BARS_WIDTH + BARS_TO_LABEL : 0;
  // The badge of an explicit track follows the last line of the title. wrapToWidth() takes one width for all lines,
  // so every line leaves room for it
  const badgeSpace = track.explicit ? explicitBadgeSpace(TITLE_SIZE) : 0;
  const label = labelWithTime(content, space - labelOffset, LABEL_SIZE, LABEL_MIN_SIZE);
  const titleLines = wrapToWidth(track.name, (space - badgeSpace) / TITLE_SIZE, 2);
  const artistLines = wrapToWidth(track.artist, space / ARTIST_SIZE, MAX_TEXT_LINES - titleLines.length);
  const band = (layer: SizeName) =>
    renderLinkBand(
      { left: PADDING, right: size.width - PADDING, top: HEIGHT, fontSize: LINK_SIZES[layer] },
      colors.linkBand,
    );
  const art = renderArt(artDataUri, colors, idSuffix);
  const full = `${playing ? equalizer(TEXT_X, colors) : ''}
    ${renderLabel(label.text, TEXT_X + labelOffset, colors.fill(playing ? 'accent' : 'muted'), label.fontSize)}
    ${renderTrack(titleLines, artistLines, track.explicit, colors)}
    ${band('full')}`;
  // The artwork is in the same place in both layouts that have it, and it is large, so it is written once
  const artClass = `now-playing-art-${idSuffix}`;
  const layers = {
    full,
    narrow: `${renderNarrow(content, track, size, colors)}
    ${band('narrow')}`,
  };
  return renderFrame(
    content.speech,
    size,
    colors,
    `${layerStyles(size, idSuffix, artClass)}
    <g class="${artClass}">${art}</g>
    ${playing ? equalizerStyles() : ''}
    ${renderLayers({ ...layers, tiny: renderTooSmall(size, colors) }, idSuffix)}`,
  );
}

/** Layout next to the artwork with larger text and a larger logo, so that only one line each is left for the title and the artist. */
function renderNarrow(content: CardContent, track: TrackSummary, size: CardSize, colors: Colors): string {
  const { playing } = content;
  const space = size.width - TEXT_X - PADDING;
  const label = labelWithTime(content, space, NARROW_LABEL_SIZE, NARROW_LABEL_MIN_SIZE);
  // The label always fits. The bars are left out when they do not
  const barsWidth = BARS_WIDTH + BARS_TO_LABEL;
  const bars = playing && barsWidth + labelWidth(label.text, label.fontSize) <= space;
  return `${bars ? equalizer(TEXT_X, colors) : ''}
    ${renderLabel(label.text, TEXT_X + (bars ? barsWidth : 0), colors.fill(playing ? 'accent' : 'muted'), label.fontSize)}
    ${renderLines(track, { x: TEXT_X, space, title: { size: 20, minSize: TITLE_SIZE, y: 47 }, artist: { size: 17, minSize: 14, y: 67 } }, colors)}
    ${renderLogoAtBottom(LOGO_WIDTHS.narrow, TEXT_X, colors)}`;
}

/**
 * Shown where even the logo of the narrow layout would be too small. Track information must not be shown without the logo, and
 * the card does not drop the artwork to make room for a larger logo (#120).
 */
function renderTooSmall({ width }: CardSize, colors: Colors): string {
  const size = Math.min(40, (width - 2 * PADDING) / Math.max(...STRINGS.tooSmall.map(visualWidth)));
  return STRINGS.tooSmall
    .map(
      (line, i) =>
        `<text lang="en" x="${PADDING}" y="${62 + i * 44}" font-size="${size.toFixed(1)}" font-weight="700" ${colors.fill('muted')}>${escapeXml(line)}</text>`,
    )
    .join('\n    ');
}

interface LineStyle {
  size: number;
  /** A line that does not fit first shrinks down to this, and only then is truncated. The default is to not shrink */
  minSize?: number;
  y: number;
}

interface LinePlacement {
  x: number;
  /** Width for the text */
  space: number;
  title: LineStyle;
  artist: LineStyle;
}

/** The title and the artist on one line each */
function renderLines(track: TrackSummary, { x, space, title, artist }: LinePlacement, colors: Colors): string {
  /** @param reserved Room kept free at the end of the line (px) */
  const line = (text: string, { size, minSize = size, y }: LineStyle, attributes: string, reserved = 0) => {
    const width = space - reserved;
    const fitted = Math.max(minSize, Math.min(size, Math.floor((width / visualWidth(text)) * 10) / 10));
    const shown = truncateToWidth(text, width / fitted);
    return {
      svg: `<text x="${x}" y="${y}" font-size="${fitted}" ${attributes}>${escapeXml(shown)}</text>`,
      end: x + visualWidth(shown) * fitted,
    };
  };
  // The badge has the size it has next to the title of the full layout in every layout. If it grew with the larger title here,
  // titles that fit in the full layout would be truncated here
  const name = line(
    track.name,
    title,
    `font-weight="700" ${colors.fill('fg')}`,
    track.explicit ? explicitBadgeSpace(TITLE_SIZE) : 0,
  );
  return [
    name.svg,
    ...(track.explicit ? [renderExplicitBadge(name.end, title.y, TITLE_SIZE, colors.base)] : []),
    ...(track.artist ? [line(track.artist, artist, colors.fill('muted')).svg] : []),
  ].join('\n    ');
}

/** The logo with exactly the required clear space below it */
function renderLogoAtBottom(width: number, x: number, colors: Colors): string {
  const { height, clearSpace } = logoBox(width);
  const y = HEIGHT - clearSpace - height;
  return renderSpotifyLogo(colors.base, `class="now-playing-logo" x="${x}" y="${y.toFixed(2)}"`, width);
}

export function renderUnavailableCard(option: ThemeOption, cardWidth: number): string {
  return renderMessageCard(describeCard(null), option, cardWidth);
}

/** Card without a track. Only a label and one line of text, in a frame as large as that of a card with a track. */
function renderMessageCard({ label, message, speech }: CardContent, option: ThemeOption, cardWidth: number): string {
  const colors = new Colors(option);
  return renderFrame(
    speech,
    frameSize(cardWidth),
    colors,
    `${renderLabel(label, PADDING, colors.fill('muted'))}
    <text x="${PADDING}" y="${LABEL_Y + 25}" font-size="${TITLE_SIZE}" font-weight="700" ${colors.fill('muted')}>${escapeXml(message)}</text>`,
    'en',
  );
}

const frameSize = (width: number): CardSize => ({ width, height: HEIGHT + LINK_BAND_HEIGHT });

/**
 * Paint the background too. The background of the host page is unknown, and without one the text can become unreadable
 * (for example when the GitHub theme differs from the OS setting).
 *
 * @param lang Language of speech. Empty means unknown, as with the name of a track in it
 */
function renderFrame(speech: string, { width, height }: CardSize, colors: Colors, body: string, lang = ''): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" lang="${lang}" aria-label="${escapeXml(speech)}"${colors.rootClass}>
  <title>${escapeXml(speech)}</title>${colors.style}
  <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="${CORNER_RADIUS}" ${colors.fill('bg')} stroke="${colors.value('border')}"/>
  <g font-family="${FONT_STACK}">
    ${body}
  </g>
</svg>
`;
}

/**
 * Colors of the shapes. For auto, attributes carry the dark colors, and CSS replaces them only when the viewer's setting is light.
 * Background and text still match where CSS is not applied.
 */
class Colors {
  /** Theme of the colors written in attributes */
  readonly base: ThemeName;
  private readonly auto: boolean;

  constructor(option: ThemeOption) {
    this.auto = option === 'auto';
    this.base = option === 'auto' ? 'dark' : option;
  }

  value(role: keyof Theme): string {
    return THEMES[this.base][role];
  }

  fill(role: keyof Theme): string {
    return `class="now-playing-${role}" fill="${this.value(role)}"`;
  }

  /** The band with the link to Spotify: the divider in the color of the border, the text and the arrow in the color of the artist */
  get linkBand(): { divider: string; text: string; arrow: string } {
    return {
      divider: this.fill('border'),
      text: this.fill('muted'),
      arrow: `class="now-playing-arrow" stroke="${this.value('muted')}"`,
    };
  }

  get rootClass(): string {
    return this.auto ? ' class="now-playing-auto"' : '';
  }

  /** Does not affect cards with a fixed theme that are inlined in the same page. */
  get style(): string {
    if (!this.auto) return '';
    const light = THEMES.light;
    const rules = (Object.keys(light) as (keyof Theme)[]).map(
      (role) => `.now-playing-auto .now-playing-${role} { fill: ${light[role]}; }`,
    );
    return `
  <style>@media (prefers-color-scheme: light) {
    ${rules.join('\n    ')}
    .now-playing-auto .now-playing-bg { stroke: ${light.border}; }
    .now-playing-auto .now-playing-logo { fill: ${LOGO_COLORS.light}; }
    ${explicitBadgeLightRules('.now-playing-auto').join('\n    ')}
    .now-playing-auto .now-playing-arrow { stroke: ${light.muted}; }
  }</style>`;
  }
}

/** Width of the label (px), including letter spacing. */
function labelWidth(label: string, size: number = LABEL_SIZE): number {
  return visualWidth(label) * size + label.length * LABEL_SPACING;
}

/** The label with the time after it. It shrinks from size down to minSize to fit in the space, and only then loses the time. */
function labelWithTime(
  { label, when }: CardContent,
  space: number,
  size: number,
  minSize: number,
): { text: string; fontSize: number } {
  const text = label + LABEL_SEPARATOR + when;
  if (!when || labelWidth(text, minSize) > space) return { text: label, fontSize: size };
  // Rounding in labelSizeFor() could otherwise end just below the smallest size, where the label fits exactly
  return { text, fontSize: Math.max(minSize, Math.min(size, labelSizeFor(text, space))) };
}

/** The largest font size at which the label fits in the width, rounded down to 0.1px. The inverse of labelWidth() */
function labelSizeFor(label: string, width: number): number {
  return Math.floor(((width - label.length * LABEL_SPACING) / visualWidth(label)) * 10) / 10;
}

/**
 * Artwork. Spotify's guidelines do not allow cropping, overlays, or blurring. Images that are not square are fitted whole (meet), and only the corners are rounded.
 * https://developer.spotify.com/documentation/design
 */
function renderArt(dataUri: string | null, colors: Colors, idSuffix: string): string {
  const box = `x="${PADDING}" y="${PADDING}" width="${ART_SIZE}" height="${ART_SIZE}"`;
  if (!dataUri) {
    return `<rect ${box} rx="${ART_RADIUS}" ${colors.fill('placeholder')}/>
    <text x="${PADDING + ART_SIZE / 2}" y="${PADDING + ART_SIZE / 2 + 4}" font-size="12" ${colors.fill('sub')} text-anchor="middle" aria-hidden="true">${STRINGS.noArt}</text>`;
  }
  return `<defs><clipPath id="art-clip-${idSuffix}"><rect ${box} rx="${ART_RADIUS}"/></clipPath></defs>
    <image ${box} href="${escapeXml(dataUri)}" clip-path="url(#art-clip-${idSuffix})" preserveAspectRatio="xMidYMid meet"/>`;
}

function renderLabel(label: string, x: number, fill: string, size: number = LABEL_SIZE): string {
  return `<text lang="en" x="${x}" y="${LABEL_Y}" font-size="${size}" font-weight="600" letter-spacing="${LABEL_SPACING}" ${fill}>${escapeXml(label)}</text>`;
}

/**
 * Stacks the title (up to 2 lines), the artist (up to 2 lines if the title takes one), and the Spotify logo from top to bottom.
 * The badge of an explicit track follows the last line of the title.
 */
function renderTrack(titleLines: string[], artistLines: string[], explicit: boolean, colors: Colors): string {
  const firstY = LABEL_Y + 24;
  const parts = titleLines.map(
    (line, i) =>
      `<text x="${TEXT_X}" y="${firstY + i * TITLE_LINE_HEIGHT}" font-size="${TITLE_SIZE}" font-weight="700" ${colors.fill('fg')}>${escapeXml(line)}</text>`,
  );
  let lastY = firstY + (titleLines.length - 1) * TITLE_LINE_HEIGHT;
  if (explicit) {
    const end = TEXT_X + visualWidth(titleLines.at(-1) ?? '') * TITLE_SIZE;
    parts.push(renderExplicitBadge(end, lastY, TITLE_SIZE, colors.base));
  }
  artistLines.forEach((line, i) => {
    lastY += i === 0 ? 19 : ARTIST_LINE_HEIGHT;
    parts.push(
      `<text x="${TEXT_X}" y="${lastY}" font-size="${ARTIST_SIZE}" ${colors.fill('muted')}>${escapeXml(line)}</text>`,
    );
  });
  parts.push(renderSpotifyLogo(colors.base, `class="now-playing-logo" x="${TEXT_X}" y="${lastY + LOGO_GAP}"`));
  return parts.join('\n    ');
}

/**
 * Playing indicator. SMIL (<animate>) keeps moving despite the "reduce motion" setting of the OS, so animate with CSS.
 * Class and keyframes names have their own prefix, so that they do not collide with other SVGs inlined in the same document.
 */
function equalizerStyles(): string {
  const css = BARS.flatMap(({ animation, keyframes }, i) => [
    `.now-playing-eq-${i} { animation: now-playing-eq-${i} ${animation}; }`,
    `@keyframes now-playing-eq-${i} { ${keyframes} }`,
  ]);
  return `<style>
      .now-playing-eq rect { transform-box: fill-box; transform-origin: 50% 100%; }
      ${css.join('\n      ')}
      @media (prefers-reduced-motion: reduce) { .now-playing-eq rect { animation: none; transform: ${STILL}; } }
    </style>`;
}

/** The bars, next to the label */
function equalizer(x: number, colors: Colors): string {
  const bars = BARS.map(({ height }, i) => {
    const barX = x + i * (BAR_WIDTH + BAR_GAP);
    return `<rect class="now-playing-eq-${i}" x="${barX}" y="${LABEL_Y - height}" width="${BAR_WIDTH}" height="${height}" rx="${BAR_WIDTH / 2}"/>`;
  });
  return `<g ${colors.fill('accent').replace('class="', 'class="now-playing-eq ')}>
      ${bars.join('\n      ')}
    </g>`;
}
