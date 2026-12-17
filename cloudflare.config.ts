// Cloudflare Workers configuration — https://developers.cloudflare.com/cf/projects/cloudflare-config/
//
// Never write the values of secrets (SPOTIFY_*) here. `npm run setup` writes them to .dev.vars, and `npm run deploy` sends them along.
import { bindings, defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'now-playing-embed',
    entrypoint: 'src/worker.ts',
    compatibilityDate: '2026-10-01',
    // Needed for Buffer, and to expose secrets and env through process.env
    compatibilityFlags: ['nodejs_compat'],
    observability: { enabled: true },
    env: {
      // Origins of the sites that use embed.js, separated by commas (for example 'https://a.example,https://b.example').
      // When empty, embed.js cannot read the API from other sites (/embed and /badge.svg still work)
      CORS_ORIGIN: bindings.text(''),
      // Time zone of the last played time on the SVG card, as an IANA name (for example 'Asia/Tokyo').
      // The cards on sites (embed.js) use the time zone of the viewer's device instead.
      // The variable of the same name in the shell or CI that builds sets it for one deployment without changing the default
      // here (docs/setup.md, "Settings"). GitHub Actions passes an unset variable as an empty string, hence || and not ??
      TIME_ZONE: bindings.text(process.env['TIME_ZONE'] || 'UTC'),
      // Only the names are declared. Without the declaration, cf dev does not pass the values in .dev.vars to the Worker.
      // Same as REQUIRED_ENV in src/config.ts (a spec checks that they match)
      SPOTIFY_CLIENT_ID: bindings.secret(),
      SPOTIFY_CLIENT_SECRET: bindings.secret(),
      SPOTIFY_REFRESH_TOKEN: bindings.secret(),
      // Up to 100 requests per 60 seconds for each client IP (same values as RATE_LIMIT in src/http/rateLimit.ts)
      RATE_LIMITER: bindings.rateLimit({
        // A number that keeps this counter separate from other Workers in the same account
        namespace: '1002',
        simple: { limit: 100, period: 60 },
      }),
    },
  },
});
