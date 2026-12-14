// @vitest-environment jsdom
/** public/embed.js. It draws every card on /embed, the demo page, and other sites. Runs the real source on jsdom. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

import { EQ_BARS } from '../render/card.js';
import { SIZE_PREFIX } from '../render/image.js';
import { LOGO_WIDTH } from '../render/spotifyLogo.js';
import { STRINGS } from '../render/strings.js';
import { FONT_STACK, THEMES } from '../render/theme.js';
import type { NowPlayingResponse } from '../types/index.js';
import { ART_300, NOW, aNowPlaying, aTrack, callsTo, jsonOk, respondTo } from './support.js';

const SOURCE = readFileSync('public/embed.js', 'utf8');
const SECOND = 1000;
/** Every viewer of a site with the card downloads it, so limit its size (8KB with gzip; about 6.8KB on 2026-12-14) */
const MAX_GZIP_BYTES = 8 * 1024;

let hidden = false;
/** Listeners of the scripts that ran. The document of jsdom is shared within the file, so remove them after each test */
const listeners: [string, EventListenerOrEventListenerObject][] = [];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
  vi.setSystemTime(NOW);
  hidden = false;
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
  document.body.innerHTML = '';
  const add = document.addEventListener.bind(document);
  vi.spyOn(document, 'addEventListener').mockImplementation((type: string, listener: EventListenerOrEventListenerObject) => {
    listeners.push([type, listener]);
    add(type, listener);
  });
});

afterEach(() => {
  for (const [type, listener] of listeners.splice(0)) document.removeEventListener(type, listener);
});

/** Runs the script as if <script src="…/embed.js" data-*> had been placed on the page. */
async function embed(attributes: Record<string, string> = {}, src = 'https://card.example/embed.js') {
  const script = document.createElement('script');
  script.type = 'text/plain'; // keeps jsdom from loading it
  script.src = src;
  for (const [name, value] of Object.entries(attributes)) script.setAttribute(`data-${name}`, value);
  document.body.append(script);
  Object.defineProperty(document, 'currentScript', { configurable: true, value: script });
  // eslint-disable-next-line @typescript-eslint/no-implied-eval -- runs the shipped file as it is
  (new Function(SOURCE) as () => void)();
  await advance(0);
}

const advance = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const host = () => document.querySelector('.now-playing-embed');
const shadow = () => {
  const root = host()?.shadowRoot;
  if (!root) throw new Error('There is no card');
  return root;
};
const card = () => shadow().querySelector('.card') as HTMLElement;
const css = () => shadow().querySelector('style')?.textContent ?? '';
const fetches = () => callsTo('/api/now-playing').length;

async function setHidden(value: boolean) {
  hidden = value;
  document.dispatchEvent(new Event('visibilitychange'));
  await advance(0);
}

/** Returns the responses in order (repeating the last one). A number means a failure with that status. */
function givenResponses(...responses: (NowPlayingResponse | number)[]) {
  let i = 0;
  respondTo('/api/now-playing', () => {
    const next = responses[Math.min(i++, responses.length - 1)] ?? 500;
    return typeof next === 'number' ? new Response('{}', { status: next }) : jsonOk(next);
  });
}

describe('content of the card', () => {
  it('shows the track and makes the whole card a link to Spotify', async () => {
    givenResponses(aNowPlaying());
    await embed();
    expect(card().textContent).toBe('NOW PLAYINGMidnight DriveNeon District');
    expect(card().getAttribute('href')).toBe('https://open.spotify.com/track/track-1');
    expect(card().getAttribute('rel')).toBe('noopener noreferrer');
    expect(card().getAttribute('aria-label')).toBe('Now playing: Midnight Drive by Neon District (opens in Spotify)');
    expect(shadow().querySelector<HTMLImageElement>('.art')?.src).toBe(ART_300);
  });

  it('does not parse strings from the API as HTML, and ignores URLs that are not https', async () => {
    const track = aTrack({ name: '<img src=x>', spotify_url: 'javascript:alert(1)', album_art_url: 'http://a.example/' });
    givenResponses(aNowPlaying({ track }));
    await embed();
    expect(shadow().querySelector('.track')?.textContent).toBe('<img src=x>');
    expect(shadow().querySelector('.art, a')).toBeNull();
  });

  it('adds no line for a missing artist, and does not end the label with "by"', async () => {
    givenResponses(aNowPlaying({ track: aTrack({ artist: '' }) }));
    await embed();
    expect(shadow().querySelector('.artist')).toBeNull();
    expect(card().getAttribute('aria-label')).toBe('Now playing: Midnight Drive (opens in Spotify)');
  });

  it('shows the last played track with its time when nothing is playing', async () => {
    const at = (month: number, year = 2026) => new Date(year, month, 5, 9, 4).toISOString();
    const last = (played_at: string | null) => aNowPlaying({ is_playing: false, played_at });
    givenResponses(last(at(7)), last(at(7, 2025)), last(null));
    await embed();
    expect(card().textContent).toBe('LAST PLAYED · Aug 5 09:04Midnight DriveNeon District');
    expect(shadow().querySelector('time')?.dateTime).toBe(at(7));
    expect(card().getAttribute('aria-label')).toContain('Last played (Aug 5 09:04): ');
    expect(shadow().querySelector('.eq')).toBeNull();
    await advance(30 * SECOND);
    expect(card().textContent).toContain('Aug 5, 2025 09:04');
    await advance(30 * SECOND);
    expect(card().textContent).toBe('LAST PLAYEDMidnight DriveNeon District');
  });

  it.each([
    ['dark', 'dark', null],
    ['light', 'light', null],
    ['auto', 'dark', 'light'],
  ])('adds the Spotify logo in a color that fits the background of the theme (%s)', async (theme, color, lightColor) => {
    const url = (name: string) => `https://card.example/spotify-logo.svg?theme=${name}`;
    givenResponses(aNowPlaying());
    await embed({ theme });
    expect(shadow().querySelector<HTMLImageElement>('.logo')).toMatchObject({ src: url(color), alt: 'Spotify' });
    expect(shadow().querySelector('source')?.srcset ?? null).toBe(lightColor && url(lightColor));
  });

  it('says that nothing is playing when there is no track', async () => {
    givenResponses(aNowPlaying({ is_playing: false, track: null }));
    await embed();
    expect(card().textContent).toBe('NOTHING PLAYINGNothing is playing right now');
  });

  it('keeps the elements while the content is the same (so that focus is not lost) and redraws for a new track', async () => {
    const next = aNowPlaying({ track: aTrack({ id: 'track-2', name: 'Next' }) });
    givenResponses(aNowPlaying(), aNowPlaying({ fetched_at: 'later' }), next);
    await embed();
    const first = card();
    await advance(30 * SECOND);
    expect(card()).toBe(first);
    await advance(30 * SECOND);
    expect(card().textContent).toContain('Next');
  });
});

describe('placement and appearance', () => {
  beforeEach(() => givenResponses(aNowPlaying()));

  it('stays within the size limit', () => {
    expect(gzipSync(SOURCE).length).toBeLessThanOrEqual(MAX_GZIP_BYTES);
  });

  it('opens the link in the same tab on a page, and in a new tab from an iframe', async () => {
    await embed();
    expect(card().getAttribute('target')).toBeNull();
    document.body.innerHTML = '';
    const top = vi.spyOn(window, 'self', 'get').mockReturnValue({} as Window & typeof globalThis);
    await embed();
    expect(card().getAttribute('target')).toBe('_blank');
    top.mockRestore();
  });

  it('wraps artist names instead of truncating them', async () => {
    await embed();
    expect(css()).toMatch(/\.artist \{[^}]*overflow-wrap: anywhere/);
    expect(css()).not.toContain('ellipsis');
  });

  it('underlines the title only while the link is hovered or focused', async () => {
    await embed();
    expect(css()).toContain('a.card:hover .track, a.card:focus-visible .track { text-decoration: underline;');
  });

  it('goes inside data-target, or right after the script if it is not set', async () => {
    document.body.innerHTML = '<div id="slot"></div>';
    await embed({ target: '#slot' });
    expect(document.querySelector('#slot > .now-playing-embed')).not.toBeNull();
  });

  it.each(['#', '#2024', '#missing'])('is drawn right after the script for data-target="%s"', async (target) => {
    await embed({ target });
    expect(host()?.previousElementSibling?.tagName).toBe('SCRIPT');
    expect(console.warn).toHaveBeenCalled();
  });

  it('calls the API next to embed.js (even if its URL has a query)', async () => {
    await embed({}, 'https://card.example/sub/embed.js?v=1#x');
    expect(callsTo('')[0]?.url).toBe('https://card.example/sub/api/now-playing');
  });

  it('follows the viewer by default, and dark and light fix the theme', async () => {
    await embed({ theme: 'nope' });
    expect(css()).toContain('@media (prefers-color-scheme: light)');
    document.body.innerHTML = '';
    await embed({ theme: 'dark' });
    expect(css()).toContain(`--np-bg: ${THEMES.dark.bg}`);
    expect(css()).not.toContain('prefers-color-scheme');
  });

  it('shrinks to fit the content, and fills the parent only with full', async () => {
    await embed();
    expect(css()).toContain('width: fit-content;');
    document.body.innerHTML = '';
    await embed({ 'max-width': 'full' });
    expect(css()).toContain('width: 100%;');
  });

  it('makes the background transparent with data-transparent="true"', async () => {
    await embed({ transparent: 'true' });
    expect(css()).toContain('--np-bg: transparent');
  });

  it.each([
    ['full', '100%'],
    ['100', '240px'],
    ['9999', '1920px'],
    ['10abc', '460px'],
  ])('turns data-max-width="%s" into %s', async (value, width) => {
    await embed({ 'max-width': value });
    expect(css()).toContain(`max-width: ${width};`);
  });

  it.each([
    ['1', 10],
    ['60', 60],
    ['10abc', 30],
  ])('treats data-refresh="%s" as every %d seconds', async (value, seconds) => {
    await embed({ refresh: value });
    await advance(seconds * SECOND - 1);
    expect(fetches()).toBe(1);
    await advance(1);
    expect(fetches()).toBe(2);
  });
});

describe.each(['README.md', 'docs/ja/README.md'])('the options in %s', (file) => {
  const readme = readFileSync(file, 'utf8');
  const rows = [...readme.matchAll(/^\| `data-([a-z-]+)` \| (.+) \| (.+) \|$/gm)].map(([, name = '', values = '', initial = '']) => ({ name, values, initial }));
  const row = (name: string) => rows.find((r) => r.name === name) ?? { values: '', initial: '' };
  const range = (name: string) => (/(\d+)\D+(\d+)/.exec(row(name).values) ?? []).slice(1);
  const initial = (name: string) => row(name).initial.replaceAll('`', '');

  it('are the attributes that embed.js reads', () => {
    const read = [...SOURCE.matchAll(/getAttribute\('data-([a-z-]+)'\)/g)].map(([, name]) => name);
    expect(rows.map((r) => r.name).sort()).toEqual([...new Set(read)].sort());
  });

  it('have the range and default of data-max-width', async () => {
    const [min, max] = range('max-width');
    for (const [value, width] of [['0', min], ['99999', max], ['', initial('max-width')]] as const) {
      document.body.innerHTML = '';
      await embed({ 'max-width': value });
      expect(css()).toContain(`max-width: ${width}px;`);
    }
  });

  it.each([['0', 0], ['99999', 1], ['', null]] as const)('have the interval for data-refresh="%s"', async (value, index) => {
    const seconds = Number(index === null ? initial('refresh') : range('refresh')[index]);
    givenResponses(aNowPlaying());
    await embed({ refresh: value });
    await advance(seconds * SECOND - 1);
    expect(fetches()).toBe(1);
    await advance(1);
    expect(fetches()).toBe(2);
  });

  it('are the query parameters that /embed reads', () => {
    const route = readFileSync('src/routes/embed.ts', 'utf8');
    const read = [...route.matchAll(/query\('([a-z_]+)'\)/g)].map(([, name]) => name);
    const line = readme.split('\n').find((text) => text.includes('`max_width`')) ?? '';
    const documented = [...line.matchAll(/`([a-z_]+)`/g)].map(([, name]) => name);
    expect(documented.sort()).toEqual(read.sort());
  });
});

describe('requests', () => {
  it('stop while the tab is hidden and resume at once when it is visible, in a single cycle', async () => {
    givenResponses(aNowPlaying());
    await embed();
    await setHidden(true);
    await advance(300 * SECOND);
    expect(fetches()).toBe(1);
    await setHidden(false);
    expect(fetches()).toBe(2);
    await setHidden(true);
    await setHidden(false);
    expect(fetches()).toBe(3);
    await advance(30 * SECOND);
    expect(fetches()).toBe(4);
  });

  it('double the interval after consecutive failures and reset it after a success', async () => {
    givenResponses(500, 500, aNowPlaying());
    await embed();
    await advance(60 * SECOND);
    expect(fetches()).toBe(2);
    await advance(119 * SECOND);
    expect(fetches()).toBe(2);
    await advance(1 * SECOND);
    expect(fetches()).toBe(3);
    await advance(30 * SECOND);
    expect(fetches()).toBe(4);
  });

  it('report the first failure, but keep a drawn track until the third failure in a row', async () => {
    givenResponses(500, aNowPlaying(), 500, 500, 500, aNowPlaying());
    await embed();
    expect(card().textContent).toContain('Could not load the track');
    await advance(60 * SECOND);
    expect(card().textContent).toContain('Midnight Drive');
    await advance((30 + 60) * SECOND);
    expect(card().textContent).toContain('Midnight Drive');
    await advance(120 * SECOND);
    expect(card().textContent).toContain('Could not load the track');
    await advance(240 * SECOND);
    expect(card().textContent).toContain('Midnight Drive');
  });

  it('wait for Retry-After even when the tab becomes visible again', async () => {
    respondTo('/api/now-playing', () => new Response('{}', { status: 429, headers: { 'Retry-After': '600' } }));
    await embed();
    await setHidden(true);
    await setHidden(false);
    await advance(599 * SECOND);
    expect(fetches()).toBe(1);
    await advance(1 * SECOND);
    expect(fetches()).toBe(2);
  });

  it('are aborted after 10 seconds without a response', async () => {
    respondTo('/api/now-playing', () => new Promise<Response>(() => {}));
    await embed();
    const signal = callsTo('/api/now-playing')[0]?.init?.signal;
    await advance(9_999);
    expect(signal?.aborted).toBe(false);
    await advance(1);
    expect(signal?.aborted).toBe(true);
  });

  it('stop once the card is removed from the page', async () => {
    givenResponses(aNowPlaying());
    await embed();
    host()?.remove();
    await advance(300 * SECOND);
    await setHidden(false);
    expect(fetches()).toBe(1);
  });
});

describe('embed.js skips the build, so it has the same values as the server', () => {
  it('for text, colors, fonts, artwork sizes, and the movement of the indicator', () => {
    for (const value of Object.values(STRINGS)) expect(SOURCE).toContain(`'${value}'`);
    for (const theme of Object.values(THEMES)) {
      for (const color of Object.values(theme)) expect(SOURCE).toContain(`'${color}'`);
    }
    expect(SOURCE).toContain(FONT_STACK);
    expect(SOURCE).toContain(`.logo { display: block; width: ${LOGO_WIDTH}px;`);
    for (const prefix of Object.values(SIZE_PREFIX)) expect(SOURCE).toContain(prefix);
    EQ_BARS.forEach(({ dur, heights }, i) => {
      const height = Math.max(...heights);
      const [from, mid] = heights.map((h) => (h / height).toFixed(3));
      expect(SOURCE).toContain(`{ height: ${height}px; animation: eq${i} ${dur} ease-in-out infinite; }`);
      expect(SOURCE).toContain(`@keyframes eq${i} { 0%, 100% { transform: scaleY(${from}); } 50% { transform: scaleY(${mid}); } }`);
    });
  });
});
