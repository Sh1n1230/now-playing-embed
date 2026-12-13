/** iframe 用のページ（/embed）。カードは public/embed.js が描く。 */
import { escapeXml } from './text.js';
import { THEMES, type PageThemeName } from './theme.js';

export interface EmbedPageInput {
  theme: PageThemeName;
  transparent: boolean;
  /** embed.js の data-max-width と data-refresh。検査は embed.js がする */
  maxWidth?: string | undefined;
  refresh?: string | undefined;
}

/**
 * 透過と auto では color-scheme を light dark にする。テーマ名だと、埋め込み先と配色が違う場合に
 * iframe のキャンバスが不透明になって背景が透けない。
 */
export function renderEmbedPage({ theme, transparent, maxWidth, refresh }: EmbedPageInput): string {
  const attributes = [
    `data-theme="${theme}"`,
    transparent ? 'data-transparent="true"' : '',
    maxWidth === undefined ? '' : `data-max-width="${escapeXml(maxWidth)}"`,
    refresh === undefined ? '' : `data-refresh="${escapeXml(refresh)}"`,
  ].filter(Boolean);

  return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="${transparent || theme === 'auto' ? 'light dark' : theme}">
<title>Now Playing</title>
<style>${pageCss(theme, transparent)}</style>
</head>
<body>
<script src="/embed.js" ${attributes.join(' ')}></script>
</body>
</html>
`;
}

function pageCss(theme: PageThemeName, transparent: boolean): string {
  const base = 'body { margin: 0; padding: 16px; }';
  if (transparent) return base;
  const background = (name: 'dark' | 'light') => `body { background: ${THEMES[name].bg}; }`;
  if (theme !== 'auto') return `${base} ${background(theme)}`;
  return `${base} ${background('dark')} @media (prefers-color-scheme: light) { ${background('light')} }`;
}
