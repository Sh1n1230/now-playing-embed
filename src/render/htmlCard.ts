/**
 * The HTML card of /embed, drawn on the server. What it says comes from content.ts, as for the SVG card.
 *
 * Track information leaves the Worker only inside a card like this or the SVG card, always with the Spotify logo and a link
 * to the track (Developer Policy II.4). There is no JSON of the playback state (#98).
 */
import { LABEL_SEPARATOR, describeCard, type CardContent } from './content.js';
import { BARS } from './equalizer.js';
import { ARROW_PATH } from './linkBack.js';
import { STRINGS } from './strings.js';
import { escapeXml } from './text.js';
import type { ThemeOption } from './theme.js';
import type { NowPlayingResponse } from '../types/index.js';

/** Escapes text and attribute values. Strings from Spotify must never be parsed as HTML. */
const esc = escapeXml;

/** Use URLs from Spotify only if they are https (keeps javascript: and the like out of href and src). */
const isHttps = (url: string) => /^https:\/\//i.test(url);

/**
 * Draws the "could not load" card when nowPlaying is null.
 * @param timeZone Time zone of the time. The script of /embed rewrites it to that of the viewer's device (src/embed)
 */
export function renderHtmlCard(nowPlaying: NowPlayingResponse | null, theme: ThemeOption, timeZone?: string): string {
  const content = describeCard(nowPlaying, timeZone);
  const { track } = content;
  const label = renderLabel(content, nowPlaying?.played_at ?? '');
  if (!track) {
    return `<div class="card"><div class="body">${label}<p class="idle" lang="en">${esc(content.message)}</p></div></div>`;
  }
  const artist = track.artist ? `<p class="artist">${esc(track.artist)}</p>` : '';
  // The badge has its own name for screen readers, because a card that is not a link has no aria-label to say "explicit".
  // No space before it, so that it does not go to a line of its own when the title wraps
  const badge = track.explicit
    ? `<span class="explicit" role="img" aria-label="Explicit" lang="en">${esc(STRINGS.explicitBadge)}</span>`
    : '';
  const body = `<div class="body">${label}<p class="track">${esc(track.name)}${badge}</p>${artist}${renderLogo(theme)}</div>`;
  const inner = `<div class="main">${renderArt(track.album_art_url)}${body}</div>`;
  if (!isHttps(track.spotify_url)) return `<div class="card">${inner}</div>`;
  // Spotify refuses to be displayed inside a frame, so open a new tab
  return `<a class="card" href="${esc(track.spotify_url)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(content.speech + STRINGS.openInSpotify)}">${inner}${renderLinkBand()}</a>`;
}

/**
 * The band that names the link, which only a card that links to Spotify has (src/render/linkBack.ts).
 * The aria-label of the link already says where it goes, so screen readers skip the band.
 */
function renderLinkBand(): string {
  const arrow = `<svg viewBox="-0.15 -0.15 1.3 1.3" aria-hidden="true"><path d="${ARROW_PATH}"/></svg>`;
  return `<span class="listen" lang="en" aria-hidden="true">${esc(STRINGS.listenOnSpotify)}${arrow}</span>`;
}

/** Fixed text is marked as English. Screen readers keep an unknown language for the names of tracks and artists. */
function renderLabel({ playing, label, when }: CardContent, playedAt: string): string {
  const bars = playing ? `<span class="eq">${BARS.map(() => '<i></i>').join('')}</span>` : '';
  const time = when ? `${LABEL_SEPARATOR}<time datetime="${esc(playedAt)}">${esc(when)}</time>` : '';
  return `<div class="${playing ? 'label live' : 'label'}" lang="en">${bars}<span>${esc(label)}${time}</span></div>`;
}

/** The artwork is decorative. The aria-label of the link covers it for screen readers. */
function renderArt(url: string): string {
  if (!isHttps(url)) return `<div class="art-ph" aria-hidden="true" lang="en">${esc(STRINGS.noArt)}</div>`;
  return `<img class="art" src="${esc(url)}" alt="" decoding="async">`;
}

/** The Spotify logo, which must accompany track information. White on dark, black on light (auto follows the viewer's setting). */
function renderLogo(theme: ThemeOption): string {
  const logoUrl = (name: 'dark' | 'light') => `/spotify-logo.svg?theme=${name}`;
  const light = theme === 'auto' ? `<source media="(prefers-color-scheme: light)" srcset="${logoUrl('light')}">` : '';
  return `<picture>${light}<img class="logo" src="${logoUrl(theme === 'auto' ? 'dark' : theme)}" alt="Spotify"></picture>`;
}
