/** iframe 用のページ（/embed）。カードは public/embed.js が描く。JavaScript が動かないときは /badge.svg を出す。 */
import { escapeXml } from './text.js';
import type { ThemeOption } from './theme.js';

export interface EmbedPageInput {
  theme: ThemeOption;
  transparent: boolean;
  /** embed.js の data-max-width と data-refresh。検査は embed.js がする */
  maxWidth?: string | undefined;
  refresh?: string | undefined;
}

/**
 * ページの背景は塗らない（塗ると、カードの外側まで iframe の枠いっぱいに色が付く）。
 * color-scheme はいつも light dark にする。テーマ名だと、埋め込み先と配色が違う場合に iframe のキャンバスが
 * 不透明になって、背景が透けない。余白の 4px は、カードのフォーカスの枠が切れないようにするため。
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
 * JavaScript が動かないときのカード。サーバーが描く /badge.svg を、README に貼るときと同じく /open へのリンクにする。
 * 画像の幅は狭い画面に合わせて縮む。public/index.html にも同じものを書いている（一致は spec で確かめている）。
 */
export function renderNoscriptCard(theme: ThemeOption): string {
  return `<noscript><a href="/open" target="_blank" rel="noopener noreferrer"><img src="/badge.svg?theme=${theme}" alt="Spotify で聴いている曲（Spotifyで開く）" style="max-width: 100%; height: auto"></a></noscript>`;
}
