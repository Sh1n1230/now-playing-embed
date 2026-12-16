/** SVG of the now-playing card (/badge.svg). */
import type { NowPlayingResponse } from '../types/index.js';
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
  LOGO_WIDTH,
  MAX_WIDTH,
  PADDING,
  TITLE_LINE_HEIGHT,
  TITLE_SIZE,
} from './layout.js';
import { THEMES, FONT_STACK, type Theme, type ThemeName, type ThemeOption } from './theme.js';
import { escapeXml, svgIdSuffix, visualWidth, wrapToWidth } from './text.js';
import { LOGO_COLORS, renderSpotifyLogo } from './spotifyLogo.js';
import { STRINGS } from './strings.js';

const HEIGHT = PADDING + ART_SIZE + PADDING;
const TEXT_X = PADDING + ART_SIZE + ART_GAP;
const TEXT_WIDTH = MAX_WIDTH - TEXT_X - PADDING;
// SVG places text by its baseline, so these have no counterpart in the CSS of the HTML card
const LABEL_Y = 24;
const ARTIST_LINE_HEIGHT = 15;
/** Lines of the title and the artist together. The height of the card is fixed, and more would push the logo into the bottom padding */
const MAX_TEXT_LINES = 3;
/** From the baseline of the last text line to the top of the logo. Wider than the required clear space (half the height of the icon, about 11px) */
const LOGO_GAP = 16;

export interface CardInput {
  nowPlaying: NowPlayingResponse;
  /** Data URI of the artwork. If null, only a placeholder is drawn */
  artDataUri: string | null;
  theme: ThemeOption;
  /** IANA name of the time zone for the time of the last played track */
  timeZone: string;
}

export function renderNowPlayingCard({ nowPlaying, artDataUri, theme: option, timeZone }: CardInput): string {
  const content = describeCard(nowPlaying, timeZone);
  const { playing, label, when, track } = content;
  if (!track) return renderMessageCard(content, option);

  const colors = new Colors(option);
  // Add a suffix derived from the content, so that ids do not collide when several cards are inlined in one page
  const idSuffix = svgIdSuffix(option, track.id);
  const labelText = label + (when && LABEL_SEPARATOR + when);
  const labelOffset = playing ? BARS_WIDTH + BARS_TO_LABEL : 0;
  const titleLines = wrapToWidth(track.name, TEXT_WIDTH / TITLE_SIZE, 2);
  const artistLines = wrapToWidth(track.artist, TEXT_WIDTH / ARTIST_SIZE, MAX_TEXT_LINES - titleLines.length);
  const textWidth = Math.max(
    labelOffset + labelWidth(labelText),
    ...titleLines.map((line) => visualWidth(line) * TITLE_SIZE),
    ...artistLines.map((line) => visualWidth(line) * ARTIST_SIZE),
    LOGO_WIDTH,
  );
  return renderFrame(
    content.speech,
    { width: TEXT_X + textWidth + PADDING, height: HEIGHT },
    colors,
    `${renderArt(artDataUri, colors, idSuffix)}
    ${playing ? equalizer(TEXT_X, LABEL_Y, colors) : ''}
    ${renderLabel(labelText, TEXT_X + labelOffset, colors.fill(playing ? 'accent' : 'muted'))}
    ${renderTrack(titleLines, artistLines, colors)}`,
  );
}

export function renderUnavailableCard(option: ThemeOption): string {
  return renderMessageCard(describeCard(null), option);
}

/** Card without a track. Only a label and one line of text. */
function renderMessageCard({ label, message, speech }: CardContent, option: ThemeOption): string {
  const colors = new Colors(option);
  const textWidth = Math.max(labelWidth(label), visualWidth(message) * TITLE_SIZE);
  return renderFrame(
    speech,
    { width: PADDING + textWidth + PADDING, height: LABEL_Y + 42 },
    colors,
    `${renderLabel(label, PADDING, colors.fill('muted'))}
    <text x="${PADDING}" y="${LABEL_Y + 25}" font-size="${TITLE_SIZE}" font-weight="700" ${colors.fill('muted')}>${escapeXml(message)}</text>`,
    'en',
  );
}

/**
 * Paint the background too. The background of the host page is unknown, and without one the text can become unreadable
 * (for example when the GitHub theme differs from the OS setting).
 *
 * @param lang Language of speech. Empty means unknown, as with the name of a track in it
 */
function renderFrame(
  speech: string,
  size: { width: number; height: number },
  colors: Colors,
  body: string,
  lang = '',
): string {
  const width = Math.min(Math.ceil(size.width), MAX_WIDTH);
  const { height } = size;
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
  }</style>`;
  }
}

/** Width of the label (px), including letter spacing. */
function labelWidth(label: string): number {
  return visualWidth(label) * LABEL_SIZE + label.length * LABEL_SPACING;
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

function renderLabel(label: string, x: number, fill: string): string {
  return `<text lang="en" x="${x}" y="${LABEL_Y}" font-size="${LABEL_SIZE}" font-weight="600" letter-spacing="${LABEL_SPACING}" ${fill}>${escapeXml(label)}</text>`;
}

/** Stacks the title (up to 2 lines), the artist (up to 2 lines if the title takes one), and the Spotify logo from top to bottom. */
function renderTrack(titleLines: string[], artistLines: string[], colors: Colors): string {
  const firstY = LABEL_Y + 24;
  const parts = titleLines.map(
    (line, i) =>
      `<text x="${TEXT_X}" y="${firstY + i * TITLE_LINE_HEIGHT}" font-size="${TITLE_SIZE}" font-weight="700" ${colors.fill('fg')}>${escapeXml(line)}</text>`,
  );
  let lastY = firstY + (titleLines.length - 1) * TITLE_LINE_HEIGHT;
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
function equalizer(x: number, baselineY: number, colors: Colors): string {
  const css: string[] = [];
  const bars = BARS.map(({ height, animation, keyframes }, i) => {
    css.push(
      `.now-playing-eq-${i} { animation: now-playing-eq-${i} ${animation}; }`,
      `@keyframes now-playing-eq-${i} { ${keyframes} }`,
    );
    const barX = x + i * (BAR_WIDTH + BAR_GAP);
    return `<rect class="now-playing-eq-${i}" x="${barX}" y="${baselineY - height}" width="${BAR_WIDTH}" height="${height}" rx="${BAR_WIDTH / 2}"/>`;
  });

  return `<style>
      .now-playing-eq rect { transform-box: fill-box; transform-origin: 50% 100%; }
      ${css.join('\n      ')}
      @media (prefers-reduced-motion: reduce) { .now-playing-eq rect { animation: none; transform: ${STILL}; } }
    </style>
    <g ${colors.fill('accent').replace('class="', 'class="now-playing-eq ')}>
      ${bars.join('\n      ')}
    </g>`;
}
