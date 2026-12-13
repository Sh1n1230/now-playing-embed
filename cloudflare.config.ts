// Cloudflare Workers の設定 — https://developers.cloudflare.com/cf/projects/cloudflare-config/
//
// 秘密情報（SPOTIFY_*）はここに書かない。`npm run setup` が .dev.vars に書き、`npm run deploy` が一緒に送る。
import { bindings, defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'now-playing-embed',
    entrypoint: 'src/worker.ts',
    compatibilityDate: '2026-10-01',
    // Buffer と、Secrets・env を process.env に入れるために必要
    compatibilityFlags: ['nodejs_compat'],
    observability: { enabled: true },
    env: {
      // embed.js を貼るサイトのオリジン。カンマ区切りで複数書ける（例: 'https://a.example,https://b.example'）。
      // 空なら、ほかのサイトの embed.js からは読めない（/embed と /badge.svg は使える）
      CORS_ORIGIN: bindings.text(''),
      // 接続元の IP ごとに 60 秒あたり 100 リクエストまで（src/http/rateLimit.ts の RATE_LIMIT と同じ値）
      RATE_LIMITER: bindings.rateLimit({
        // 同じアカウントの中で、ほかの Worker と回数を共有しないための番号
        namespace: '1002',
        simple: { limit: 100, period: 60 },
      }),
    },
  },
});
