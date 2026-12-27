// @vitest-environment jsdom
/**
 * The /embed page in a browser: the card that the server draws (src/render/htmlCard.ts) and the script that keeps it
 * up to date (src/embed). embedScript.test.ts checks the bundled file.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';

import { startRefresh } from '../embed/refresh.js';
import { renderNowPlayingCard, renderUnavailableCard } from '../render/card.js';
import { cardStyles } from '../render/cardStyles.js';
import { BADGE_COLORS } from '../render/explicitBadge.js';
import { readEmbedOptions } from '../render/embedOptions.js';
import { renderEmbedPage } from '../render/page.js';
import { STRINGS } from '../render/strings.js';
import { THEMES } from '../render/theme.js';
import type { NowPlayingResponse } from '../types/index.js';
import { ART_300, NOW, aNowPlaying, aTrack, callsTo, logged, respondTo } from './support.js';

const SECOND = 1000;

let hidden = false;
/** Bottom of the card in the iframe. jsdom has no layout */
let cardBottom = 184;
/** Listeners of the scripts that ran. The document of jsdom is shared within the file, so remove them after each test */
const listeners: [string, EventListenerOrEventListenerObject][] = [];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
  vi.setSystemTime(NOW);
  vi.stubEnv('TZ', 'Asia/Tokyo'); // time zone of the viewer's device
  hidden = false;
  cardBottom = 184;
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(() => new DOMRect(4, 4, 460, cardBottom - 4));
  vi.stubGlobal('innerHeight', 240);
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
  document.body.innerHTML = '';
  const add = document.addEventListener.bind(document);
  vi.spyOn(document, 'addEventListener').mockImplementation(
    (type: string, listener: EventListenerOrEventListenerObject) => {
      listeners.push([type, listener]);
      add(type, listener);
    },
  );
});

afterEach(() => {
  for (const [type, listener] of listeners.splice(0)) document.removeEventListener(type, listener);
});

/** The page that the Worker returns for the query. The server writes times in UTC (TIME_ZONE). */
function pageFor(nowPlaying: NowPlayingResponse | null, query = ''): string {
  const params = new URLSearchParams(query);
  const options = readEmbedOptions((name) => params.get(name) ?? undefined);
  return renderEmbedPage({ options, nowPlaying, timeZone: 'UTC' });
}

let query = '';

/** Opens /embed as an iframe would, and runs its script. */
async function open(nowPlaying: NowPlayingResponse | null, pageQuery = '') {
  query = pageQuery;
  window.history.replaceState(null, '', `/embed${query ? `?${query}` : ''}`);
  const page = new DOMParser().parseFromString(pageFor(nowPlaying, query), 'text/html');
  document.head.innerHTML = page.head.innerHTML;
  document.body.innerHTML = page.body.innerHTML; // scripts inserted this way do not run
  startRefresh(document);
  await advance(0);
}

const advance = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const root = () => document.querySelector('main.root') as HTMLElement;
const card = () => root().querySelector('.card') as HTMLElement;
const css = () => document.querySelector('style')?.textContent ?? '';
const fetches = () => callsTo('/embed').length;

async function setHidden(value: boolean) {
  hidden = value;
  document.dispatchEvent(new Event('visibilitychange'));
  await advance(0);
}

/** The pages that the next requests get, in order (repeating the last one). A number means a failure with that status. */
function givenResponses(...responses: (NowPlayingResponse | number)[]) {
  let i = 0;
  respondTo('/embed', () => {
    const next = responses[Math.min(i++, responses.length - 1)] ?? 500;
    return typeof next === 'number'
      ? new Response(pageFor(null, query), { status: next })
      : new Response(pageFor(next, query), { headers: { 'content-type': 'text/html' } });
  });
}

describe('content of the card', () => {
  it('shows the track and makes the whole card a link to Spotify in a new tab', async () => {
    await open(aNowPlaying());
    expect(card().textContent).toBe('NOW PLAYINGMidnight DriveNeon DistrictLISTEN ON SPOTIFY');
    expect(card().getAttribute('href')).toBe('https://open.spotify.com/track/track-1');
    expect(card().getAttribute('target')).toBe('_blank');
    expect(card().getAttribute('rel')).toBe('noopener noreferrer');
    expect(card().getAttribute('aria-label')).toBe('Now playing: Midnight Drive by Neon District (opens in Spotify)');
    expect(root().querySelector<HTMLImageElement>('.art')?.src).toBe(ART_300);
  });

  it('puts a "19" badge right after the title of an explicit track, with its name for screen readers', async () => {
    await open(aNowPlaying({ track: aTrack({ explicit: true }) }));
    const badge = root().querySelector('.track > .explicit');
    expect(badge?.textContent).toBe('19');
    expect(badge?.getAttribute('aria-label')).toBe('Explicit');
    expect(root().querySelector('.track')?.firstChild?.textContent).toBe('Midnight Drive');
    expect(card().getAttribute('aria-label')).toBe(
      'Now playing: Midnight Drive by Neon District, explicit (opens in Spotify)',
    );
    await open(aNowPlaying());
    expect(root().querySelector('.explicit')).toBeNull();
  });

  it('keeps the colors of the badge on a transparent card', () => {
    const styles = cardStyles({ theme: 'dark', transparent: true, maxWidth: 460 });
    expect(styles).toContain(`--np-badge-disc: ${BADGE_COLORS.dark.disc};`);
    expect(styles).toContain(`--np-badge-text: ${BADGE_COLORS.dark.text};`);
  });

  it('names the link with "LISTEN ON SPOTIFY" in a band that screen readers skip, only where the card is a link', async () => {
    await open(aNowPlaying());
    const band = card().querySelector('.listen');
    expect(band?.textContent).toBe('LISTEN ON SPOTIFY');
    expect(band?.getAttribute('aria-hidden')).toBe('true');
    await open(aNowPlaying({ track: aTrack({ spotify_url: '' }) }));
    expect(root().querySelector('.listen')).toBeNull();
    await open(aNowPlaying({ is_playing: false, track: null }));
    expect(root().querySelector('.listen')).toBeNull();
  });

  it('does not parse strings from Spotify as HTML, and ignores URLs that are not https', async () => {
    const track = aTrack({
      name: '<img src=x>',
      spotify_url: 'javascript:alert(1)',
      album_art_url: 'http://a.example/',
    });
    await open(aNowPlaying({ track }));
    expect(root().querySelector('.track')?.textContent).toBe('<img src=x>');
    expect(root().querySelector('.art, a')).toBeNull();
  });

  it('marks only fixed text as English, because the language of track and artist names is unknown', async () => {
    const langOf = (selector: string) => root().querySelector(selector)?.closest('[lang]')?.getAttribute('lang');
    await open(aNowPlaying());
    expect(['.label', '.track', '.artist', 'a.card'].map(langOf)).toEqual(['en', '', '', '']);
    await open(aNowPlaying({ is_playing: false, track: null }));
    expect(['.label', '.idle'].map(langOf)).toEqual(['en', 'en']);
  });

  it('adds no line for a missing artist, and does not end the label with "by"', async () => {
    await open(aNowPlaying({ track: aTrack({ artist: '' }) }));
    expect(root().querySelector('.artist')).toBeNull();
    expect(card().getAttribute('aria-label')).toBe('Now playing: Midnight Drive (opens in Spotify)');
  });

  it("shows the last played track with its time in the viewer's time zone", async () => {
    const at = (month: number, year = 2026) => new Date(Date.UTC(year, month, 5, 0, 4)).toISOString();
    const last = (played_at: string | null) => aNowPlaying({ is_playing: false, played_at });
    givenResponses(last(at(7, 2025)), last(null));
    await open(last(at(7)));
    expect(card().textContent).toBe('LAST PLAYED · Aug 5 09:04 GMT+9Midnight DriveNeon DistrictLISTEN ON SPOTIFY');
    expect(root().querySelector('time')?.dateTime).toBe(at(7));
    expect(card().getAttribute('aria-label')).toContain('Last played (Aug 5 09:04 GMT+9): ');
    expect(root().querySelector('.eq')).toBeNull();
    await advance(30 * SECOND);
    expect(card().textContent).toContain('Aug 5, 2025 09:04 GMT+9');
    await advance(30 * SECOND);
    expect(card().textContent).toBe('LAST PLAYEDMidnight DriveNeon DistrictLISTEN ON SPOTIFY');
  });

  it.each([
    ['dark', 'dark', null],
    ['light', 'light', null],
    ['auto', 'dark', 'light'],
  ])(
    'adds the Spotify logo in a color that fits the background of the theme (%s)',
    async (theme, color, lightColor) => {
      await open(aNowPlaying(), `theme=${theme}`);
      const logo = root().querySelector('.logo');
      expect([logo?.getAttribute('src'), logo?.getAttribute('alt')]).toEqual([
        `/spotify-logo.svg?theme=${color}`,
        'Spotify',
      ]);
      const light = root().querySelector('source')?.getAttribute('srcset') ?? null;
      expect(light).toBe(lightColor && `/spotify-logo.svg?theme=${lightColor}`);
    },
  );

  it('says that nothing is playing when there is no track', async () => {
    await open(aNowPlaying({ is_playing: false, track: null }));
    expect(card().textContent).toBe('NOTHING PLAYINGNothing is playing right now');
  });

  it('keeps the elements while the content is the same (so that focus is not lost) and redraws for a new track', async () => {
    const next = aNowPlaying({ track: aTrack({ id: 'track-2', name: 'Next' }) });
    givenResponses(aNowPlaying({ fetched_at: 'later' }), next);
    await open(aNowPlaying());
    const first = card();
    await advance(30 * SECOND);
    expect(card()).toBe(first);
    await advance(30 * SECOND);
    expect(card().textContent).toContain('Next');
  });
});

describe('the SVG card and the HTML card', () => {
  it.each([
    ['a playing track', aNowPlaying()],
    ['the last played track', aNowPlaying({ is_playing: false, played_at: '2025-08-05T00:04:00Z' })],
    ['no track', aNowPlaying({ is_playing: false, track: null })],
    ['a failure', null],
  ])('say the same for %s', async (_name, nowPlaying) => {
    await open(nowPlaying);
    const svg = new DOMParser().parseFromString(
      nowPlaying
        ? renderNowPlayingCard({ nowPlaying, artDataUri: null, theme: 'auto', timeZone: 'Asia/Tokyo', cardWidth: 460 })
        : renderUnavailableCard('auto', 460),
      'image/svg+xml',
    );
    const texts = [...svg.querySelectorAll('text:not([aria-hidden], [display="none"] *)')].map(
      (node) => node.textContent,
    );
    const html = [...root().querySelectorAll('.label, .track, .artist, .listen, .idle')].map(
      (node) => node.textContent,
    );
    expect(html).toEqual(texts);
    const speech = card().getAttribute('aria-label')?.replace(STRINGS.openInSpotify, '') ?? html.at(-1);
    expect(svg.documentElement.getAttribute('aria-label')).toBe(speech);
  });
});

describe('appearance', () => {
  const styles = (pageQuery = '') => {
    const params = new URLSearchParams(pageQuery);
    return cardStyles(readEmbedOptions((name) => params.get(name) ?? undefined));
  };

  it('loads only the artwork and the logo, and no other files from its CSS', async () => {
    await open(aNowPlaying(), 'theme=dark');
    const loaded = [...root().querySelectorAll('[src], [srcset]')].map(
      (node) => node.getAttribute('src') ?? node.getAttribute('srcset'),
    );
    expect(loaded).toEqual([ART_300, '/spotify-logo.svg?theme=dark']);
    expect(css()).not.toMatch(/url\(|@import/);
  });

  it('keeps the artwork in the vertical middle of a card with long text', () => {
    expect(styles()).toMatch(/\.art, \.art-ph \{[^}]*align-self: center/);
  });

  it('wraps artist names instead of truncating them', () => {
    expect(styles()).toMatch(/\.artist \{[^}]*overflow-wrap: anywhere/);
    expect(styles()).not.toContain('ellipsis');
  });

  it('never underlines the title, and shows hover and focus on the card itself', () => {
    expect(styles()).not.toContain('underline');
    expect(styles()).toContain('a.card:hover { border-color:');
    expect(styles()).toContain('a.card:focus-visible { outline:');
  });

  it('follows the viewer by default, and dark and light fix the theme', () => {
    expect(styles('theme=nope')).toContain('@media (prefers-color-scheme: light)');
    expect(styles('theme=dark')).toContain(`--np-bg: ${THEMES.dark.bg}`);
    expect(styles('theme=dark')).not.toContain('prefers-color-scheme');
  });

  it('shrinks to fit the content, and fills the frame only with full', () => {
    expect(styles()).toContain('width: fit-content;');
    expect(styles('max_width=full')).toContain('width: 100%;');
  });

  it('stacks the artwork above the text below 238px, and says that the frame is too small below 118px (logo of 80px)', () => {
    expect(styles()).toContain('@media (width < 238px) {\n  .main { flex-direction: column;');
    expect(styles()).toContain('@media (width < 118px) { .root { display: none; } .too-small { display: block; } }');
  });

  it('keeps the "too small" text outside the card that the script replaces, in the colors of the theme', async () => {
    givenResponses(aNowPlaying({ track: aTrack({ name: 'Second Song' }) }));
    await open(aNowPlaying(), 'theme=light');
    await advance(30 * SECOND);
    expect(card().textContent).toContain('Second Song');
    const tooSmall = document.querySelector('body > p.too-small');
    expect(tooSmall?.textContent).toBe(STRINGS.tooSmall.join(' '));
    expect(tooSmall?.getAttribute('lang')).toBe('en');
    expect(css()).toContain(`.root, .too-small { --np-bg: ${THEMES.light.bg}`);
  });

  it('hides a card taller than the iframe, tells the height that it needs, and shows the next one that fits', async () => {
    givenResponses(aNowPlaying({ track: aTrack({ name: 'Second Song' }) }));
    cardBottom = 260.4;
    await open(aNowPlaying());
    expect(root().classList.contains('too-low')).toBe(true);
    expect(logged('error')).toContain('The iframe is 240px high, but this card needs 261px');
    vi.mocked(console.error).mockClear(); // support.ts fails the test on unexpected errors
    cardBottom = 240;
    await advance(30 * SECOND);
    expect(card().textContent).toContain('Second Song');
    expect(root().classList.contains('too-low')).toBe(false);
  });

  it('makes the background transparent with transparent=true', () => {
    expect(styles('transparent=true')).toContain('--np-bg: transparent');
  });

  it.each([
    ['full', '100%'],
    ['100', 'min(240px, 100%)'],
    ['9999', 'min(1920px, 100%)'],
    ['10abc', 'min(460px, 100%)'],
  ])('turns max_width=%s into %s', (value, width) => {
    expect(styles(`max_width=${value}`)).toContain(`max-width: ${width};`);
  });
});

it.each([
  ['README.md', 'docs/embedding.md'],
  ['docs/ja/README.md', 'docs/ja/embedding.md'],
])('the snippets in %s are also in %s, which can have more variants', (readme, details) => {
  const snippets = (file: string) =>
    [...readFileSync(file, 'utf8').matchAll(/^ *(\S.*https:\/\/your-worker\.example\/(?:badge\.svg|embed).*)$/gm)]
      .map(([, line]) => line)
      .filter((line) => /^[[<]/.test(line ?? ''));
  expect(snippets(readme)).toHaveLength(2);
  expect(snippets(details)).toEqual(expect.arrayContaining(snippets(readme)));
});

describe.each(['docs/embedding.md', 'docs/ja/embedding.md'])('the options in %s', (file) => {
  const text = readFileSync(file, 'utf8');
  const rows = [...text.matchAll(/^\| `([a-z_]+)` \| (.+) \| (.+) \|$/gm)].map(
    ([, name = '', values = '', initial = '']) => ({ name, values, initial }),
  );
  const row = (name: string) => rows.find((r) => r.name === name) ?? { values: '', initial: '' };
  const range = (name: string) => (/(\d+)\D+(\d+)/.exec(row(name).values) ?? []).slice(1).map(Number);
  const initial = (name: string) => Number(row(name).initial.replaceAll('`', ''));
  const read = (name: string, value: string) => readEmbedOptions((key) => (key === name ? value : undefined));

  it('are the query parameters that /embed reads', () => {
    const source = readFileSync('src/render/embedOptions.ts', 'utf8');
    const names = [...source.matchAll(/query\('([a-z_]+)'\)/g)].map(([, name]) => name);
    expect(rows.map((r) => r.name).sort()).toEqual([...new Set(names)].sort());
  });

  it('have the range and default of max_width and refresh', () => {
    const values = (name: string, pick: (options: ReturnType<typeof read>) => unknown) =>
      ['0', '99999', ''].map((value) => pick(read(name, value)));
    expect(values('max_width', (o) => o.maxWidth)).toEqual([...range('max_width'), initial('max_width')]);
    expect(values('refresh', (o) => o.refreshSeconds)).toEqual([...range('refresh'), initial('refresh')]);
  });
});

describe('updates', () => {
  it.each([
    ['', 30],
    ['refresh=1', 30],
    ['refresh=60', 60],
    ['refresh=10abc', 30],
  ])(
    'load the page again every so often (%s: %d seconds), after the card that the server drew',
    async (pageQuery, seconds) => {
      givenResponses(aNowPlaying());
      await open(aNowPlaying(), pageQuery);
      expect(fetches()).toBe(0);
      await advance(seconds * SECOND - 1);
      expect(fetches()).toBe(0);
      await advance(1);
      expect(fetches()).toBe(1);
      expect(callsTo('')[0]?.url).toBe(location.href);
    },
  );

  it('stop while the tab is hidden and resume at once when it is visible, in a single cycle', async () => {
    givenResponses(aNowPlaying());
    await open(aNowPlaying());
    await setHidden(true);
    await advance(300 * SECOND);
    expect(fetches()).toBe(0);
    await setHidden(false);
    expect(fetches()).toBe(1);
    await setHidden(true);
    await setHidden(false);
    expect(fetches()).toBe(2);
    await advance(30 * SECOND);
    expect(fetches()).toBe(3);
  });

  it('double the interval after consecutive failures and reset it after a success', async () => {
    givenResponses(500, 500, aNowPlaying());
    await open(aNowPlaying());
    await advance((30 + 60) * SECOND);
    expect(fetches()).toBe(2);
    await advance(119 * SECOND);
    expect(fetches()).toBe(2);
    await advance(1 * SECOND);
    expect(fetches()).toBe(3);
    await advance(30 * SECOND);
    expect(fetches()).toBe(4);
  });

  it('keep a drawn track until the third failure in a row, then say that it could not be loaded', async () => {
    givenResponses(500, 500, 500, aNowPlaying());
    await open(aNowPlaying());
    await advance((30 + 60) * SECOND);
    expect(card().textContent).toContain('Midnight Drive');
    await advance(120 * SECOND);
    expect(card().textContent).toContain('Could not load the track');
    await advance(240 * SECOND);
    expect(card().textContent).toContain('Midnight Drive');
  });

  it('say at once that the track could not be loaded when Retry-After is longer than the interval', async () => {
    respondTo('/embed', () => new Response('', { status: 503, headers: { 'Retry-After': '31' } }));
    await open(aNowPlaying());
    await advance(30 * SECOND);
    expect(card().textContent).toContain('Could not load the track');
  });

  it('keep a drawn track when Retry-After is not longer than the interval', async () => {
    respondTo('/embed', () => new Response('', { status: 503, headers: { 'Retry-After': '30' } }));
    await open(aNowPlaying());
    await advance(30 * SECOND);
    expect(card().textContent).toContain('Midnight Drive');
  });

  it('show the card of a 429 (the track that the Worker has cached) and wait for Retry-After', async () => {
    const later = aNowPlaying({ track: aTrack({ name: 'Second Song' }) });
    respondTo('/embed', () => new Response(pageFor(later, query), { status: 429, headers: { 'Retry-After': '60' } }));
    await open(aNowPlaying());
    await advance(30 * SECOND);
    expect(card().textContent).toContain('Second Song');
    await advance(59 * SECOND);
    expect(fetches()).toBe(1);
    await advance(1 * SECOND);
    expect(fetches()).toBe(2);
    expect(card().textContent).toContain('Second Song');
  });

  it('say that the track could not be loaded when a 429 has no cached track', async () => {
    respondTo('/embed', () => new Response(pageFor(null, query), { status: 429, headers: { 'Retry-After': '60' } }));
    await open(aNowPlaying());
    await advance(30 * SECOND);
    expect(card().textContent).toContain('Could not load the track');
  });

  it('wait for Retry-After even when the tab becomes visible again', async () => {
    respondTo('/embed', () => new Response('', { status: 503, headers: { 'Retry-After': '600' } }));
    await open(aNowPlaying());
    await advance(30 * SECOND);
    await setHidden(true);
    await setHidden(false);
    await advance(599 * SECOND);
    expect(fetches()).toBe(1);
    await advance(1 * SECOND);
    expect(fetches()).toBe(2);
  });

  it('are aborted after 10 seconds without a response', async () => {
    respondTo('/embed', () => new Promise<Response>(() => {}));
    await open(aNowPlaying());
    await advance(30 * SECOND);
    const signal = callsTo('/embed')[0]?.init?.signal;
    await advance(9_999);
    expect(signal?.aborted).toBe(false);
    await advance(1);
    expect(signal?.aborted).toBe(true);
  });

  it('stop once the card is removed from the page', async () => {
    givenResponses(aNowPlaying());
    await open(aNowPlaying());
    root().remove();
    await advance(300 * SECOND);
    await setHidden(false);
    expect(fetches()).toBe(0);
  });
});
