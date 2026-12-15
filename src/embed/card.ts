/** Draws the HTML card. What it says comes from src/render/content.ts, as for the SVG card. */
import { CARD_ART_SIZE, albumArtAtSize } from '../render/albumArt.js';
import { LABEL_SEPARATOR, describeCard, type CardContent } from '../render/content.js';
import { BARS } from '../render/equalizer.js';
import { STRINGS } from '../render/strings.js';
import type { ThemeName } from '../render/theme.js';
import type { NowPlayingResponse } from '../types/index.js';
import type { EmbedOptions } from './options.js';

type Appearance = Pick<EmbedOptions, 'base' | 'theme'>;

/** Strings from the API always go in through textContent (never let them be parsed as HTML). */
function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

/** For fixed text. Screen readers then read it as English, while the names of tracks and artists keep an unknown language (start.ts). */
function inEnglish<T extends HTMLElement>(node: T): T {
  node.lang = 'en';
  return node;
}

/** Use URLs from the API only if they are https (keeps javascript: and the like out of href). */
const isHttps = (url: string) => /^https:\/\//i.test(url);

/** Draws the "could not load" card when nowPlaying is null. The time is in the time zone of the viewer's device. */
export function renderCard(nowPlaying: NowPlayingResponse | null, appearance: Appearance): HTMLElement {
  const content = describeCard(nowPlaying);
  const { track } = content;
  const card = track && isHttps(track.spotify_url) ? renderLink(track.spotify_url, content.speech) : el('div', 'card');

  const body = el('div', 'body');
  body.append(renderLabel(content, nowPlaying?.played_at ?? ''));
  if (track) {
    card.append(renderArt(track.album_art_url));
    body.append(el('p', 'track', track.name));
    if (track.artist) body.append(el('p', 'artist', track.artist));
    body.append(renderLogo(appearance));
  } else {
    body.append(inEnglish(el('p', 'idle', content.message)));
  }
  card.append(body);
  return card;
}

function renderLink(url: string, speech: string): HTMLAnchorElement {
  const link = el('a', 'card');
  link.href = url;
  // Spotify refuses to be displayed inside a frame, so open a new tab from an iframe.
  // A card placed directly on a page opens in the same tab, so that the back button works
  if (window.self !== window.top) link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.setAttribute('aria-label', speech + STRINGS.openInSpotify);
  return link;
}

function renderLabel({ playing, label, when }: CardContent, playedAt: string): HTMLElement {
  const node = inEnglish(el('div', playing ? 'label live' : 'label'));
  if (playing) {
    const bars = el('span', 'eq');
    bars.append(...BARS.map(() => el('i')));
    node.append(bars);
  }
  const text = el('span', '', when ? label + LABEL_SEPARATOR : label);
  if (when) {
    const time = el('time', '', when);
    time.dateTime = playedAt;
    text.append(time);
  }
  node.append(text);
  return node;
}

/** The artwork is decorative. The aria-label of the link covers it for screen readers. */
function renderArt(url: string): HTMLElement {
  if (!isHttps(url)) {
    const placeholder = el('div', 'art-ph', STRINGS.noArt);
    placeholder.setAttribute('aria-hidden', 'true');
    return placeholder;
  }
  const img = el('img', 'art');
  // On a page with embed.js, the policy of that page applies, and the browser could tell Spotify's CDN which site shows the card
  img.setAttribute('referrerpolicy', 'no-referrer');
  img.src = albumArtAtSize(url, CARD_ART_SIZE);
  img.alt = '';
  img.decoding = 'async';
  return img;
}

/** The Spotify logo, which must accompany track information. White on dark, black on light (auto follows the viewer's setting). */
function renderLogo({ base, theme }: Appearance): HTMLElement {
  const logoUrl = (name: ThemeName) => `${base}/spotify-logo.svg?theme=${name}`;
  const picture = el('picture');
  if (theme === 'auto') {
    const light = el('source');
    light.media = '(prefers-color-scheme: light)';
    light.srcset = logoUrl('light');
    picture.append(light);
  }
  const img = el('img', 'logo');
  img.src = logoUrl(theme === 'auto' ? 'dark' : theme);
  img.alt = 'Spotify';
  picture.append(img);
  return picture;
}
