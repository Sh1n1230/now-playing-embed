// cf uses this for dev and build. The files in public/, including the generated embed-refresh.js, are served before the Worker (headers are in public/_headers)
import { cloudflare } from '@cloudflare/vite-plugin';
import { defineConfig } from 'vite';
import { embedScript } from './tools/embedScript.js';

export default defineConfig({
  plugins: [embedScript(), cloudflare()],
});
