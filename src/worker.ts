/**
 * Entry point of the Cloudflare Worker. Configured in cloudflare.config.ts.
 *
 * Static Assets serves public/ before the Worker (headers are in public/_headers).
 */
import type { ExecutionContext, RateLimit } from '@cloudflare/workers-types';
import { createApp } from './app.js';
import { MissingConfigError, missingEnv } from './config.js';
import { analyzeCorsOrigins, corsNotice } from './corsOrigins.js';
import { bindingRateLimiter } from './http/rateLimit.js';
import { analyzeTimeZone } from './timeZone.js';

interface Env {
  RATE_LIMITER?: RateLimit;
}

let app: ReturnType<typeof createApp> | null = null;

export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext): Response | Promise<Response> {
    // Bindings do not change within an isolate, so build the app once, on the first request
    if (!app) {
      reportConfig(env);
      app = createApp(env.RATE_LIMITER && bindingRateLimiter(env.RATE_LIMITER));
    }
    return app.fetch(request, env, ctx);
  },
};

/** Logs missing and wrong settings. Requests are not blocked (/health and the failure card work without secrets). */
function reportConfig(env: Env): void {
  const missing = missingEnv();
  if (missing.length > 0) console.error('[config]', new MissingConfigError(missing).message);
  if (!env.RATE_LIMITER) {
    console.warn('[rate-limit] No RATE_LIMITER binding, so requests are not limited. Check cloudflare.config.ts.');
  }
  const { problem: timeZoneProblem } = analyzeTimeZone(process.env['TIME_ZONE']);
  if (timeZoneProblem) console.warn('[config]', timeZoneProblem);
  const { origins, problems } = analyzeCorsOrigins(process.env['CORS_ORIGIN']);
  for (const problem of problems) console.warn('[cors]', problem);
  // Isolates are recreated often, so this repeats even for intended settings. Not a warning
  const notice = corsNotice(origins);
  if (notice) console.info('[cors]', notice);
}
