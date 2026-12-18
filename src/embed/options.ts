/**
 * The options of embed.js, read from the attributes of its tag.
 *
 *   <script src="https://your-worker.example/embed.js"
 *           data-target="#now-playing"
 *           data-theme="dark"></script>
 *
 * data-target: CSS selector of the element to put the card in. Default: right after the script
 * data-theme: auto (default; follows the dark or light setting of the viewer's OS) | dark | light
 * data-max-width: maximum width of the card, which shrinks to fit its content. A number from 240 to 1920 (px), or full (fill the parent). Default 460
 * data-transparent="true": make the background transparent
 * data-refresh: seconds between requests. 30 to 3600, default 30
 */
import { NOW_PLAYING_TTL_SECONDS } from '../cache/ttl.js';
import { MAX_WIDTH } from '../render/layout.js';
import { resolveThemeOption, type ThemeOption } from '../render/theme.js';

export interface EmbedOptions {
  /** Where embed.js was loaded from, without a trailing slash. The API and the logo are next to it */
  base: string;
  target: string | null;
  theme: ThemeOption;
  transparent: boolean;
  /** px, or full to fill the parent */
  maxWidth: number | 'full';
  refreshMs: number;
}

export function readOptions(script: HTMLScriptElement): EmbedOptions {
  const maxWidth = script.getAttribute('data-max-width');
  return {
    // Resolve as a URL instead of replacing strings (so that a query, a fragment, or a subpath in src cannot confuse it)
    base: new URL('.', script.src).href.replace(/\/$/, ''),
    target: script.getAttribute('data-target'),
    theme: resolveThemeOption(script.getAttribute('data-theme') ?? undefined),
    transparent: script.getAttribute('data-transparent') === 'true',
    maxWidth: maxWidth === 'full' ? 'full' : clamp(maxWidth, 240, 1920, MAX_WIDTH),
    // setInterval and setTimeout treat anything above about 24.8 days as 0, so there is an upper limit
    refreshMs:
      clamp(script.getAttribute('data-refresh'), NOW_PLAYING_TTL_SECONDS, 3600, NOW_PLAYING_TTL_SECONDS) * 1000,
  };
}

/** Only digits count as a number (10abc, 1e3, and so on become the default). */
function clamp(value: string | null, min: number, max: number, initial: number): number {
  return value !== null && /^\d+$/.test(value) ? Math.min(Math.max(Number(value), min), max) : initial;
}
