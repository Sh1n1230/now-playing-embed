/**
 * The options of /embed, read from its query.
 *
 *   <iframe src="https://your-worker.example/embed?theme=dark&max_width=400">
 *
 * theme: auto (default; follows the dark or light setting of the viewer's OS) | dark | light
 * max_width: maximum width of the card, which shrinks to fit its content. A number from 240 to 1920 (px), or full (fill the frame). Default 460
 * transparent=true: make the background transparent
 * refresh: seconds between updates. 30 to 3600, default 30
 */
import { NOW_PLAYING_TTL_SECONDS } from '../cache/ttl.js';
import { MAX_WIDTH } from './layout.js';
import { resolveThemeOption, type ThemeOption } from './theme.js';

export interface EmbedOptions {
  theme: ThemeOption;
  transparent: boolean;
  /** px, or full to fill the frame */
  maxWidth: number | 'full';
  refreshSeconds: number;
}

/** @param query Returns the value of a query parameter, or undefined if it is missing */
export function readEmbedOptions(query: (name: string) => string | undefined): EmbedOptions {
  const maxWidth = query('max_width');
  return {
    theme: resolveThemeOption(query('theme')),
    transparent: query('transparent') === 'true',
    maxWidth: maxWidth === 'full' ? 'full' : clamp(maxWidth, 240, 1920, MAX_WIDTH),
    // Not shorter than the Worker reuses a result (it would only get the same answer). setTimeout treats anything above
    // about 24.8 days as 0, so there is an upper limit too
    refreshSeconds: clamp(query('refresh'), NOW_PLAYING_TTL_SECONDS, 3600, NOW_PLAYING_TTL_SECONDS),
  };
}

/** Only digits count as a number (10abc, 1e3, and so on become the default). */
function clamp(value: string | undefined, min: number, max: number, initial: number): number {
  return value !== undefined && /^\d+$/.test(value) ? Math.min(Math.max(Number(value), min), max) : initial;
}
