/** now-playing カードの SVG（/badge.svg）。 */
import type { NowPlayingResponse, TrackSummary } from '../types/index.js';
import { THEMES, FONT_STACK, formatDateTimeJa, type Theme, type ThemeName, type ThemeOption } from './theme.js';
import { escapeXml, svgIdSuffix, visualWidth, wrapToWidth, truncateToWidth } from './text.js';
import { LOGO_COLORS, LOGO_WIDTH, renderSpotifyLogo } from './spotifyLogo.js';
import { STRINGS } from './strings.js';

/** 幅は中身に合わせて縮める（短い曲名のときに右側を空けない）。これより広くはしない。 */
export const MAX_WIDTH = 460;
// 余白とジャケットの大きさは embed.js のカードと同じ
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
/** 「NOW PLAYING」の左に置く3本のバーの幅と、その右の間隔 */
const EQ_WIDTH = 20;
/** 最後の文字の行のベースラインから、ロゴの上端まで。決まりの余白（アイコンの高さの半分、約 11px）より広く取る */
const LOGO_GAP = 16;

export interface CardInput {
  nowPlaying: NowPlayingResponse;
  /** ジャケットの data URI。null なら枠だけを描く */
  artDataUri: string | null;
  theme: ThemeOption;
}

export function renderNowPlayingCard({ nowPlaying, artDataUri, theme: option }: CardInput): string {
  const { is_playing: playing, track, played_at: playedAt } = nowPlaying;
  if (!track) return renderMessageCard(STRINGS.nothingPlaying, STRINGS.idle, option);

  const colors = new Colors(option);
  // 同じページに複数のカードをインラインで置いても id が衝突しないよう、内容から決まる接尾辞を付ける
  const idSuffix = svgIdSuffix(option, track.id);
  const when = playedAt ? formatDateTimeJa(new Date(playedAt)) : '';
  const speech = playing ? STRINGS.speechPlaying : `${STRINGS.speechLastPlayed}${when && `（${when}）`}`;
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

/** 曲の無いカード。見出しと1行の文だけを描く。 */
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
 * 背景も塗る。貼り付け先の背景の色は分からないので、塗らないと文字が背景に紛れて読めないことがある
 * （GitHub の表示のテーマと OS の設定が違うときなど）。
 */
function renderFrame(speech: string, size: { width: number; height: number }, colors: Colors, body: string): string {
  const width = Math.min(Math.ceil(size.width), MAX_WIDTH);
  const { height } = size;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" lang="ja" aria-label="${escapeXml(speech)}"${colors.rootClass}>
  <title>${escapeXml(speech)}</title>${colors.style}
  <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="12" ${colors.fill('bg')} stroke="${colors.value('border')}"/>
  <g font-family="${FONT_STACK}">
    ${body}
  </g>
</svg>
`;
}

/**
 * 図形に付ける色。auto では、ダークの色を属性に書き、見る人の設定がライトのときだけ CSS で差し替える。
 * CSS を読まない表示先でも、背景と文字の組み合わせはそろう。
 */
class Colors {
  /** 属性に書く色のテーマ */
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

  /** 同じページにインラインで置いた、テーマを固定したカードには影響させない。 */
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

/** 見出しの幅（px）。字間の分も足す。 */
function labelWidth(label: string): number {
  return visualWidth(label) * LABEL_SIZE + label.length * LABEL_SPACING;
}

/** 読み上げ用の「曲名 / アーティスト」。アーティストが空なら曲名だけにする。 */
function trackCredit(track: TrackSummary): string {
  return track.artist ? `${track.name} / ${track.artist}` : track.name;
}

/**
 * ジャケット。Spotify の決まりで、切り抜き・重ね・ぼかしはしない。正方形でない画像も全体を収め（meet）、角だけを丸める。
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

/** 曲名（2行まで）、アーティスト、Spotify のロゴを、上から続けて置く。 */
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

/** 再生中インジケータの3本のバー。高さは [始め, 中間]。embed.js も同じ動き（一致は spec で確かめている）。 */
export const EQ_BARS = [
  { dx: 0, dur: '0.9s', heights: [4, 12] },
  { dx: 5.5, dur: '1.25s', heights: [11, 4] },
  { dx: 11, dur: '0.75s', heights: [6, 13] },
] as const;

/**
 * 再生中インジケータ。SMIL（<animate>）は OS の「視差効果を減らす」を無視して動き続けるので、CSS で動かす。
 * 同じ文書にインラインで入る他の SVG と衝突しないよう、クラス名と keyframes 名に固有の接頭辞を付ける。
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
