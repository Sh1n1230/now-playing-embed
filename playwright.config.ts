import { defineConfig, devices } from '@playwright/test';

const CI = Boolean(process.env['CI']);

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: CI,
  // No retries. Nothing leaves this machine, so a test that fails now and then has a cause to fix
  retries: 0,
  reporter: CI ? [['list'], ['github']] : 'list',
  projects: [
    { name: 'chromium', use: devices['Desktop Chrome'] },
    // Tests of what depends on the browser engine. Only in CI, so that one browser is enough on your machine
    ...(CI
      ? [
          { name: 'firefox', use: devices['Desktop Firefox'], grep: /@every-browser/ },
          { name: 'webkit', use: devices['Desktop Safari'], grep: /@every-browser/ },
        ]
      : []),
  ],
});
