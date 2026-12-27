// cf uses this for dev and build. The files in public/, including the generated embed-refresh.js, are served before the Worker (headers are in public/_headers)
import { cloudflare } from '@cloudflare/vite-plugin';
import { defineConfig } from 'vite';
import { FICTIONAL_LOGO } from './src/spec/fixtures.js';
import { embedScript } from './tools/embedScript.js';
import { spotifyLogo } from './tools/spotifyLogo.js';

// `--mode e2e` builds with a fictional logo, so that the tests never connect to Spotify. Never deploy that build
export default defineConfig(({ mode }) => ({
  plugins: [embedScript(), spotifyLogo(mode === 'e2e' ? () => FICTIONAL_LOGO : undefined), cloudflare()],
}));
