// @ts-check
import eslint from '@eslint/js';
import { defineConfig } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig(
  {
    ignores: ['.cloudflare/', '.wrangler/', 'coverage/'],
  },
  {
    files: ['src/**/*.ts', 'tools/**/*.ts', 'cloudflare.config.ts', 'vite.config.ts'],
    extends: [eslint.configs.recommended, tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  // ES5 scripts served to browsers as they are (not covered by TypeScript)
  {
    files: ['public/**/*.js'],
    extends: [eslint.configs.recommended],
    languageOptions: {
      ecmaVersion: 5,
      sourceType: 'script',
      globals: globals.browser,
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
