/**
 * Parses CARD_WIDTH, the width of the image card (/badge.svg). It is the same for every track, so that the page around the card
 * does not move when the track changes (#121). The height is fixed too (src/render/card.ts).
 */
import { MAX_WIDTH } from './render/layout.js';

export const DEFAULT_CARD_WIDTH = MAX_WIDTH;
/** The fixed texts, the logo of the narrow layout, and the band with the link to Spotify still fit (render.test.ts checks it) */
export const MIN_CARD_WIDTH = 280;
/** About the width of a README on GitHub. A wider card would be shown shrunk there */
export const MAX_CARD_WIDTH = 800;

export interface CardWidthSetting {
  /** px */
  cardWidth: number;
  /** Mistake in the setting. Null if there is none */
  problem: string | null;
}

/** Whole pixels. Missing or empty means the default, and so does a value that cannot be used. */
export function analyzeCardWidth(raw: string | undefined): CardWidthSetting {
  const value = raw?.trim();
  if (!value) return { cardWidth: DEFAULT_CARD_WIDTH, problem: null };
  const cardWidth = /^\d+$/.test(value) ? Number(value) : NaN;
  if (cardWidth >= MIN_CARD_WIDTH && cardWidth <= MAX_CARD_WIDTH) return { cardWidth, problem: null };
  return {
    cardWidth: DEFAULT_CARD_WIDTH,
    problem: `CARD_WIDTH: using ${DEFAULT_CARD_WIDTH} because ${value} is not a whole number from ${MIN_CARD_WIDTH} to ${MAX_CARD_WIDTH}.`,
  };
}
