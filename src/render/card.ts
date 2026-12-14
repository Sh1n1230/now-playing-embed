/** SVG of the now-playing card (/badge.svg). */
import type { NowPlayingResponse, TrackSummary } from '../types/index.js';
import { THEMES, FONT_STACK, formatDateTime, type Theme, type ThemeName, type ThemeOption } from './theme.js';
import { escapeXml, svgIdSuffix, visualWidth, wrapToWidth, truncateToWidth } from './text.js';
import { LOGO_COLORS, LOGO_WIDTH, renderSpotifyLogo } from './spotifyLogo.js';
import { STRINGS } from './strings.js';

/** The card shrinks to fit its content (a short title leaves no empty space on the right) and never gets wider than this. */
export const MAX_WIDTH = 460;
// Padding and artwork size are the same as in the embed.js card
const PAD = 14;
const ART_SIZE = 112;
const HEIGHT = PAD + ART_SIZE + PAD;
const TEXT_X = PAD + ART_SIZE + 16;
const TEXT_WIDTH = MAX_WIDTH - TEXT_X - PAD;
const LABEL_Y = 24;
const LABEL_SIZE = 12;
const LABEL_SPACING = 1;
const TITLE_SIZE = 17;
export const ARTIST_SIZE = 12;
/** Width of the three bars to the left of "NOW PLAYING", including the gap to their right */
const EQ_WIDTH = 20;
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
  const { is_playing: playing, track, played_at: playedAt } = nowPlaying;
  if (!track) return renderMessageCard(STRINGS.nothingPlaying, STRINGS.idle, option);

  const colors = new Colors(option);
  // Add a suffix derived from the content, so that ids do not collide when several cards are inlined in one page
  const idSuffix = svgIdSuffix(option, track.id);
  const when = playedAt ? formatDateTime(new Date(playedAt), timeZone) : '';
  const speech = playing ? STRINGS.speechPlaying : `${STRINGS.speechLastPlayed}${when && ` (${when})`}`;
  const labelText = playing ? STRINGS.nowPlaying : `${STRINGS.lastPlayed}${when && ` · ${when}`}`;
  const labelOffset = playing ? EQ_WIDTH : 0;
  const titleLines = wrapToWidth(track.name, TEXT_WIDTH / TITLE_SIZE, 2);
  const artist = truncateToWidth(track.artist, TEXT_WIDTH / ARTIST_SIZE);
  const textWidth = Math.max(
    labelOffset + labelWidth(labelText),
    ...titleLines.map((line) => visualWidth(line) * TITLE_SIZE),
    visualWidth(artist) * ARTIST_SIZE,
    LOGO_WIDTH
  );
  return renderFrame(
    `${speech}: ${trackCredit(track)}`,
    { width: TEXT_X + textWidth + PAD, height: HEIGHT },
    colors,
    `${renderArt(artDataUri, colors, idSuffix)}
    ${playing ? equalizer(TEXT_X, LABEL_Y, colors) : ''}
    ${renderLabel(labelText, TEXT_X + labelOffset, colors.fill(playing ? 'accent' : 'muted'))}
    ${renderTrack(titleLines, artist, colors)}`
  );
}

export function renderUnavailableCard(option: ThemeOption): string {
  return renderMessageCard(STRINGS.unavailableLabel, STRINGS.unavailable, option);
}

/** Card without a track. Only a label and one line of text. */
function renderMessageCard(label: string, message: string, option: ThemeOption): string {
  const colors = new Colors(option);
  const textWidth = Math.max(labelWidth(label), visualWidth(message) * TITLE_SIZE);
  return renderFrame(
    message,
    { width: PAD + textWidth + PAD, height: LABEL_Y + 42 },
    colors,
    `${renderLabel(label, PAD, colors.fill('muted'))}
    <text x="${PAD}" y="${LABEL_Y + 25}" font-size="${TITLE_SIZE}" font-weight="700" ${colors.fill('muted')}>${escapeXml(message)}</text>`
  );
}

/**
 * Paint the background too. The background of the host page is unknown, and without one the text can become unreadable
 * (for example when the GitHub theme differs from the OS setting).
 */
function renderFrame(speech: string, size: { width: number; height: number }, colors: Colors, body: string): string {
  const width = Math.min(Math.ceil(size.width), MAX_WIDTH);
  const { height } = size;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" lang="en" aria-label="${escapeXml(speech)}"${colors.rootClass}>
  <title>${escapeXml(speech)}</title>${colors.style}
  <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="12" ${colors.fill('bg')} stroke="${colors.value('border')}"/>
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
      (role) => `.now-playing-auto .now-playing-${role} { fill: ${light[role]}; }`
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

/** "Title by Artist" for screen readers. Only the title if there is no artist. */
function trackCredit(track: TrackSummary): string {
  return track.artist ? `${track.name} by ${track.artist}` : track.name;
}

/**
 * Artwork. Spotify's guidelines do not allow cropping, overlays, or blurring. Images that are not square are fitted whole (meet), and only the corners are rounded.
 * https://developer.spotify.com/documentation/design
 */
function renderArt(dataUri: string | null, colors: Colors, idSuffix: string): string {
  const box = `x="${PAD}" y="${PAD}" width="${ART_SIZE}" height="${ART_SIZE}"`;
  if (!dataUri) {
    return `<rect ${box} rx="8" ${colors.fill('placeholder')}/>
    <text x="${PAD + ART_SIZE / 2}" y="${PAD + ART_SIZE / 2 + 4}" font-size="12" ${colors.fill('sub')} text-anchor="middle" aria-hidden="true">${STRINGS.noArt}</text>`;
  }
  return `<defs><clipPath id="art-clip-${idSuffix}"><rect ${box} rx="8"/></clipPath></defs>
    <image ${box} href="${escapeXml(dataUri)}" clip-path="url(#art-clip-${idSuffix})" preserveAspectRatio="xMidYMid meet"/>`;
}

function renderLabel(label: string, x: number, fill: string): string {
  return `<text x="${x}" y="${LABEL_Y}" font-size="${LABEL_SIZE}" font-weight="600" letter-spacing="${LABEL_SPACING}" ${fill}>${escapeXml(label)}</text>`;
}

/** Stacks the title (up to 2 lines), the artist, and the Spotify logo from top to bottom. */
function renderTrack(titleLines: string[], artist: string, colors: Colors): string {
  const lineHeight = 21;
  const firstY = LABEL_Y + 24;
  const parts = titleLines.map(
    (line, i) =>
      `<text x="${TEXT_X}" y="${firstY + i * lineHeight}" font-size="${TITLE_SIZE}" font-weight="700" ${colors.fill('fg')}>${escapeXml(line)}</text>`
  );
  let lastY = firstY + (titleLines.length - 1) * lineHeight;
  if (artist) {
    lastY += 19;
    parts.push(`<text x="${TEXT_X}" y="${lastY}" font-size="${ARTIST_SIZE}" ${colors.fill('muted')}>${escapeXml(artist)}</text>`);
  }
  parts.push(renderSpotifyLogo(colors.base, `class="now-playing-logo" x="${TEXT_X}" y="${lastY + LOGO_GAP}"`));
  return parts.join('\n    ');
}

/** The three bars of the playing indicator. Heights are [start, middle]. embed.js moves the same way (a spec checks that they match). */
export const EQ_BARS = [
  { dx: 0, dur: '0.9s', heights: [4, 12] },
  { dx: 5.5, dur: '1.25s', heights: [11, 4] },
  { dx: 11, dur: '0.75s', heights: [6, 13] },
] as const;

/**
 * Playing indicator. SMIL (<animate>) keeps moving despite the "reduce motion" setting of the OS, so animate with CSS.
 * Class and keyframes names have their own prefix, so that they do not collide with other SVGs inlined in the same document.
 */
function equalizer(x: number, baselineY: number, colors: Colors): string {
  const css: string[] = [];
  const bars = EQ_BARS.map(({ dx, dur, heights }, i) => {
    const height = Math.max(...heights);
    const [from, mid] = heights.map((h) => (h / height).toFixed(3));
    css.push(
      `.now-playing-eq-${i} { animation: now-playing-eq-${i} ${dur} ease-in-out infinite; }`,
      `@keyframes now-playing-eq-${i} { 0%, 100% { transform: scaleY(${from}); } 50% { transform: scaleY(${mid}); } }`
    );
    return `<rect class="now-playing-eq-${i}" x="${x + dx}" y="${baselineY - height}" width="3" height="${height}" rx="1.5"/>`;
  });

  return `<style>
      .now-playing-eq rect { transform-box: fill-box; transform-origin: 50% 100%; }
      ${css.join('\n      ')}
      @media (prefers-reduced-motion: reduce) { .now-playing-eq rect { animation: none; transform: scaleY(0.667); } }
    </style>
    <g ${colors.fill('accent').replace('class="', 'class="now-playing-eq ')}>
      ${bars.join('\n      ')}
    </g>`;
}
