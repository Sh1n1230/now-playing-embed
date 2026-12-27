/**
 * Shows the card only while the whole of it fits in the height of the iframe. The site that adds the iframe chooses its size, and
 * the card gets taller with long titles, so without this the bottom (the link to Spotify, or even the logo) could be cut off.
 * CSS cannot compare the two heights. It handles the width, and viewers without JavaScript (src/render/cardStyles.ts).
 */
import { TOO_LOW_CLASS } from '../render/tooLow.js';

/** @returns Checks again. Call it after replacing the card */
export function keepCardFitting(root: HTMLElement): () => void {
  const window = root.ownerDocument.defaultView;
  if (!window) return () => undefined;
  let reported = 0;
  // A scroll bar would change the width while measuring. The card is never shown where it would need one
  root.ownerDocument.documentElement.style.overflow = 'hidden';

  const check = () => {
    const card = root.firstElementChild;
    // 0 while the page hides the iframe
    if (!card || window.innerHeight === 0) return;
    // Whole pixels, as the height of an iframe is. The small margin is for floating point only.
    // .too-low keeps the layout of the card, so that it can still be measured while it is hidden
    const needed = Math.ceil(card.getBoundingClientRect().bottom - 0.01);
    const tooLow = needed > window.innerHeight;
    root.classList.toggle(TOO_LOW_CLASS, tooLow);
    // For whoever adds the iframe. Say it again only if a card needs even more
    if (tooLow && needed > reported) {
      reported = needed;
      console.error(
        `[now-playing-embed] The iframe is ${window.innerHeight}px high, but this card needs ${needed}px. Increase its height.`,
      );
    }
  };

  // The height also changes after the page is drawn, when the logo loads or the width of the iframe changes
  const observer = new window.ResizeObserver(check);
  const observeCard = () => {
    observer.disconnect();
    if (root.firstElementChild) observer.observe(root.firstElementChild);
    check();
  };
  window.addEventListener('resize', check);
  observeCard();
  return observeCard;
}
