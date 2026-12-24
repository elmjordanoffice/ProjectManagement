import { defineConfig } from '@playwright/test';

/**
 * The production walk (docs/deploy.md): the real image, as a host runs it. Build it first, then
 * `ALMODEER_IMAGE=<its name> pnpm walk`. It needs Docker on Linux, whose containers can share the
 * machine's own network, and openssl.
 */
export default defineConfig({
  testDir: '.',
  outputDir: '../test-results/production',
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  timeout: 300_000,
  expect: { timeout: 20_000 },
  use: {
    trace: 'off',
    screenshot: 'only-on-failure',
    locale: 'en-GB',
    timezoneId: 'Asia/Riyadh',
    viewport: { width: 1440, height: 900 },
    // The certificate in front is made for the run, by an authority no browser knows.
    ignoreHTTPSErrors: true,
    launchOptions: { env: { ...process.env, LANG: process.env.LANG || 'C.UTF-8' } },
  },
});
