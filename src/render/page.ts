/** iframe 用のページ（/embed）。カードは public/embed.js が描く。JavaScript が動かないときは /badge.svg を出す。 */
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
<main>
<script src="/embed.js" ${attributes.join(' ')}></script>
${renderNoscriptCard(theme)}
</main>
</body>
</html>
`;
}

/**
 * JavaScript が動かないときのカード。サーバーが描く /badge.svg を、README に貼るときと同じく /open へのリンクにする。
 * 画像の幅は狭い画面に合わせて縮む。public/index.html にも同じものを書いている（一致は spec で確かめている）。
 */
export function renderNoscriptCard(theme: PageThemeName): string {
  const light = theme === 'auto' ? '<source media="(prefers-color-scheme: light)" srcset="/badge.svg?theme=light">' : '';
  const src = `/badge.svg?theme=${theme === 'light' ? 'light' : 'dark'}`;
  return `<noscript><a href="/open" target="_blank" rel="noopener noreferrer"><picture>${light}<img src="${src}" alt="Spotify で聴いている曲（Spotifyで開く）" style="max-width: 100%; height: auto"></picture></a></noscript>`;
}

function pageCss(theme: PageThemeName, transparent: boolean): string {
  const base = 'body { margin: 0; padding: 16px; }';
  if (transparent) return base;
  const background = (name: 'dark' | 'light') => `body { background: ${THEMES[name].bg}; }`;
  if (theme !== 'auto') return `${base} ${background(theme)}`;
  return `${base} ${background('dark')} @media (prefers-color-scheme: light) { ${background('light')} }`;
}
