// Cloudflare Workers の設定 — https://developers.cloudflare.com/cf/projects/cloudflare-config/
//
// 秘密情報（SPOTIFY_*）の値はここに書かない。`npm run setup` が .dev.vars に書き、`npm run deploy` が一緒に送る。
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
      // 名前だけを宣言する。宣言しないと、cf dev は .dev.vars の値を Worker に渡さない。
      // src/config.ts の REQUIRED_ENV と同じ（一致は spec で確かめている）
      SPOTIFY_CLIENT_ID: bindings.secret(),
      SPOTIFY_CLIENT_SECRET: bindings.secret(),
      SPOTIFY_REFRESH_TOKEN: bindings.secret(),
      // 接続元の IP ごとに 60 秒あたり 100 リクエストまで（src/http/rateLimit.ts の RATE_LIMIT と同じ値）
      RATE_LIMITER: bindings.rateLimit({
        // 同じアカウントの中で、ほかの Worker と回数を共有しないための番号
        namespace: '1002',
        simple: { limit: 100, period: 60 },
      }),
    },
  },
});
