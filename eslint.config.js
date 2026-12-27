// @ts-check
import eslint from '@eslint/js';
import { defineConfig } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig(
  {
    ignores: [
      '.cloudflare/',
      '.wrangler/',
      'coverage/',
      'playwright-report/',
      'test-results/',
      'public/embed-refresh.js',
    ],
  },
  {
    files: [
      'src/**/*.ts',
      'tools/**/*.ts',
      'e2e/**/*.ts',
      'playwright.config.ts',
      'cloudflare.config.ts',
      'vite.config.ts',
      'vitest.config.ts',
    ],
    extends: [eslint.configs.recommended, tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  // ES modules that run on Node, such as this configuration file
  {
    files: ['*.js'],
    extends: [eslint.configs.recommended],
    languageOptions: {
      globals: globals.node,
    },
  },
);
