/** now-playing カードの SVG（/badge.svg）。 */
import type { NowPlayingResponse, TrackSummary } from '../types/index.js';
import { THEMES, FONT_STACK, formatDateTimeJa, type Theme, type ThemeName } from './theme.js';
import { escapeXml, svgIdSuffix, wrapToWidth, truncateToWidth } from './text.js';
import { LOGO_HEIGHT, renderSpotifyLogo } from './spotifyLogo.js';
import { STRINGS } from './strings.js';

const WIDTH = 460;
const HEIGHT = 160;
const PAD = 18;
const ART_SIZE = 124;
const TEXT_X = PAD + ART_SIZE + 16;
const TEXT_WIDTH = WIDTH - TEXT_X - 20;
const LABEL_Y = 28;
export const ARTIST_SIZE = 12;

export interface CardInput {
  nowPlaying: NowPlayingResponse;
  /** ジャケットの data URI。null なら枠だけを描く */
  artDataUri: string | null;
  theme: ThemeName;
}

export function renderNowPlayingCard({ nowPlaying, artDataUri, theme: themeName }: CardInput): string {
  const { is_playing: playing, track, played_at: playedAt } = nowPlaying;
  if (!track) return renderMessageCard(STRINGS.nothingPlaying, STRINGS.idle, themeName);

  const theme = THEMES[themeName];
  // 同じページに複数のカードをインラインで置いても id が衝突しないよう、内容から決まる接尾辞を付ける
  const idSuffix = svgIdSuffix(themeName, track.id);
  const when = playedAt ? formatDateTimeJa(new Date(playedAt)) : '';
  const speech = playing ? STRINGS.speechPlaying : `${STRINGS.speechLastPlayed}${when && `（${when}）`}`;
  const label = playing
    ? `${equalizer(TEXT_X, LABEL_Y, theme.accent)}
    ${renderLabel(STRINGS.nowPlaying, TEXT_X + 20, theme.accent)}`
    : renderLabel(`${STRINGS.lastPlayed}${when && ` · ${when}`}`, TEXT_X, theme.muted);
  return renderFrame(
    `${speech}: ${trackCredit(track)}`,
    theme,
    `${renderArt(artDataUri, theme, idSuffix)}
    ${label}
    ${renderTrack(track, theme)}
    ${renderSpotifyLogo(themeName, `x="${TEXT_X}" y="${(PAD + ART_SIZE - LOGO_HEIGHT).toFixed(2)}"`)}`
  );
}

export function renderUnavailableCard(themeName: ThemeName): string {
  return renderMessageCard(STRINGS.unavailableLabel, STRINGS.unavailable, themeName);
}

/** 曲の無いカード。見出しと1行の文だけを描く。 */
function renderMessageCard(label: string, message: string, themeName: ThemeName): string {
  const theme = THEMES[themeName];
  return renderFrame(
    message,
    theme,
    `${renderLabel(label, PAD, theme.muted)}
    <text x="${PAD}" y="${LABEL_Y + 40}" font-size="17" font-weight="700" fill="${theme.muted}">${escapeXml(message)}</text>`
  );
}

/** 背景は塗らない（README の背景が透ける）。 */
function renderFrame(speech: string, theme: Theme, body: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" lang="ja" aria-label="${escapeXml(speech)}">
  <title>${escapeXml(speech)}</title>
  <rect x="0.5" y="0.5" width="${WIDTH - 1}" height="${HEIGHT - 1}" rx="12" fill="none" stroke="${theme.border}"/>
  <g font-family="${FONT_STACK}">
    ${body}
  </g>
</svg>
`;
}

/** 読み上げ用の「曲名 / アーティスト」。アーティストが空なら曲名だけにする。 */
function trackCredit(track: TrackSummary): string {
  return track.artist ? `${track.name} / ${track.artist}` : track.name;
}

/**
 * ジャケット。Spotify の決まりで、切り抜き・重ね・ぼかしはしない。正方形でない画像も全体を収め（meet）、角だけを丸める。
 * https://developer.spotify.com/documentation/design
 */
function renderArt(dataUri: string | null, theme: Theme, idSuffix: string): string {
  const box = `x="${PAD}" y="${PAD}" width="${ART_SIZE}" height="${ART_SIZE}"`;
  if (!dataUri) {
    return `<rect ${box} rx="8" fill="${theme.placeholder}"/>
    <text x="${PAD + ART_SIZE / 2}" y="${PAD + ART_SIZE / 2 + 5}" font-size="13" fill="${theme.sub}" text-anchor="middle" aria-hidden="true">${STRINGS.noArt}</text>`;
  }
  return `<defs><clipPath id="art-clip-${idSuffix}"><rect ${box} rx="8"/></clipPath></defs>
    <image ${box} href="${escapeXml(dataUri)}" clip-path="url(#art-clip-${idSuffix})" preserveAspectRatio="xMidYMid meet"/>`;
}

function renderLabel(label: string, x: number, color: string): string {
  return `<text x="${x}" y="${LABEL_Y}" font-size="12" font-weight="600" letter-spacing="1" fill="${color}">${escapeXml(label)}</text>`;
}

/** 曲名（2行まで）とアーティスト。2行でも、下のロゴとの間に決まりの余白（アイコンの高さの半分）が空く。 */
function renderTrack(track: TrackSummary, theme: Theme): string {
  const size = 17;
  const lineHeight = 21;
  const lines = wrapToWidth(track.name, TEXT_WIDTH / size, 2);
  const firstY = LABEL_Y + 28;
  const parts = lines.map(
    (line, i) =>
      `<text x="${TEXT_X}" y="${firstY + i * lineHeight}" font-size="${size}" font-weight="700" fill="${theme.fg}">${escapeXml(line)}</text>`
  );
  if (track.artist) {
    const artistY = firstY + (lines.length - 1) * lineHeight + 22;
    parts.push(
      `<text x="${TEXT_X}" y="${artistY}" font-size="${ARTIST_SIZE}" fill="${theme.muted}">${escapeXml(truncateToWidth(track.artist, TEXT_WIDTH / ARTIST_SIZE))}</text>`
    );
  }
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
function equalizer(x: number, baselineY: number, color: string): string {
  const css: string[] = [];
  const bars = EQ_BARS.map(({ dx, dur, heights }, i) => {
    const height = Math.max(...heights);
    const [from, mid] = heights.map((h) => (h / height).toFixed(3));
    css.push(
      `.now-playing-eq-${i} { animation: now-playing-eq-${i} ${dur} ease-in-out infinite; }`,
      `@keyframes now-playing-eq-${i} { 0%, 100% { transform: scaleY(${from}); } 50% { transform: scaleY(${mid}); } }`
    );
    return `<rect class="now-playing-eq-${i}" x="${x + dx}" y="${baselineY - height}" width="3" height="${height}" rx="1.5" fill="${color}"/>`;
  });

  return `<style>
      .now-playing-eq rect { transform-box: fill-box; transform-origin: 50% 100%; }
      ${css.join('\n      ')}
      @media (prefers-reduced-motion: reduce) { .now-playing-eq rect { animation: none; transform: scaleY(0.667); } }
    </style>
    <g class="now-playing-eq">
      ${bars.join('\n      ')}
    </g>`;
}
