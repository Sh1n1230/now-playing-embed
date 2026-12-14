// cf uses this for dev and build. The demo page and embed.js (public/) are served before the Worker (headers are in public/_headers)
import { cloudflare } from '@cloudflare/vite-plugin';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [cloudflare()],
});
