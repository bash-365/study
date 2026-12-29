import { defineConfig, devices } from '@playwright/test';

// The tests use a site that is already built: `npm run example`, or any other in STUDY_SITE. With
// another STUDY_PORT, two sites can be tested at the same time.
const port = process.env.STUDY_PORT ?? '4179';
const base = `http://127.0.0.1:${port}/deep/down/`;
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 4,
  timeout: 20_000,
  reporter: 'line',
  outputDir: `test-results/${port}`,
  use: { baseURL: base, trace: 'retain-on-failure' },
  webServer: {
    command: `node e2e/serve.mjs ${port}`,
    url: `${base}index.html`,
    reuseExistingServer: false,
  },
  projects: [
    { name: 'wide', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
});
