/**
 * Keeps the card of /embed up to date. The server draws the card (src/render/page.ts), and this only loads the page again and
 * swaps in its card. It never sees the playback state in any other form.
 */
import { formatDateTime } from '../render/dateTime.js';
import { keepCardFitting } from './fit.js';
import { startPolling } from './polling.js';

export function startRefresh(document: Document): void {
  const root = document.querySelector<HTMLElement>('main.root');
  if (!root) return;
  const unavailable = document.querySelector<HTMLTemplateElement>('template#unavailable');
  if (root.firstElementChild) localizeTime(root.firstElementChild);
  const checkFit = keepCardFitting(root);

  const show = (card: Element | null) => {
    const next = card ?? unavailable?.content.firstElementChild?.cloneNode(true);
    if (!(next instanceof Element)) return;
    localizeTime(next);
    // If nothing changed, leave the DOM alone (rebuilding it would lose keyboard focus and the reading position of screen readers)
    if (root.firstElementChild?.outerHTML === next.outerHTML) return;
    root.replaceChildren(next);
    checkFit();
  };

  startPolling({
    url: document.location.href,
    refreshMs: Number(root.dataset['refresh']) * 1000,
    isActive: () => root.isConnected,
    read: async (res) => {
      const page = new DOMParser().parseFromString(await res.text(), 'text/html');
      const card = page.querySelector('main.root > .card');
      if (!card) throw new Error('The page has no card');
      return document.importNode(card, true);
    },
    show,
  });
}

/**
 * The server can only write the time in its own time zone (TIME_ZONE). Rewrite it in the time zone of the viewer's device,
 * in the text and in the description for screen readers.
 */
function localizeTime(card: Element): void {
  const time = card.querySelector('time');
  const date = new Date(time?.dateTime ?? NaN);
  if (!time || Number.isNaN(date.getTime())) return;
  const local = formatDateTime(date, undefined);
  const link = card.matches('a') ? card : null;
  const label = link?.getAttribute('aria-label');
  if (link && label && time.textContent) link.setAttribute('aria-label', label.replace(time.textContent, local));
  time.textContent = local;
}
