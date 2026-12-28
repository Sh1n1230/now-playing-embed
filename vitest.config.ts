import { defineConfig } from 'vitest/config';
import { FICTIONAL_LOGO } from './src/spec/fixtures.js';
import { spotifyLogo } from './tools/spotifyLogo.js';

export default defineConfig({
  plugins: [spotifyLogo(() => FICTIONAL_LOGO)],
  test: {
    include: ['src/spec/**/*.test.ts'],
    // Do not leak mocks and environment variables even from test files that forget to import support.ts
    restoreMocks: true,
    unstubEnvs: true,
    unstubGlobals: true,
    coverage: {
      // Count files that no test loads, too
      include: ['src/**/*.ts'],
      exclude: ['src/spec/**', 'src/**/*.d.ts'],
      // cobertura is the format that GitHub's code coverage feature (actions/upload-code-coverage) reads. It is not available
      // for this repository yet, so the file is only kept as an artifact (CONTRIBUTING.md, "Coverage")
      reporter: ['text', 'html', 'json-summary', 'cobertura'],
      // Not a target to raise coverage, but a floor that stops changes from adding large untested paths.
      // About 4 points below the values measured on 2026-12-14 (statements 92.01%, branches 84.01%, functions 92.04%, lines 93.34%)
      thresholds: { statements: 88, branches: 80, functions: 88, lines: 89 },
    },
  },
});
