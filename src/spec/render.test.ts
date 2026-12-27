/** Drawing of the SVG card, and the boundary for images embedded in it. */
import { describe, expect, it } from 'vitest';
import { JSDOM } from 'jsdom';

import { DEFAULT_CARD_WIDTH, MAX_CARD_WIDTH, MIN_CARD_WIDTH } from '../cardWidth.js';
import { renderNowPlayingCard, renderUnavailableCard, type CardInput } from '../render/card.js';
import { formatDateTime } from '../render/dateTime.js';
import { fetchImageDataUri } from '../render/image.js';
import { escapeXml, truncateToWidth, visualWidth, wrapToWidth } from '../render/text.js';
import { ARTIST_SIZE, ART_GAP, ART_SIZE, LOGO_WIDTH, MAX_WIDTH, PADDING } from '../render/layout.js';
import { LOGO_HEIGHT } from '../render/spotifyLogo.js';
import { BADGE_COLORS } from '../render/explicitBadge.js';
import { THEMES } from '../render/theme.js';
import { ART_300, aNowPlaying, aTrack, callsTo, logged, respondTo, respondWith } from './support.js';

/** Titles in Japanese, because full-width characters take the most space and break between any two characters. */
const SHORT_TITLE = '短い曲名';
const LONG_TITLE = 'とても長い曲名'.repeat(20);

/** Parses the drawn SVG as XML. Throws if it is malformed. layer() is the layout for one range of sizes, and 'full' is the one for the size of the image itself. */
function render(input: Partial<CardInput> = {}) {
  const svg = renderNowPlayingCard({
    nowPlaying: aNowPlaying(),
    artDataUri: null,
    theme: 'dark',
    timeZone: 'UTC',
    cardWidth: DEFAULT_CARD_WIDTH,
    ...input,
  });
  const root = new JSDOM(svg, { contentType: 'image/svg+xml' }).window.document.documentElement;
  const layer = (name: string) => {
    const found = root.querySelector(`[class^="now-playing-${name}-"]`);
    if (!found) throw new Error(`No layer for ${name}`);
    return found;
  };
  return { svg, root, layer };
}

/** Text of the track in a layer, without the band with the link to Spotify at the bottom */
const trackTexts = (layer: Element) =>
  [...layer.querySelectorAll('text')].filter((text) => !text.closest('.now-playing-link'));

describe('SVG card', () => {
  it('draws the title and artist, and includes them for screen readers', () => {
    const { root } = render();
    expect(root.textContent).toContain('NOW PLAYING');
    expect(root.getAttribute('aria-label')).toBe('Now playing: Midnight Drive by Neon District');
  });

  it('marks only fixed text as English, because the language of track and artist names is unknown', () => {
    const { root, layer } = render();
    expect(root.getAttribute('lang')).toBe('');
    const english = [...layer('full').querySelectorAll('text[lang="en"]')].map((text) => text.textContent);
    expect(english).toEqual(['NOW PLAYING', 'LISTEN ON SPOTIFY']);
    expect(renderUnavailableCard('dark', 460)).toMatch(/^<svg [^>]*lang="en"/);
  });

  it('survives XML special characters and control characters in the title', () => {
    const name = '<script>&"\'\u0000￾';
    const { root } = render({ nowPlaying: aNowPlaying({ track: aTrack({ name }) }) });
    expect(root.querySelector('script')).toBeNull();
    expect(root.getAttribute('aria-label')).toContain('<script>&"\'');
  });

  it('wraps a long title to 2 lines, truncates it, and puts the artist below', () => {
    const y = (name: string) => {
      const { layer } = render({ nowPlaying: aNowPlaying({ track: aTrack({ name }) }) });
      const texts = trackTexts(layer('full'));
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
    const { root, layer } = render({ nowPlaying: aNowPlaying({ track: aTrack({ artist: '' }) }) });
    expect(root.getAttribute('aria-label')).toBe('Now playing: Midnight Drive');
    for (const name of ['full', 'narrow']) {
      const lines = render().layer(name).querySelectorAll('text').length;
      expect(layer(name).querySelectorAll('text'), name).toHaveLength(lines - 1);
    }
  });

  describe('explicit badge', () => {
    const explicit = (overrides: Parameters<typeof aTrack>[0] = {}, theme: CardInput['theme'] = 'dark') =>
      render({ nowPlaying: aNowPlaying({ track: aTrack({ explicit: true, ...overrides }) }), theme });
    const badgeOf = (layer: Element) => layer.querySelector('g[aria-hidden="true"]');
    const titleOf = (layer: Element) =>
      [...layer.querySelectorAll('text[font-weight="700"]')].filter(
        (text) => !text.closest('g[aria-hidden], .now-playing-link'),
      );

    it('draws "19" right after the title in every layout with a track, and says "explicit" to screen readers', () => {
      const { root, layer } = explicit();
      expect(root.getAttribute('aria-label')).toBe('Now playing: Midnight Drive by Neon District, explicit');
      for (const name of ['full', 'narrow']) {
        const badge = badgeOf(layer(name));
        expect(badge?.textContent?.trim(), name).toBe('19');
        const title = titleOf(layer(name)).at(-1);
        const end =
          Number(title?.getAttribute('x')) +
          visualWidth(title?.textContent ?? '') * Number(title?.getAttribute('font-size'));
        const circle = badge?.querySelector('circle');
        const left = Number(circle?.getAttribute('cx')) - Number(circle?.getAttribute('r'));
        expect(left, name).toBeGreaterThan(end);
        // On the line of the title, not of the artist
        expect(Math.abs(Number(circle?.getAttribute('cy')) - Number(title?.getAttribute('y'))), name).toBeLessThan(12);
      }
      expect(badgeOf(layer('tiny'))).toBeNull();
    });

    it('does not truncate a title in the narrow layout that is not truncated in the full one', () => {
      const shown = (name: string) => titleOf(explicit().layer(name)).at(-1)?.textContent;
      expect(shown('full')).toBe('Midnight Drive');
      expect(shown('narrow')).toBe('Midnight Drive');
    });

    it('draws no badge for a track that is not explicit', () => {
      const { root, layer } = render();
      expect(root.getAttribute('aria-label')).not.toContain('explicit');
      for (const name of ['full', 'narrow']) expect(badgeOf(layer(name)), name).toBeNull();
    });

    it('follows the last line of a long title and keeps it inside the card', () => {
      const { root, layer } = explicit({ name: 'Paper Lanterns Over the Quiet Harbor at Dawn '.repeat(4) });
      const width = Number(root.getAttribute('width'));
      const lines = titleOf(layer('full'));
      expect(lines).toHaveLength(2);
      const circle = badgeOf(layer('full'))?.querySelector('circle');
      expect(Number(circle?.getAttribute('cy'))).toBeGreaterThan(Number(lines[0]?.getAttribute('y')));
      expect(Number(circle?.getAttribute('cx')) + Number(circle?.getAttribute('r'))).toBeLessThanOrEqual(
        width - PADDING,
      );
    });

    it('uses the colors of the samples in the guidelines, and switches them with auto when the viewer uses light', () => {
      for (const theme of ['dark', 'light'] as const) {
        const badge = badgeOf(explicit({}, theme).layer('full'));
        expect(badge?.querySelector('circle')?.getAttribute('fill')).toBe(BADGE_COLORS[theme].disc);
        expect(badge?.querySelector('circle')?.getAttribute('stroke')).toBe(BADGE_COLORS[theme].ring);
        expect(badge?.querySelector('text')?.getAttribute('fill')).toBe(BADGE_COLORS[theme].text);
      }
      const { svg } = explicit({}, 'auto');
      expect(svg).toContain(
        `.now-playing-auto .now-playing-badge-disc { fill: ${BADGE_COLORS.light.disc}; stroke: ${BADGE_COLORS.light.ring}; }`,
      );
    });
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
    const { root, layer } = render({ nowPlaying: aNowPlaying({ track: aTrack({ name: LONG_TITLE }) }) });
    const artistY = Number(trackTexts(layer('full')).at(-1)?.getAttribute('y'));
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
      const { root, layer } = render({ nowPlaying: aNowPlaying({ track: aTrack({ name }) }) });
      const logoY = Number(root.querySelector('svg')?.getAttribute('y'));
      const artistY = Number(trackTexts(layer('full')).at(-1)?.getAttribute('y'));
      return { gap: logoY - artistY, bottom: Number(root.getAttribute('height')) - (logoY + LOGO_HEIGHT) };
    };
    const short = layout(SHORT_TITLE);
    const long = layout(LONG_TITLE);
    expect(short.gap).toBe(long.gap);
    expect(long.bottom).toBeGreaterThanOrEqual(LOGO_HEIGHT / 2);
  });

  it.each([
    ['a short title', SHORT_TITLE, 'A'],
    ['a long title and artist', LONG_TITLE, LONG_TITLE],
  ])('keeps the logo clear of the text and inside the card in every layout, with %s', (_name, name, artist) => {
    const cases = [true, false].flatMap((is_playing) =>
      [MIN_CARD_WIDTH, DEFAULT_CARD_WIDTH, MAX_CARD_WIDTH].map((cardWidth) => ({ is_playing, cardWidth })),
    );
    for (const { is_playing, cardWidth } of cases) {
      const track = aTrack({ name, artist, explicit: true });
      const played_at = is_playing ? null : '2025-12-22T11:30:00Z';
      const nowPlaying = aNowPlaying({ is_playing, played_at, track });
      const { root, layer } = render({ nowPlaying, cardWidth, timeZone: 'Asia/Kolkata' });
      const card = { width: Number(root.getAttribute('width')), height: Number(root.getAttribute('height')) };
      for (const size of ['full', 'narrow']) {
        const logo = layer(size).querySelector('svg');
        const [x = 0, y = 0, width = 0, height = 0] = ['x', 'y', 'width', 'height'].map((key) =>
          Number(logo?.getAttribute(key)),
        );
        const texts = trackTexts(layer(size));
        const lowest = Math.max(
          ...texts.map((text) => Number(text.getAttribute('y')) + Number(text.getAttribute('font-size')) * 0.3),
        );
        expect(y - lowest, size).toBeGreaterThanOrEqual(height / 2);
        expect(card.height - (y + height), size).toBeGreaterThanOrEqual(height / 2 - 0.01);
        expect(card.width - (x + width), size).toBeGreaterThanOrEqual(PADDING);
        for (const text of texts) {
          const end =
            Number(text.getAttribute('x')) +
            visualWidth(text.textContent) * Number(text.getAttribute('font-size')) +
            text.textContent.length * Number(text.getAttribute('letter-spacing'));
          expect(end, `${size}: ${text.textContent}`).toBeLessThanOrEqual(card.width - PADDING + 1);
        }
      }
    }
  });

  describe('band with the link to Spotify', () => {
    const bandOf = (layer: Element) => layer.querySelector('.now-playing-link');

    it('says "LISTEN ON SPOTIFY" at the bottom of every layout with a track, below the clear space of the logo', () => {
      for (const cardWidth of [MIN_CARD_WIDTH, DEFAULT_CARD_WIDTH, MAX_CARD_WIDTH]) {
        const { root, layer } = render({ cardWidth });
        const width = Number(root.getAttribute('width'));
        for (const size of ['full', 'narrow']) {
          const band = bandOf(layer(size));
          expect(band?.querySelector('text')?.textContent, size).toBe('LISTEN ON SPOTIFY');
          const logo = layer(size).querySelector('svg');
          const logoBottom = Number(logo?.getAttribute('y')) + Number(logo?.getAttribute('height'));
          const dividerY = Number(band?.querySelector('rect')?.getAttribute('y'));
          expect(dividerY - logoBottom, size).toBeGreaterThanOrEqual(Number(logo?.getAttribute('height')) / 2 - 0.01);
          // Right aligned (text-anchor="end"): it starts its width before x
          const text = band?.querySelector('text');
          const fontSize = Number(text?.getAttribute('font-size'));
          const start =
            Number(text?.getAttribute('x')) -
            visualWidth('LISTEN ON SPOTIFY') * fontSize -
            17 * Number(text?.getAttribute('letter-spacing'));
          expect(start, size).toBeGreaterThanOrEqual(PADDING);
          const arrow = band?.querySelector('path')?.getAttribute('transform') ?? '';
          const [, arrowX = '0'] = /translate\(([\d.]+)/.exec(arrow) ?? [];
          expect(Number(arrowX), size).toBeLessThanOrEqual(width - PADDING);
        }
        expect(bandOf(layer('tiny'))).toBeNull();
      }
    });

    it('has no band without a track, because there is nothing from Spotify to link back', () => {
      const { root } = render({ nowPlaying: aNowPlaying({ is_playing: false, track: null }) });
      expect(bandOf(root)).toBeNull();
      expect(renderUnavailableCard('dark', 460)).not.toContain('LISTEN ON SPOTIFY');
    });

    it('draws the band in the color of the artist, and switches the arrow too with auto when the viewer uses light', () => {
      const band = bandOf(render({ theme: 'light' }).layer('full'));
      expect(band?.querySelector('text')?.getAttribute('fill')).toBe(THEMES.light.muted);
      expect(band?.querySelector('path')?.getAttribute('stroke')).toBe(THEMES.light.muted);
      expect(band?.querySelector('rect')?.getAttribute('fill')).toBe(THEMES.light.border);
      expect(render({ theme: 'auto' }).svg).toContain(
        `.now-playing-auto .now-playing-arrow { stroke: ${THEMES.light.muted}; }`,
      );
    });
  });

  it('shrinks the label of the narrow layout to keep the time of the last played track, no smaller than in the full layout', () => {
    const labelOf = (size: 'full' | 'narrow', cardWidth: number, playedAt = '2026-09-21T11:30:00Z') => {
      const nowPlaying = aNowPlaying({ is_playing: false, played_at: playedAt });
      const label = render({ nowPlaying, cardWidth, timeZone: 'Asia/Kolkata' }).layer(size).querySelector('text');
      return { text: label?.textContent, fontSize: Number(label?.getAttribute('font-size')) };
    };
    const withTime = 'LAST PLAYED · Sep 21 17:00 GMT+5:30';
    expect(labelOf('narrow', 800)).toEqual({ text: withTime, fontSize: 14 });
    const shrunk = labelOf('narrow', DEFAULT_CARD_WIDTH);
    expect(shrunk.text).toBe(withTime);
    expect(shrunk.fontSize).toBeGreaterThanOrEqual(12);
    expect(shrunk.fontSize).toBeLessThan(14);
    // The longest time does not fit in the narrow layout even in the smallest size, but it does in the full one
    const longest = '2025-12-22T11:30:00Z';
    expect(labelOf('narrow', DEFAULT_CARD_WIDTH, longest)).toEqual({ text: 'LAST PLAYED', fontSize: 14 });
    expect(labelOf('full', DEFAULT_CARD_WIDTH, longest).text).toBe('LAST PLAYED · Dec 22, 2025 17:00 GMT+5:30');
    expect(labelOf('full', MIN_CARD_WIDTH)).toEqual({ text: 'LAST PLAYED', fontSize: 12 });
  });

  it('shows no track information in the layout that is too small for the logo', () => {
    const tiny = render().layer('tiny');
    expect(tiny.querySelector('svg')).toBeNull();
    expect([...tiny.querySelectorAll('text')].map((text) => text.textContent)).toEqual([
      'Too small to',
      'show the track',
    ]);
  });

  it('has no layout without the artwork: below the narrow layout it hides the artwork together with the track', () => {
    const { svg } = render({ artDataUri: 'data:image/jpeg;base64,AQID' });
    const rules = [...svg.matchAll(/@media \(max-width: \d+px\), \(max-height: \d+px\) \{(.*) \}$/gm)].map(
      (match) => match[1] ?? '',
    );
    const hidesArt = /\.now-playing-art-\S+ \{ display: none; \}/;
    expect(rules).toHaveLength(2);
    expect(rules[0]).toContain('now-playing-narrow-');
    expect(rules[0]).not.toMatch(hidesArt);
    expect(rules[1]).toContain('now-playing-tiny-');
    expect(rules[1]).toMatch(hidesArt);
    expect(svg).not.toContain('now-playing-small-');
  });

  it('shows only the full layout where CSS is not applied', () => {
    const { layer } = render();
    expect(layer('full').hasAttribute('display')).toBe(false);
    for (const name of ['narrow', 'tiny']) expect(layer(name).getAttribute('display'), name).toBe('none');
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

  it('has the size of the setting whatever it shows, so that the page around it does not move', () => {
    const sizeOf = (svg: string) => /^<svg [^>]*width="(\d+)" height="(\d+)"/.exec(svg)?.slice(1).map(Number);
    const states = [
      aNowPlaying({ track: aTrack({ name: SHORT_TITLE }) }),
      aNowPlaying({ track: aTrack({ name: LONG_TITLE, artist: LONG_TITLE, explicit: true }) }),
      aNowPlaying({ is_playing: false, played_at: '2025-12-22T11:30:00Z' }),
      aNowPlaying({ is_playing: false, track: null }),
    ];
    for (const cardWidth of [MIN_CARD_WIDTH, DEFAULT_CARD_WIDTH, MAX_CARD_WIDTH]) {
      for (const nowPlaying of states) expect(sizeOf(render({ nowPlaying, cardWidth }).svg)).toEqual([cardWidth, 174]);
      expect(sizeOf(renderUnavailableCard('dark', cardWidth))).toEqual([cardWidth, 174]);
    }
  });

  it('fits the texts of a card without a track in the narrowest card', () => {
    const { root } = render({ nowPlaying: aNowPlaying({ is_playing: false, track: null }), cardWidth: MIN_CARD_WIDTH });
    for (const text of root.querySelectorAll('text')) {
      const width = visualWidth(text.textContent) * Number(text.getAttribute('font-size'));
      expect(width, text.textContent).toBeLessThanOrEqual(MIN_CARD_WIDTH - 2 * PADDING);
    }
  });

  it('shows only text without a track or after a failure', () => {
    const { root } = render({ nowPlaying: aNowPlaying({ is_playing: false, track: null }) });
    expect(root.textContent).toContain('Nothing is playing right now');
    expect(root.querySelector('image, style, svg')).toBeNull();
    expect(renderUnavailableCard('light', 460)).toContain('Could not load the track');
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
