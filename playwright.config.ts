import { defineConfig } from '@playwright/test'

const baseURL = process.env.TEST_URL || 'http://127.0.0.1:3191'

export default defineConfig({
  testMatch: '**/tests/*.spec.ts',
  timeout: 75000,
  expect: { timeout: 13000 },
  use: { baseURL, trace: 'retain-on-failure' },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
  webServer: process.env.TEST_URL ? undefined : {
    command: 'node server/index.ts',
    env: { PORT: '3191', DATA_DIR: 'test-results/data', PUBLIC_URL: '' },
    url: baseURL + '/health',
  },
})
