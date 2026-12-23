import fs from 'node:fs';
import { defineConfig } from '@playwright/test';

const SYSTEM_CHROME = '/usr/bin/google-chrome';
const useSystemChrome = !process.env.CI && fs.existsSync(SYSTEM_CHROME);
const isSugarPush = process.env.PLAYWRIGHT_BRAND === 'sugarpush';

export default defineConfig({
  testDir: './tests',
  testIgnore: isSugarPush ? ['**/regression.spec.ts', '**/hero-*.spec.ts'] : ['**/sugarpush-smoke.spec.ts', '**/organizer-builder.spec.ts', '**/board-landing.spec.ts'],
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    headless: true,
    launchOptions: useSystemChrome ? { executablePath: SYSTEM_CHROME } : undefined,
  },
  webServer: {
    command: isSugarPush
      ? 'VITE_BRAND=sugarpush VITE_OUT_DIR=dist-sugarpush npx vite preview --host 127.0.0.1 --port 4173 --strictPort'
      : 'npx vite preview --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 15_000,
  },
  projects: [
    {
      name: 'desktop',
      use: { viewport: { width: 1280, height: 900 } },
    },
    {
      name: 'mobile',
      use: { viewport: { width: 375, height: 812 }, isMobile: true },
    },
  ],
});
