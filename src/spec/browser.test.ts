// @vitest-environment jsdom
/** public/embed.js。/embed・デモ画面・他サイトのカードは、すべてこのスクリプトが描く。実際のソースを jsdom で動かす。 */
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
/** 貼ったサイトの閲覧者全員が読み込むので、大きさに上限を置く（gzip で 8KB。2026-12-14 は約 7.2KB） */
const MAX_GZIP_BYTES = 8 * 1024;

let hidden = false;
/** 動かしたスクリプトの listener。jsdom の document はファイル内で共有されるので、テストごとに外す */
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

/** <script src="…/embed.js" data-*> を貼ったのと同じ状態で動かす。 */
async function embed(attributes: Record<string, string> = {}, src = 'https://card.example/embed.js') {
  const script = document.createElement('script');
  script.type = 'text/plain'; // jsdom に読み込ませない
  script.src = src;
  for (const [name, value] of Object.entries(attributes)) script.setAttribute(`data-${name}`, value);
  document.body.append(script);
  Object.defineProperty(document, 'currentScript', { configurable: true, value: script });
  // eslint-disable-next-line @typescript-eslint/no-implied-eval -- 配るファイルをそのまま動かすため
  (new Function(SOURCE) as () => void)();
  await advance(0);
}

const advance = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const host = () => document.querySelector('.now-playing-embed');
const shadow = () => {
  const root = host()?.shadowRoot;
  if (!root) throw new Error('カードがありません');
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

/** 応答を順に返す（最後のものを繰り返す）。数値ならそのステータスの失敗。 */
function givenResponses(...responses: (NowPlayingResponse | number)[]) {
  let i = 0;
  respondTo('/api/now-playing', () => {
    const next = responses[Math.min(i++, responses.length - 1)] ?? 500;
    return typeof next === 'number' ? new Response('{}', { status: next }) : jsonOk(next);
  });
}

describe('カードの中身', () => {
  it('曲を表示し、カード全体を Spotify へのリンクにする', async () => {
    givenResponses(aNowPlaying());
    await embed();
    expect(card().textContent).toBe('NOW PLAYINGMidnight DriveNeon District');
    expect(card().getAttribute('href')).toBe('https://open.spotify.com/track/track-1');
    expect(card().getAttribute('rel')).toBe('noopener noreferrer');
    expect(card().getAttribute('aria-label')).toBe('再生中: Midnight Drive / Neon District（Spotifyで開く）');
    expect(shadow().querySelector<HTMLImageElement>('.art')?.src).toBe(ART_300);
  });

  it('API の文字列は HTML として解釈せず、https でない URL は使わない', async () => {
    const track = aTrack({ name: '<img src=x>', spotify_url: 'javascript:alert(1)', album_art_url: 'http://a.example/' });
    givenResponses(aNowPlaying({ track }));
    await embed();
    expect(shadow().querySelector('.track')?.textContent).toBe('<img src=x>');
    expect(shadow().querySelector('.art, a')).toBeNull();
  });

  it('アーティストが空なら、行を作らず「曲名 / 」でも終わらせない', async () => {
    givenResponses(aNowPlaying({ track: aTrack({ artist: '' }) }));
    await embed();
    expect(shadow().querySelector('.artist')).toBeNull();
    expect(card().getAttribute('aria-label')).toBe('再生中: Midnight Drive（Spotifyで開く）');
  });

  it('再生していなければ、最後に聴いた曲と時刻を出す', async () => {
    const at = (month: number, year = 2026) => new Date(year, month, 5, 9, 4).toISOString();
    const last = (played_at: string | null) => aNowPlaying({ is_playing: false, played_at });
    givenResponses(last(at(7)), last(at(7, 2025)), last(null));
    await embed();
    expect(card().textContent).toBe('LAST PLAYED · 8/5 09:04Midnight DriveNeon District');
    expect(shadow().querySelector('time')?.dateTime).toBe(at(7));
    expect(card().getAttribute('aria-label')).toContain('最後に再生（8/5 09:04）: ');
    expect(shadow().querySelector('.eq')).toBeNull();
    await advance(30 * SECOND);
    expect(card().textContent).toContain('2025/8/5 09:04');
    await advance(30 * SECOND);
    expect(card().textContent).toBe('LAST PLAYEDMidnight DriveNeon District');
  });

  it.each([
    ['dark', 'dark', null],
    ['light', 'light', null],
    ['auto', 'dark', 'light'],
  ])('曲には Spotify のロゴを、テーマ（%s）の背景に合う色で添える', async (theme, color, lightColor) => {
    const url = (name: string) => `https://card.example/spotify-logo.svg?theme=${name}`;
    givenResponses(aNowPlaying());
    await embed({ theme });
    expect(shadow().querySelector<HTMLImageElement>('.logo')).toMatchObject({ src: url(color), alt: 'Spotify' });
    expect(shadow().querySelector('source')?.srcset ?? null).toBe(lightColor && url(lightColor));
  });

  it('曲が無ければ「再生していません」を出す', async () => {
    givenResponses(aNowPlaying({ is_playing: false, track: null }));
    await embed();
    expect(card().textContent).toBe('NOTHING PLAYING再生していません');
  });

  it('同じ内容なら要素を作り直さず（フォーカスを失わせない）、曲が変われば描き直す', async () => {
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

describe('置き場所と見た目の指定', () => {
  beforeEach(() => givenResponses(aNowPlaying()));

  it('配る大きさは上限に収まる', () => {
    expect(gzipSync(SOURCE).length).toBeLessThanOrEqual(MAX_GZIP_BYTES);
  });

  it('ページに直接貼ったカードは同じタブで、iframe の中のカードは新しいタブで開く', async () => {
    await embed();
    expect(card().getAttribute('target')).toBeNull();
    document.body.innerHTML = '';
    const top = vi.spyOn(window, 'self', 'get').mockReturnValue({} as Window & typeof globalThis);
    await embed();
    expect(card().getAttribute('target')).toBe('_blank');
    top.mockRestore();
  });

  it('アーティスト名は省略せずに折り返す', async () => {
    await embed();
    expect(css()).toMatch(/\.artist \{[^}]*overflow-wrap: anywhere/);
    expect(css()).not.toContain('ellipsis');
  });

  it('リンクを選んだときだけ、曲名に下線を引く', async () => {
    await embed();
    expect(css()).toContain('a.card:hover .track, a.card:focus-visible .track { text-decoration: underline;');
  });

  it('data-target の中に置き、無ければスクリプトの直後に置く', async () => {
    document.body.innerHTML = '<div id="slot"></div>';
    await embed({ target: '#slot' });
    expect(document.querySelector('#slot > .now-playing-embed')).not.toBeNull();
  });

  it.each(['#', '#2024', '#missing'])('data-target="%s" でも、スクリプトの直後に描く', async (target) => {
    await embed({ target });
    expect(host()?.previousElementSibling?.tagName).toBe('SCRIPT');
    expect(console.warn).toHaveBeenCalled();
  });

  it('API は embed.js と同じ場所のものを使う（クエリが付いていても）', async () => {
    await embed({}, 'https://card.example/sub/embed.js?v=1#x');
    expect(callsTo('')[0]?.url).toBe('https://card.example/sub/api/now-playing');
  });

  it('テーマは閲覧者の設定に合わせるのが既定。dark と light は固定する', async () => {
    await embed({ theme: 'nope' });
    expect(css()).toContain('@media (prefers-color-scheme: light)');
    document.body.innerHTML = '';
    await embed({ theme: 'dark' });
    expect(css()).toContain(`--np-bg: ${THEMES.dark.bg}`);
    expect(css()).not.toContain('prefers-color-scheme');
  });

  it('幅は中身に合わせて縮み、full のときだけ親の幅に広げる', async () => {
    await embed();
    expect(css()).toContain('width: fit-content;');
    document.body.innerHTML = '';
    await embed({ 'max-width': 'full' });
    expect(css()).toContain('width: 100%;');
  });

  it('data-transparent="true" で背景を透過する', async () => {
    await embed({ transparent: 'true' });
    expect(css()).toContain('--np-bg: transparent');
  });

  it.each([
    ['full', '100%'],
    ['100', '240px'],
    ['9999', '1920px'],
    ['10abc', '460px'],
  ])('data-max-width="%s" は %s', async (value, width) => {
    await embed({ 'max-width': value });
    expect(css()).toContain(`max-width: ${width};`);
  });

  it.each([
    ['1', 10],
    ['60', 60],
    ['10abc', 30],
  ])('data-refresh="%s" は %d 秒ごと', async (value, seconds) => {
    await embed({ refresh: value });
    await advance(seconds * SECOND - 1);
    expect(fetches()).toBe(1);
    await advance(1);
    expect(fetches()).toBe(2);
  });
});

describe('取得の方針', () => {
  it('タブが非表示の間は取得せず、戻ったらすぐ取り直す。周期は1本のまま', async () => {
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

  it('続けて失敗したら間隔を倍々に伸ばし、成功したら戻す', async () => {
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

  it('最初の失敗では「取得できませんでした」を出し、描いた後の失敗は3回続くまで前の曲を残す', async () => {
    givenResponses(500, aNowPlaying(), 500, 500, 500, aNowPlaying());
    await embed();
    expect(card().textContent).toContain('取得できませんでした');
    await advance(60 * SECOND);
    expect(card().textContent).toContain('Midnight Drive');
    await advance((30 + 60) * SECOND);
    expect(card().textContent).toContain('Midnight Drive');
    await advance(120 * SECOND);
    expect(card().textContent).toContain('取得できませんでした');
    await advance(240 * SECOND);
    expect(card().textContent).toContain('Midnight Drive');
  });

  it('Retry-After の間は、タブを戻しても取得しない', async () => {
    respondTo('/api/now-playing', () => new Response('{}', { status: 429, headers: { 'Retry-After': '600' } }));
    await embed();
    await setHidden(true);
    await setHidden(false);
    await advance(599 * SECOND);
    expect(fetches()).toBe(1);
    await advance(1 * SECOND);
    expect(fetches()).toBe(2);
  });

  it('応答しない取得は 10 秒で打ち切る', async () => {
    respondTo('/api/now-playing', () => new Promise<Response>(() => {}));
    await embed();
    const signal = callsTo('/api/now-playing')[0]?.init?.signal;
    await advance(9_999);
    expect(signal?.aborted).toBe(false);
    await advance(1);
    expect(signal?.aborted).toBe(true);
  });

  it('カードがページから取り除かれたら、取得をやめる', async () => {
    givenResponses(aNowPlaying());
    await embed();
    host()?.remove();
    await advance(300 * SECOND);
    await setHidden(false);
    expect(fetches()).toBe(1);
  });
});

describe('embed.js はビルドを通さないので、サーバー側と同じ値を持つ', () => {
  it('文言・色・フォント・ジャケットのサイズ・インジケータの動き', () => {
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
