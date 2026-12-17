/** Routing and shared middleware. The entry point (src/worker.ts) passes in the bindings. */
import { Hono, type Context } from 'hono';
import { cors } from 'hono/cors';
import { config } from './config.js';
import { cachedNowPlaying, collectNowPlaying } from './core/collect.js';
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
    // /embed exists to be put in an iframe on other sites, so it is the only page that may be framed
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
      // Workers resolve environment variables per request, so read them every time
      origin: (origin) => {
        const allowed = config.corsOrigins;
        if (allowed.includes('*')) return '*';
        return allowed.includes(origin) ? origin : null;
      },
      allowMethods: ['GET', 'HEAD', 'OPTIONS'],
      // embed.js on other origins cannot read headers that are not listed here
      exposeHeaders: ['Retry-After'],
    }),
  );

  // Routes that never call Spotify are not rate limited
  app.get('/health', (c) => {
    // Monitoring must not get an old answer from a cache along the way
    c.header('Cache-Control', 'no-store');
    return c.json({ status: 'ok' });
  });
  app.get('/embed', embedRoute);
  app.get('/spotify-logo.svg', logoRoute);
  // camo fetches the images in GitHub READMEs on behalf of viewers. Counting by client IP would put every reader of a README
  // in one bucket and make the card disappear, so this is exempt too. collectNowPlaying() limits the calls to Spotify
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
  // The link on the card must lead to its track. The cache can tell which one without a call to Spotify
  if (c.req.path === '/open') return redirectToSpotify(c, cachedNowPlaying()?.track?.spotify_url);
  return sendError(c, 429, 'rate_limited', 'Too many requests, please try again later.');
}
