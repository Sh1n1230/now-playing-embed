/** Page for iframes (/embed). embed.js (src/embed) draws the card. Without JavaScript, shows /badge.svg. */
import { escapeXml } from './text.js';
import type { ThemeOption } from './theme.js';

export interface EmbedPageInput {
  theme: ThemeOption;
  transparent: boolean;
  /** data-max-width and data-refresh of embed.js, which validates them */
  maxWidth?: string | undefined;
  refresh?: string | undefined;
}

/**
 * The page has no background (it would color the whole iframe, beyond the card).
 * color-scheme is always light dark. With the name of a theme, the canvas of the iframe becomes opaque when the host page
 * uses another color scheme, and the background no longer shows through. The 4px padding keeps the focus ring of the card from being cut off.
 */
export function renderEmbedPage({ theme, transparent, maxWidth, refresh }: EmbedPageInput): string {
  const attributes = [
    `data-theme="${theme}"`,
    transparent ? 'data-transparent="true"' : '',
    maxWidth === undefined ? '' : `data-max-width="${escapeXml(maxWidth)}"`,
    refresh === undefined ? '' : `data-refresh="${escapeXml(refresh)}"`,
  ].filter(Boolean);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>Now Playing</title>
<style>body { margin: 0; padding: 4px; }</style>
</head>
<body>
<main>
<script src="/embed.js" ${attributes.join(' ')}></script>
${renderNoscriptCard(theme)}
</main>
</body>
</html>
`;
}

/**
 * Card for when JavaScript does not run: /badge.svg from the server, linked to /open as in a README.
 * The image shrinks on narrow screens. public/index.html contains the same markup (a spec checks that they match).
 */
export function renderNoscriptCard(theme: ThemeOption): string {
  return `<noscript><a href="/open" target="_blank" rel="noopener noreferrer"><img src="/badge.svg?theme=${theme}" alt="Now playing on Spotify (opens in Spotify)" style="max-width: 100%; height: auto"></a></noscript>`;
}
