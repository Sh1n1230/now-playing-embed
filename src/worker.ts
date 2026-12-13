/**
 * Cloudflare Workers の入口。設定は cloudflare.config.ts。
 *
 * public/ は Static Assets として Worker より先に配信される（ヘッダーは public/_headers）。
 */
import type { ExecutionContext, RateLimit } from '@cloudflare/workers-types';
import { createApp } from './app.js';
import { MissingConfigError, missingEnv } from './config.js';
import { analyzeCorsOrigins, corsNotice } from './corsOrigins.js';
import { bindingRateLimiter } from './http/rateLimit.js';

interface Env {
  RATE_LIMITER?: RateLimit;
}

let app: ReturnType<typeof createApp> | null = null;

export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext): Response | Promise<Response> {
    // バインディングは isolate 内で不変なので、最初のリクエストで一度だけ組み立てる
    if (!app) {
      reportConfig(env);
      app = createApp(env.RATE_LIMITER && bindingRateLimiter(env.RATE_LIMITER));
    }
    return app.fetch(request, env, ctx);
  },
};

/** 設定の漏れと誤りをログで知らせる。リクエストは止めない（/health と失敗時のカードは Secrets が無くても返せる）。 */
function reportConfig(env: Env): void {
  const missing = missingEnv();
  if (missing.length > 0) console.error('[config]', new MissingConfigError(missing).message);
  if (!env.RATE_LIMITER) {
    console.warn('[rate-limit] RATE_LIMITER のバインディングが無いため、回数を制限せずに動きます。cloudflare.config.ts を確かめてください。');
  }
  const { origins, problems } = analyzeCorsOrigins(process.env['CORS_ORIGIN']);
  for (const problem of problems) console.warn('[cors]', problem);
  // isolate は頻繁に作り直されるので、意図した設定でも繰り返し出る。警告にはしない
  const notice = corsNotice(origins);
  if (notice) console.info('[cors]', notice);
}
