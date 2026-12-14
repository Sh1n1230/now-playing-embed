/** ルーティングと共通のミドルウェア。バインディングは入口（src/worker.ts）が渡す。 */
import { Hono, type Context } from 'hono';
import { cors } from 'hono/cors';
import { config } from './config.js';
import { collectNowPlaying } from './core/collect.js';
import { handleError, sendError, sendLiveJson } from './http/respond.js';
import type { RateLimiter } from './http/rateLimit.js';
import {
  CROSS_ORIGIN_RESOURCE_POLICY,
  EMBEDDABLE_PATHS,
  HSTS,
  PERMISSIONS_POLICY,
  REFERRER_POLICY,
} from './http/securityHeaders.js';
import { badgeRoute } from './routes/badge.js';
import { embedRoute } from './routes/embed.js';
import { logoRoute } from './routes/logo.js';
import { openRoute, redirectToSpotify } from './routes/open.js';

export function createApp(rateLimiter?: RateLimiter): Hono {
  const app = new Hono();

  app.use(async (c, next) => {
    await next();
    c.header('X-Content-Type-Options', 'nosniff');
    // /embed は他サイトの iframe に入れてもらうためのページなので、ここだけフレーム禁止を外す
    if (c.req.path !== '/embed') c.header('X-Frame-Options', 'DENY');
    c.header('Referrer-Policy', REFERRER_POLICY);
    c.header('Permissions-Policy', PERMISSIONS_POLICY);
    if (EMBEDDABLE_PATHS.includes(c.req.path)) {
      c.header('Cross-Origin-Resource-Policy', CROSS_ORIGIN_RESOURCE_POLICY);
    }
    if (new URL(c.req.url).protocol === 'https:') c.header('Strict-Transport-Security', HSTS);
  });

  app.use(
    cors({
      // Workers の環境変数はリクエスト時に解決されるので、毎回読む
      origin: (origin) => {
        const allowed = config.corsOrigins;
        if (allowed.includes('*')) return '*';
        return allowed.includes(origin) ? origin : null;
      },
      allowMethods: ['GET', 'HEAD', 'OPTIONS'],
      // ここに書かないと、他オリジンの embed.js から読めない
      exposeHeaders: ['Retry-After'],
    })
  );

  // Spotify を呼ばないものは、レート制限の対象にしない
  app.get('/health', (c) => c.json({ status: 'ok' }));
  app.get('/embed', embedRoute);
  app.get('/spotify-logo.svg', logoRoute);
  // GitHub の README の画像は camo が代わりに取りに来る。接続元の IP ごとに数えると、README を見た全員が同じ枠を
  // 使い切ってカードが出なくなるので、これも対象にしない。Spotify を呼ぶ回数は collectNowPlaying() が抑える
  app.get('/badge.svg', badgeRoute);

  if (rateLimiter) {
    app.use(async (c, next) => {
      const decision = await rateLimiter(c);
      if (!decision.allowed) return rateLimited(c, decision.retryAfterSeconds);
      return next();
    });
  }

  app.get('/api/now-playing', async (c) => sendLiveJson(c, await collectNowPlaying()));
  app.get('/open', openRoute);

  app.onError(handleError);
  app.notFound((c) => sendError(c, 404, 'not_found', 'Not found'));
  return app;
}

function rateLimited(c: Context, retryAfterSeconds: number): Response {
  c.header('Retry-After', String(retryAfterSeconds));
  if (c.req.path === '/open') return redirectToSpotify(c);
  return sendError(c, 429, 'rate_limited', 'Too many requests, please try again later.');
}
