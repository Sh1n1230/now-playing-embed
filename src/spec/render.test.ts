/** SVG のカードの描画と、SVG に焼き込む画像の境界。 */
import { describe, expect, it } from 'vitest';
import { JSDOM } from 'jsdom';

import { ARTIST_SIZE, MAX_WIDTH, renderNowPlayingCard, renderUnavailableCard, type CardInput } from '../render/card.js';
import { albumArtAtSize, fetchImageDataUri } from '../render/image.js';
import { escapeXml, truncateToWidth, visualWidth, wrapToWidth } from '../render/text.js';
import { LOGO_HEIGHT, LOGO_WIDTH } from '../render/spotifyLogo.js';
import { THEMES, formatDateTimeJa } from '../render/theme.js';
import { ART_300, ART_640, aNowPlaying, aTrack, callsTo, respondTo, respondWith } from './support.js';

/** 描いた SVG を XML として読む。壊れていれば例外になる。 */
function render(input: Partial<CardInput> = {}) {
  const svg = renderNowPlayingCard({ nowPlaying: aNowPlaying(), artDataUri: null, theme: 'dark', ...input });
  return { svg, root: new JSDOM(svg, { contentType: 'image/svg+xml' }).window.document.documentElement };
}

describe('SVG のカード', () => {
  it('曲名とアーティストを描き、読み上げにも入れる', () => {
    const { root } = render();
    expect(root.textContent).toContain('NOW PLAYING');
    expect(root.getAttribute('aria-label')).toBe('再生中: Midnight Drive / Neon District');
    expect(root.getAttribute('lang')).toBe('ja');
  });

  it('曲名に XML の特殊文字や制御文字があっても壊れない', () => {
    const name = '<script>&"\'\u0000￾';
    const { root } = render({ nowPlaying: aNowPlaying({ track: aTrack({ name }) }) });
    expect(root.querySelector('script')).toBeNull();
    expect(root.getAttribute('aria-label')).toContain('<script>&"\'');
  });

  it('長い曲名は2行で折って省略し、アーティストをその下に置く', () => {
    const y = (name: string) => {
      const { root } = render({ nowPlaying: aNowPlaying({ track: aTrack({ name }) }) });
      const texts = [...root.querySelectorAll('text')];
      return {
        lines: texts.filter((text) => text.getAttribute('font-size') === '17').length,
        artist: Number(texts.at(-1)?.getAttribute('y')),
      };
    };
    const short = y('短い曲名');
    const long = y('とても長い曲名'.repeat(20));
    expect(short.lines).toBe(1);
    expect(long.lines).toBe(2);
    expect(long.artist).toBeGreaterThan(short.artist);
  });

  it('アーティストが空なら、行を描かず「曲名 / 」でも終わらせない', () => {
    const { root } = render({ nowPlaying: aNowPlaying({ track: aTrack({ artist: '' }) }) });
    expect(root.getAttribute('aria-label')).toBe('再生中: Midnight Drive');
    expect(root.querySelectorAll('text')).toHaveLength(render().root.querySelectorAll('text').length - 1);
  });

  it.each([
    ['dark', '#fff'],
    ['light', '#000'],
  ] as const)('%s のカードには、Spotify のロゴを %s で添える', (theme, color) => {
    const logo = render({ theme }).root.querySelector('svg');
    expect(logo?.getAttribute('fill')).toBe(color);
  });

  it('ロゴは 70px 以上で、曲名が2行でも、上にアイコンの高さの半分以上の余白が空く', () => {
    expect(LOGO_WIDTH).toBeGreaterThanOrEqual(70);
    const { root } = render({ nowPlaying: aNowPlaying({ track: aTrack({ name: 'とても長い曲名'.repeat(20) }) }) });
    const artistY = Number([...root.querySelectorAll('text')].at(-1)?.getAttribute('y'));
    const descent = ARTIST_SIZE * 0.3;
    expect(Number(root.querySelector('svg')?.getAttribute('y')) - artistY - descent).toBeGreaterThanOrEqual(LOGO_HEIGHT / 2);
  });

  it('ロゴは文字のすぐ下に続け、カードの下の余白にはみ出さない', () => {
    const layout = (name: string) => {
      const { root } = render({ nowPlaying: aNowPlaying({ track: aTrack({ name }) }) });
      const logoY = Number(root.querySelector('svg')?.getAttribute('y'));
      const artistY = Number([...root.querySelectorAll('text')].at(-1)?.getAttribute('y'));
      return { gap: logoY - artistY, bottom: Number(root.getAttribute('height')) - (logoY + LOGO_HEIGHT) };
    };
    const short = layout('短い曲名');
    const long = layout('とても長い曲名'.repeat(20));
    expect(short.gap).toBe(long.gap);
    expect(long.bottom).toBeGreaterThanOrEqual(LOGO_HEIGHT / 2);
  });

  it('ジャケットは切り抜かない（正方形でなくても全体を収める）', () => {
    const { root } = render({ artDataUri: 'data:image/jpeg;base64,AQID' });
    expect(root.querySelector('image')?.getAttribute('preserveAspectRatio')).toBe('xMidYMid meet');
  });

  it('再生中の動きは、OS の「視差効果を減らす」で止まる', () => {
    const { svg } = render();
    expect(svg).toContain('@media (prefers-reduced-motion: reduce) { .now-playing-eq rect { animation: none;');
    expect(svg).not.toContain('<animate');
  });

  it('2つのテーマのカードを同じページに並べても、id が重ならない', () => {
    const id = (theme: 'dark' | 'light') =>
      render({ theme, artDataUri: 'data:image/jpeg;base64,AQID' }).root.querySelector('clipPath')?.id;
    expect(id('dark')).not.toBe(id('light'));
  });

  it('背景を塗る（貼り付け先の背景に文字が紛れないように）', () => {
    for (const theme of ['dark', 'light'] as const) {
      expect(render({ theme }).root.querySelector('rect')?.getAttribute('fill')).toBe(THEMES[theme].bg);
    }
  });

  it('auto は、見る人の設定がライトのときに、背景・文字・ロゴの色をまとめて差し替える', () => {
    const { svg } = render({ theme: 'auto' });
    expect(svg).toContain('@media (prefers-color-scheme: light)');
    for (const role of ['bg', 'fg', 'muted', 'accent'] as const) {
      expect(svg).toContain(`.now-playing-auto .now-playing-${role} { fill: ${THEMES.light[role]}; }`);
    }
    expect(svg).toContain('.now-playing-auto .now-playing-logo { fill: #000; }');
    expect(render({ theme: 'dark' }).svg).not.toContain('prefers-color-scheme');
  });

  it('幅は中身に合わせて縮み、上限を超えない', () => {
    const width = (name: string) =>
      Number(render({ nowPlaying: aNowPlaying({ track: aTrack({ name }) }) }).root.getAttribute('width'));
    expect(width('短い曲名')).toBeLessThan(320);
    expect(width('とても長い曲名'.repeat(20))).toBeLessThanOrEqual(MAX_WIDTH);
    expect(width('とても長い曲名'.repeat(20))).toBeGreaterThan(width('短い曲名'));
  });

  it('曲が無いとき・取得できないときは、文だけを出す', () => {
    const { root } = render({ nowPlaying: aNowPlaying({ is_playing: false, track: null }) });
    expect(root.textContent).toContain('再生していません');
    expect(root.querySelector('image, style, svg')).toBeNull();
    expect(renderUnavailableCard('light')).toContain('取得できませんでした');
  });
});

describe('文字の折り返し（<text> は自動で折り返さない）', () => {
  it('語の区切りで折り、収まらない長い語は文字単位で割る', () => {
    expect(wrapToWidth('hello world again', 7, 3)).toEqual(['hello world', 'again']);
    for (const line of wrapToWidth('a'.repeat(100), 10, 2)) expect(visualWidth(line)).toBeLessThanOrEqual(10);
  });

  it('省略するときは幅に収め、省略記号の前に空白を残さない', () => {
    const text = truncateToWidth('あいうえお かきくけこ', 6.5);
    expect(visualWidth(text)).toBeLessThanOrEqual(6.5);
    expect(text).toMatch(/\S…$/);
  });

  it('XML で表せない孤立サロゲートは落とす', () => {
    expect(escapeXml('a\uD800b')).toBe('ab');
  });
});

describe('色', () => {
  const luminance = (hex: string) => {
    const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
      const value = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
      return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a: string, b: string) => {
    const [low = 0, high = 0] = [luminance(a), luminance(b)].sort((x, y) => x - y);
    return (high + 0.05) / (low + 0.05);
  };

  it.each(Object.entries(THEMES))('%s の文字は背景に対して 4.5:1 以上', (_name, theme) => {
    for (const color of [theme.fg, theme.muted, theme.accent]) expect(contrast(color, theme.bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(theme.sub, theme.placeholder)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('日時', () => {
  it.each([
    ['2026-09-21T12:04:00Z', '9/21 21:04'],
    ['2026-09-20T15:00:00Z', '9/21 00:00'],
    ['2025-12-31T14:59:00Z', '2025/12/31 23:59'],
  ])('%s は日本時間で %s（年は違うときだけ）', (iso, expected) => {
    expect(formatDateTimeJa(new Date(iso), new Date('2026-09-21T12:00:00Z'))).toBe(expected);
  });
});

describe('SVG に焼き込む画像は、Spotify の CDN の小さい画像だけ', () => {
  const image = (headers: Record<string, string> = {}, body: BodyInit = new Uint8Array([1, 2, 3])) =>
    new Response(body, { headers: { 'content-type': 'image/jpeg', ...headers } });

  it('サイズは URL の差し替えで選ぶ。知らない形はそのまま', () => {
    expect(albumArtAtSize(ART_640, 300)).toBe(ART_300);
    expect(albumArtAtSize('https://i.scdn.co/image/other', 300)).toBe('https://i.scdn.co/image/other');
  });

  it('https の *.scdn.co の画像は data URI になる', async () => {
    expect(await fetchImageDataUri(ART_300)).toBe('data:image/jpeg;base64,AQID');
  });

  it.each(['http://i.scdn.co/a', 'https://scdn.co.evil.example/a', 'https://evil.example/a', 'not a url'])(
    '%s は取りに行かない',
    async (url) => {
      respondWith(() => image());
      expect(await fetchImageDataUri(url)).toBeNull();
      expect(callsTo('')).toHaveLength(0);
    }
  );

  it.each([
    ['SVG', () => image({ 'content-type': 'image/svg+xml' })],
    ['空の本文', () => image({}, '')],
    ['上限を超える Content-Length', () => image({ 'content-length': String(512 * 1024 + 1) })],
    ['上限を超える本文', () => image({}, new Uint8Array(512 * 1024 + 1))],
    ['許可しないホストへのリダイレクト', () => new Response(null, { status: 302, headers: { location: 'https://evil.example/' } })],
  ])('%s は使わない', async (_name, respond) => {
    respondTo('i.scdn.co', respond);
    expect(await fetchImageDataUri(ART_300)).toBeNull();
    expect(callsTo('evil.example')).toHaveLength(0);
  });
});
