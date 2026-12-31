import { defineConfig } from '@playwright/test';

const PORT = 4180;
export default defineConfig({
  testDir: '.',
  outputDir: '../../out/browser', // a picture and a recording of every step, only for tests that fail
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  // channel: the Chrome that is already on the computer, so there is no browser to download or keep up to date.
  use: {
    baseURL: `http://127.0.0.1:${PORT}/`,
    channel: 'chrome',
    reducedMotion: 'reduce',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node serve.ts',
    port: PORT,
    env: { PORT: String(PORT) },
    timeout: 60_000,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
  },
});
