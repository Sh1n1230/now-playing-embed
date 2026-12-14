/**
 * GET /embed — iframe 用のページ。
 *
 * カードは public/embed.js が描く。ここは、クエリを embed.js の data-* に写した HTML を返すだけで、
 * Spotify は呼ばない。値の検査（範囲の丸めなど）も embed.js に任せる。
 */
import type { Context } from 'hono';
import { EMBED_PAGE_CSP } from '../http/securityHeaders.js';
import { renderEmbedPage } from '../render/page.js';
import { resolveThemeOption } from '../render/theme.js';

export function embedRoute(c: Context) {
  c.header('Content-Security-Policy', EMBED_PAGE_CSP);
  return c.html(
    renderEmbedPage({
      theme: resolveThemeOption(c.req.query('theme')),
      transparent: c.req.query('transparent') === 'true',
      maxWidth: c.req.query('max_width'),
      refresh: c.req.query('refresh'),
    })
  );
}
