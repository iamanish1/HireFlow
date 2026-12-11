import { defineConfig } from '@playwright/test';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const api = 'http://127.0.0.1:5190/api';
const browser = 'http://127.0.0.1:5191';

export default defineConfig({
  testDir: './e2e',
  testMatch: 'api.spec.js',
  outputDir: join(tmpdir(), 'hireflow-api-playwright-results'),
  timeout: 45000,
  workers: 1,
  use: {
    baseURL: browser,
    browserName: 'chromium',
    launchOptions: process.env.HIREFLOW_BROWSER ? { executablePath: process.env.HIREFLOW_BROWSER } : {},
  },
  webServer: [
    {
      cwd: '../server', command: 'node test/fixtures/browser-api.js',
      url: api + '/health', timeout: 120000, reuseExistingServer: false,
    },
    {
      command: 'npm run dev -- --host 127.0.0.1 --port 5191',
      env: { VITE_API_BASE_URL: api, VITE_DATA_MODE: 'api' },
      url: browser, reuseExistingServer: false,
    },
  ],
});
