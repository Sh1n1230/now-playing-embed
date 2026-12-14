// cf が dev と build に使う。デモ画面と embed.js（public/）は、Worker より先に配信される（ヘッダーは public/_headers）
import { cloudflare } from '@cloudflare/vite-plugin';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [cloudflare()],
});
