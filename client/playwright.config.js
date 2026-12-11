import { defineConfig } from '@playwright/test';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const port = 5188;
export default defineConfig({
  testDir: './e2e',
  testMatch: 'workspace.spec.js',
  fullyParallel: true,
  outputDir: join(tmpdir(), 'hireflow-playwright-results'),
  use: {
    baseURL: 'http://127.0.0.1:' + port,
    browserName: 'chromium',
    launchOptions: process.env.HIREFLOW_BROWSER ? { executablePath: process.env.HIREFLOW_BROWSER } : {},
  },
  webServer: {
    command: 'npm run ' + (process.env.HIREFLOW_PREVIEW ? 'preview' : 'dev') + ' -- --host 127.0.0.1 --port ' + port + ' --strictPort',
    env: { VITE_DATA_MODE: 'mock' },
    url: 'http://127.0.0.1:' + port,
    reuseExistingServer: false,
  },
});
