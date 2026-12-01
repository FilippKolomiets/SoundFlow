import {defineConfig, devices} from '@playwright/test';

const real = process.env.SF_E2E_REAL === 'true';
const port = real ? '3000' : '3001';
const baseURL = process.env.SF_E2E_BASE_URL ?? ('http://localhost:' + port);
const executablePath = process.env.SF_BROWSER_PATH;

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: real ? 'real.spec.ts' : 'soundflow.spec.ts',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: {
    baseURL,
    trace: 'retain-on-failure',
    launchOptions: executablePath ? {executablePath} : {},
  },
  projects: [
    {name: 'chromium', use: {...devices['Desktop Chrome']}},
  ],
  webServer: process.env.SF_E2E_BASE_URL ? undefined : {
    command: `node node_modules/vite/bin/vite.js --host 127.0.0.1 --port ${port} --strictPort --bypass-lock`,
    env: {VITE_USE_MOCK_API: real ? 'false' : 'true'},
    url: baseURL,
    reuseExistingServer: false,
  },
});
