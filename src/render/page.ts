/** Page for iframes (/embed). The card is drawn here, and /embed-refresh.js (src/embed) keeps it up to date. */
import { PAGE_PADDING, TOO_SMALL_TEXT, cardStyles } from './cardStyles.js';
import type { EmbedOptions } from './embedOptions.js';
import { renderHtmlCard } from './htmlCard.js';
import type { NowPlayingResponse } from '../types/index.js';

export interface EmbedPageInput {
  options: EmbedOptions;
  /** null if it could not be loaded */
  nowPlaying: NowPlayingResponse | null;
  timeZone: string;
}

/**
 * The page has no background (it would color the whole iframe, beyond the card).
 * color-scheme is always light dark. With the name of a theme, the canvas of the iframe becomes opaque when the host page
 * uses another color scheme, and the background no longer shows through. The padding keeps the focus ring of the card from being cut off.
 *
 * The card does not take the language of the page. An empty lang means unknown, which is right for the names of tracks and artists.
 * htmlCard.ts marks the fixed text as English. The template is the card that the script shows after repeated failures.
 * .too-small stays outside .root, whose content the script replaces, and it is shown only in an iframe that is too small for the card.
 */
export function renderEmbedPage({ options, nowPlaying, timeZone }: EmbedPageInput): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>Now Playing</title>
<style>body { margin: 0; padding: ${PAGE_PADDING}px; }
${cardStyles(options)}</style>
</head>
<body>
<main class="root" lang="" data-refresh="${options.refreshSeconds}">${renderHtmlCard(nowPlaying, options.theme, timeZone)}</main>
<p class="too-small" lang="en">${TOO_SMALL_TEXT}</p>
<template id="unavailable">${renderHtmlCard(null, options.theme)}</template>
<script src="/embed-refresh.js"></script>
</body>
</html>
`;
}
