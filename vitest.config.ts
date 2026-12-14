import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/spec/**/*.test.ts'],
    // support.ts を import し忘れたテストファイルでも、モックと環境変数を残さない
    restoreMocks: true,
    unstubEnvs: true,
    unstubGlobals: true,
    coverage: {
      // テストから読まれないファイルも数える。public/embed.js は jsdom の上で文字列として動かすので、ここでは測れない
      // （振る舞いは src/spec/browser.test.ts が確かめる）
      include: ['src/**/*.ts'],
      exclude: ['src/spec/**', 'src/**/*.d.ts'],
      // cobertura は GitHub のカバレッジ機能（actions/upload-code-coverage）が読む形式。今のリポジトリでは使えないので、
      // 成果物に残すだけにしている（CONTRIBUTING.md の「カバレッジ」）
      reporter: ['text', 'html', 'json-summary', 'cobertura'],
      // 網羅率を上げるための値ではなく、テストの無い経路を大きく足す変更を止めるための値。
      // 2026-12-14 の実測（文 92.01%・分岐 84.01%・関数 92.04%・行 93.34%）から4ポイントほど下に置く
      thresholds: { statements: 88, branches: 80, functions: 88, lines: 89 },
    },
  },
});
