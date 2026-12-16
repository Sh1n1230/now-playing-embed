/** Drawing of the SVG card, and the boundary for images embedded in it. */
import { describe, expect, it } from 'vitest';
import { JSDOM } from 'jsdom';

import { renderNowPlayingCard, renderUnavailableCard, type CardInput } from '../render/card.js';
import { formatDateTime } from '../render/dateTime.js';
import { fetchImageDataUri } from '../render/image.js';
import { escapeXml, truncateToWidth, visualWidth, wrapToWidth } from '../render/text.js';
import { ARTIST_SIZE, ART_GAP, ART_SIZE, LOGO_WIDTH, MAX_WIDTH, PADDING } from '../render/layout.js';
import { LOGO_HEIGHT } from '../render/spotifyLogo.js';
import { THEMES } from '../render/theme.js';
import { ART_300, aNowPlaying, aTrack, callsTo, logged, respondTo, respondWith } from './support.js';

/** Titles in Japanese, because full-width characters take the most space and break between any two characters. */
const SHORT_TITLE = '短い曲名';
const LONG_TITLE = 'とても長い曲名'.repeat(20);

/** Parses the drawn SVG as XML. Throws if it is malformed. */
function render(input: Partial<CardInput> = {}) {
  const svg = renderNowPlayingCard({
    nowPlaying: aNowPlaying(),
    artDataUri: null,
    theme: 'dark',
    timeZone: 'UTC',
    ...input,
  });
  return { svg, root: new JSDOM(svg, { contentType: 'image/svg+xml' }).window.document.documentElement };
}

describe('SVG card', () => {
  it('draws the title and artist, and includes them for screen readers', () => {
    const { root } = render();
    expect(root.textContent).toContain('NOW PLAYING');
    expect(root.getAttribute('aria-label')).toBe('Now playing: Midnight Drive by Neon District');
  });

  it('marks only fixed text as English, because the language of track and artist names is unknown', () => {
    const { root } = render();
    expect(root.getAttribute('lang')).toBe('');
    const english = [...root.querySelectorAll('text[lang="en"]')].map((text) => text.textContent);
    expect(english).toEqual(['NOW PLAYING']);
    expect(renderUnavailableCard('dark')).toMatch(/^<svg [^>]*lang="en"/);
  });

  it('survives XML special characters and control characters in the title', () => {
    const name = '<script>&"\'\u0000￾';
    const { root } = render({ nowPlaying: aNowPlaying({ track: aTrack({ name }) }) });
    expect(root.querySelector('script')).toBeNull();
    expect(root.getAttribute('aria-label')).toContain('<script>&"\'');
  });

  it('wraps a long title to 2 lines, truncates it, and puts the artist below', () => {
    const y = (name: string) => {
      const { root } = render({ nowPlaying: aNowPlaying({ track: aTrack({ name }) }) });
      const texts = [...root.querySelectorAll('text')];
      return {
        lines: texts.filter((text) => text.getAttribute('font-size') === '17').length,
        artist: Number(texts.at(-1)?.getAttribute('y')),
      };
    };
    const short = y(SHORT_TITLE);
    const long = y(LONG_TITLE);
    expect(short.lines).toBe(1);
    expect(long.lines).toBe(2);
    expect(long.artist).toBeGreaterThan(short.artist);
  });

  it('draws no line for a missing artist, and does not end the label with "by"', () => {
    const { root } = render({ nowPlaying: aNowPlaying({ track: aTrack({ artist: '' }) }) });
    expect(root.getAttribute('aria-label')).toBe('Now playing: Midnight Drive');
    expect(root.querySelectorAll('text')).toHaveLength(render().root.querySelectorAll('text').length - 1);
  });

  it.each([
    ['dark', '#fff'],
    ['light', '#000'],
  ] as const)('puts the Spotify logo on the %s card in %s', (theme, color) => {
    const logo = render({ theme }).root.querySelector('svg');
    expect(logo?.getAttribute('fill')).toBe(color);
  });

  it('draws the logo at 70px or more, with clear space above of at least half the icon height, even for 2-line titles', () => {
    expect(LOGO_WIDTH).toBeGreaterThanOrEqual(70);
    const { root } = render({ nowPlaying: aNowPlaying({ track: aTrack({ name: LONG_TITLE }) }) });
    const artistY = Number([...root.querySelectorAll('text')].at(-1)?.getAttribute('y'));
    const descent = ARTIST_SIZE * 0.3;
    expect(Number(root.querySelector('svg')?.getAttribute('y')) - artistY - descent).toBeGreaterThanOrEqual(
      LOGO_HEIGHT / 2,
    );
  });

  it('wraps a long artist onto a second line only if the title takes one, without making the card taller', () => {
    const artist = 'とても長いアーティスト名'.repeat(10);
    const card = (name: string) => {
      const { root } = render({ nowPlaying: aNowPlaying({ track: aTrack({ name, artist }) }) });
      const lines = [...root.querySelectorAll(`text[font-size="${ARTIST_SIZE}"]:not([lang], [aria-hidden])`)];
      const logoBottom = Number(root.querySelector('svg')?.getAttribute('y')) + LOGO_HEIGHT;
      return { lines: lines.map((line) => line.textContent), height: root.getAttribute('height'), logoBottom };
    };
    const short = card(SHORT_TITLE);
    const long = card(LONG_TITLE);
    expect(short.lines).toHaveLength(2);
    expect(short.lines.at(-1)).toMatch(/…$/);
    expect(long.lines).toHaveLength(1);
    expect(short.height).toBe(long.height);
    expect(Number(short.height) - short.logoBottom).toBeGreaterThanOrEqual(LOGO_HEIGHT / 2);
  });

  it('places the logo right below the text, inside the bottom padding of the card', () => {
    const layout = (name: string) => {
      const { root } = render({ nowPlaying: aNowPlaying({ track: aTrack({ name }) }) });
      const logoY = Number(root.querySelector('svg')?.getAttribute('y'));
      const artistY = Number([...root.querySelectorAll('text')].at(-1)?.getAttribute('y'));
      return { gap: logoY - artistY, bottom: Number(root.getAttribute('height')) - (logoY + LOGO_HEIGHT) };
    };
    const short = layout(SHORT_TITLE);
    const long = layout(LONG_TITLE);
    expect(short.gap).toBe(long.gap);
    expect(long.bottom).toBeGreaterThanOrEqual(LOGO_HEIGHT / 2);
  });

  it('does not crop the artwork (fits it whole even if it is not square)', () => {
    const { root } = render({ artDataUri: 'data:image/jpeg;base64,AQID' });
    expect(root.querySelector('image')?.getAttribute('preserveAspectRatio')).toBe('xMidYMid meet');
  });

  it('stops the playing animation with the "reduce motion" setting of the OS', () => {
    const { svg } = render();
    expect(svg).toContain('@media (prefers-reduced-motion: reduce) { .now-playing-eq rect { animation: none;');
    expect(svg).not.toContain('<animate');
  });

  it('has no duplicate ids when cards in both themes are on one page', () => {
    const id = (theme: 'dark' | 'light') =>
      render({ theme, artDataUri: 'data:image/jpeg;base64,AQID' }).root.querySelector('clipPath')?.id;
    expect(id('dark')).not.toBe(id('light'));
  });

  it('paints the background (so that the text stays readable on any page)', () => {
    for (const theme of ['dark', 'light'] as const) {
      expect(render({ theme }).root.querySelector('rect')?.getAttribute('fill')).toBe(THEMES[theme].bg);
    }
  });

  it('switches the background, text, and logo together with auto when the viewer uses light', () => {
    const { svg } = render({ theme: 'auto' });
    expect(svg).toContain('@media (prefers-color-scheme: light)');
    for (const role of ['bg', 'fg', 'muted', 'accent'] as const) {
      expect(svg).toContain(`.now-playing-auto .now-playing-${role} { fill: ${THEMES.light[role]}; }`);
    }
    expect(svg).toContain('.now-playing-auto .now-playing-logo { fill: #000; }');
    expect(render({ theme: 'dark' }).svg).not.toContain('prefers-color-scheme');
  });

  it('shrinks to fit the content and never exceeds the maximum width', () => {
    const width = (name: string) =>
      Number(render({ nowPlaying: aNowPlaying({ track: aTrack({ name }) }) }).root.getAttribute('width'));
    expect(width(SHORT_TITLE)).toBeLessThan(320);
    expect(width(LONG_TITLE)).toBeLessThanOrEqual(MAX_WIDTH);
    expect(width(LONG_TITLE)).toBeGreaterThan(width(SHORT_TITLE));
  });

  it('shows only text without a track or after a failure', () => {
    const { root } = render({ nowPlaying: aNowPlaying({ is_playing: false, track: null }) });
    expect(root.textContent).toContain('Nothing is playing right now');
    expect(root.querySelector('image, style, svg')).toBeNull();
    expect(renderUnavailableCard('light')).toContain('Could not load the track');
  });
});

describe('text wrapping (<text> does not wrap by itself)', () => {
  it('breaks between words, and splits a word that is too long between characters', () => {
    expect(wrapToWidth('hello world again', 7, 3)).toEqual(['hello world', 'again']);
    for (const line of wrapToWidth('a'.repeat(100), 10, 2)) expect(visualWidth(line)).toBeLessThanOrEqual(10);
  });

  it('truncates to the width without a space before the ellipsis', () => {
    const text = truncateToWidth('あいうえお かきくけこ', 6.5);
    expect(visualWidth(text)).toBeLessThanOrEqual(6.5);
    expect(text).toMatch(/\S…$/);
  });

  /**
   * The largest bold or regular advance (em, rounded up) of each ASCII character in San Francisco, Selawik (which Microsoft made with
   * the same widths as Segoe UI), and Arial, measured in Chrome on macOS with SVG text.
   */
  const MEASURED: [number, string][] = [
    [0.29, ' ijl'],
    [0.32, 'I'],
    [0.33, "',.|"],
    [0.34, '!:;'],
    [0.39, 'ft'],
    [0.41, '()[]r{}'],
    [0.44, '\\'],
    [0.45, '/'],
    [0.48, '*-'],
    [0.5, '`'],
    [0.55, '"z'],
    [0.56, 'svx'],
    [0.57, 'ac'],
    [0.58, '17Jeky'],
    [0.61, '_'],
    [0.62, '2?FLghnou'],
    [0.63, 'bdpq'],
    [0.64, '5T'],
    [0.65, '#$3'],
    [0.66, '069'],
    [0.67, '48EPSZ'],
    [0.69, 'Y'],
    [0.7, 'V'],
    [0.71, '+<=>X^~'],
    [0.73, 'ABCKR'],
    [0.74, 'DU'],
    [0.77, 'H'],
    [0.78, 'GOQ'],
    [0.79, 'N'],
    [0.83, 'w'],
    [0.85, '&'],
    [0.92, 'm'],
    [0.96, 'M'],
    [1.01, 'W'],
    [1.02, '%@'],
  ];

  it('keeps a full line of any character inside the card in the fonts of macOS and Windows, without leaving much space', () => {
    const TEXT_WIDTH = MAX_WIDTH - PADDING - ART_SIZE - ART_GAP - PADDING;
    expect(MEASURED.flatMap(([, characters]) => [...characters])).toHaveLength(95);
    for (const [width, characters] of MEASURED) {
      for (const character of characters) {
        const overflow = TEXT_WIDTH * (width / visualWidth(character) - 1);
        expect(overflow, character).toBeLessThan(PADDING);
        expect(visualWidth(character), character).toBeLessThanOrEqual(width + 0.1);
      }
    }
  });

  it('drops unpaired surrogates, which XML cannot represent', () => {
    expect(escapeXml('a\uD800b')).toBe('ab');
  });
});

describe('colors', () => {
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

  it.each(Object.entries(THEMES))('%s has text with at least 4.5:1 contrast', (_name, theme) => {
    for (const color of [theme.fg, theme.muted, theme.accent])
      expect(contrast(color, theme.bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(theme.sub, theme.placeholder)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('date and time', () => {
  it.each([
    ['2026-09-21T12:04:00Z', 'UTC', 'Sep 21 12:04 UTC'],
    ['2026-09-20T15:00:00Z', 'Asia/Tokyo', 'Sep 21 00:00 GMT+9'],
    ['2025-12-31T14:59:00Z', 'UTC', 'Dec 31, 2025 14:59 UTC'],
    // Already 2026 in Tokyo
    ['2025-12-31T15:00:00Z', 'Asia/Tokyo', 'Jan 1 00:00 GMT+9'],
  ])('shows %s in %s as %s (with the year only when it differs)', (iso, timeZone, expected) => {
    expect(formatDateTime(new Date(iso), timeZone, new Date('2026-09-21T12:00:00Z'))).toBe(expected);
  });
});

describe('only small images from the Spotify CDN are embedded in the SVG', () => {
  const image = (headers: Record<string, string> = {}, body: BodyInit = new Uint8Array([1, 2, 3])) =>
    new Response(body, { headers: { 'content-type': 'image/jpeg', ...headers } });

  it('turns https images on *.scdn.co into data URIs', async () => {
    expect(await fetchImageDataUri(ART_300)).toBe('data:image/jpeg;base64,AQID');
  });

  it.each(['http://i.scdn.co/a', 'https://scdn.co.evil.example/a', 'https://evil.example/a', 'not a url'])(
    'does not fetch %s',
    async (url) => {
      respondWith(() => image());
      expect(await fetchImageDataUri(url)).toBeNull();
      expect(callsTo('')).toHaveLength(0);
    },
  );

  it.each([
    ['SVG', () => image({ 'content-type': 'image/svg+xml' })],
    ['an empty body', () => image({}, '')],
    ['a Content-Length over the limit', () => image({ 'content-length': String(512 * 1024 + 1) })],
    ['a body over the limit', () => image({}, new Uint8Array(512 * 1024 + 1))],
    [
      'a redirect to a host that is not allowed',
      () => new Response(null, { status: 302, headers: { location: 'https://evil.example/' } }),
    ],
  ])('does not use %s', async (_name, respond) => {
    respondTo('i.scdn.co', respond);
    expect(await fetchImageDataUri(ART_300)).toBeNull();
    expect(callsTo('evil.example')).toHaveLength(0);
  });

  it.each([
    ['an error status', () => new Response('', { status: 404 })],
    ['a failed connection', () => Promise.reject(new TypeError(`fetch failed: ${ART_300}`))],
    ['endless redirects', () => new Response(null, { status: 302, headers: { location: ART_300 } })],
  ])('logs %s without the URL, which identifies the album', async (_name, respond) => {
    respondTo('i.scdn.co', respond);
    expect(await fetchImageDataUri(ART_300)).toBeNull();
    expect(logged('warn')).toContain('[image]');
    expect(logged('warn')).not.toContain('/image/');
  });
});
