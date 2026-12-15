/** Puts the card on the page and keeps it up to date. /embed and the demo page draw their cards with this too. */
import type { NowPlayingResponse } from '../types/index.js';
import { renderCard } from './card.js';
import { readOptions, type EmbedOptions } from './options.js';
import { startPolling } from './polling.js';
import { cardStyles } from './styles.js';

export function startEmbed(script: HTMLScriptElement): void {
  const options = readOptions(script);
  const start = () => mountCard(script, options);
  // When loaded from <head> or before the data-target element, wait until the body has been parsed
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
}

function mountCard(script: HTMLScriptElement, options: EmbedOptions): void {
  const host = document.createElement('div');
  host.className = 'now-playing-embed';
  placeHost(host, script, options.target);

  const style = document.createElement('style');
  style.textContent = cardStyles(options);
  const container = document.createElement('div');
  container.className = 'root';
  // The fixed text of the card is in English. Declare it, so that screen readers read it as English even on pages in other languages.
  // The language of the track and artist names is unknown
  container.lang = 'en';
  host.attachShadow({ mode: 'open' }).append(style, container);

  // What was drawn last. If nothing changed, leave the DOM alone (rebuilding it would lose keyboard focus
  // and the reading position of screen readers)
  let drawn = '';
  const show = (nowPlaying: NowPlayingResponse | null) => {
    const card = renderCard(nowPlaying, options);
    if (card.outerHTML === drawn) return;
    drawn = card.outerHTML;
    container.replaceChildren(card);
  };
  startPolling({
    url: `${options.base}/api/now-playing`,
    refreshMs: options.refreshMs,
    isActive: () => host.isConnected,
    show,
  });
}

/** Inside the data-target element, or right after the script if there is none. */
function placeHost(host: HTMLElement, script: HTMLScriptElement, target: string | null): void {
  const mount = target ? findTarget(target) : null;
  if (mount) mount.append(host);
  // Nothing can be drawn inside <head>, so append to the end of the body
  else if (script.parentNode && script.parentNode !== document.head) script.after(host);
  else document.body.append(host);
}

function findTarget(selector: string): Element | null {
  let found: Element | null = null;
  try {
    found = document.querySelector(selector);
  } catch {
    // querySelector throws a SyntaxError for an invalid selector (such as "#" or an ID that starts with a digit).
    // Treat it like a selector that matches nothing
    console.warn(`[now-playing-embed] data-target is not a valid CSS selector: ${selector}`);
  }
  if (!found)
    console.warn(
      `[now-playing-embed] No element matches data-target, so the card is drawn next to the script: ${selector}`,
    );
  return found;
}
