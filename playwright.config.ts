import { defineConfig, devices } from '@playwright/test';

// The tests use a site that is already built: `npm run example`, or any other in STUDY_SITE.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 4,
  timeout: 20_000,
  reporter: 'line',
  outputDir: 'test-results',
  use: { baseURL: 'http://127.0.0.1:4179/deep/down/', trace: 'retain-on-failure' },
  webServer: {
    command: 'node e2e/serve.mjs 4179',
    url: 'http://127.0.0.1:4179/deep/down/index.html',
    reuseExistingServer: false,
  },
  projects: [
    { name: 'wide', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
});
