import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
export const E2E_DB = 'almodeer_e2e';
const PORT = 8788;
const url = (role: string) => `postgres://almodeer_${role}:almodeer_${role}@${process.env.PG_HOST ?? 'localhost:5432'}/${E2E_DB}`;

/**
 * End-to-end runs use the built web app (`pnpm build:web`) served by the real server, against a
 * fresh database seeded with the demo organisation.
 */
export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  timeout: 60_000,
  expect: { timeout: 10_000 },
  globalSetup: './global-setup.ts',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'off',
    locale: 'en-GB',
    timezoneId: 'Asia/Riyadh',
    // A UTF-8 locale, as on a person's computer: without one, Chromium names a download with an Arabic name "download".
    launchOptions: { env: { ...process.env, LANG: process.env.LANG || 'C.UTF-8' } },
  },
  webServer: {
    command: 'pnpm --filter @almodeer/server exec tsx src/index.ts',
    url: `http://localhost:${PORT}/healthz`,
    reuseExistingServer: false,
    timeout: 60_000,
    cwd: path.resolve(here, '../..'),
    env: {
      NODE_ENV: 'test',
      PORT: String(PORT),
      DATABASE_URL: url('app'),
      AUTH_DATABASE_URL: url('auth'),
      BETTER_AUTH_SECRET: 'e2e-secret-that-is-long-enough-for-better-auth',
      BETTER_AUTH_URL: `http://localhost:${PORT}`,
      APP_ORIGIN: `http://localhost:${PORT}`,
      ALMODEER_DEV_SIGNIN: '1',
      WEB_DIST: path.resolve(here, '../app/dist'),
      FILE_STORAGE_DIR: path.resolve(here, '.data/files'),
      FILE_ENCRYPTION_KEY: Buffer.alloc(32, 5).toString('base64'),
      FILE_SIGNING_SECRET: 'e2e-signing-secret-that-is-long-enough',
      // Deputy answers from hand-written fixtures (fixtures/index.ts), never a live model.
      AI_PROVIDER: 'fixture',
      AI_FIXTURES: path.resolve(here, 'fixtures/index.ts'),
      // The demo plan is dated around this day, so late tasks, this week's work and the workload stay the same in every run.
      ALMODEER_TODAY: '2027-03-10',
    },
  },
  projects: [
    { name: 'journeys', testMatch: /(journeys|reading|plan|startup|commitments|session|report-files)\.spec\.ts/, use: { viewport: { width: 1440, height: 900 } } },
    // The contract's journeys build on the reading and the approved plans that the journeys above walk
    // through from the demo as seeded. Files in a project run in name order, which would put living
    // before plan, reading and startup, so it is a second project of the same name: projects run in
    // the order listed, and --project=journeys runs both. A project dependency would not do: it runs
    // in full whatever file is asked for, and one failure in it skips every project after it.
    // Step 3b's journeys build on the approved plans and the contract's dates, so they run after living, in name order:
    // money.spec.ts (the budget, decisions and change requests), registers-drafting.spec.ts (drafting, gap checks, memory and
    // the plans drawn from the registers), then screens-registers.spec.ts (the register pages), which builds on what they leave.
    // Step 3c's custom reports (custom-reports.spec.ts) come first in name order, before the money journeys record acceptances;
    // the history question (journey C6, report-history.spec.ts) follows the contract's journeys, which send Payment request 1;
    // "Since you last looked" (journey C12, since.spec.ts) follows the others.
    { name: 'journeys', testMatch: /(living|money|registers-drafting|report-history|screens-registers|custom-reports|since)\.spec\.ts/, use: { viewport: { width: 1440, height: 900 } } },
    // Step 3c's report journeys (docs/reports-and-sponsor.md section 18.3) read the project as the reading and the contract's
    // dates leave it, with no acceptance recorded, which journey J2 above records. So they run on their own, on a fresh
    // database, and set up the rest they need themselves: `playwright test --project=reports`.
    { name: 'reports', testMatch: /\/reports\.spec\.ts$/, use: { viewport: { width: 1440, height: 900 } } },
    // Axe measures the settled page: entrance animations fade cards in, and text caught mid-fade reads as low contrast.
    { name: 'accessibility', testMatch: /accessibility\.spec\.ts/, use: { viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' } },
    // Step 3c's journeys of the status and the sponsor (C8 to C11), with the accessibility of their screens. They make the
    // database afresh before they start, so they read the status exactly as seeded, whatever ran before them.
    { name: 'sponsor', testMatch: /sponsor\.spec\.ts/, use: { viewport: { width: 1440, height: 900 } } },
    { name: 'screenshots', testMatch: /screenshots\.spec\.ts/ },
    // Visual regression (`pnpm --filter @almodeer/e2e visual`). It seeds the database afresh before its first picture.
    // Chromium sees only the fonts the app bundles (fonts/fonts.conf) and smooths text without hinting
    // or colour fringes, so a picture made on one Linux machine matches the same picture made on another.
    {
      name: 'visual',
      testMatch: /visual\.spec\.ts/,
      snapshotPathTemplate: '{testDir}/{testFilePath}-snapshots/{arg}-{platform}{ext}',
      use: {
        viewport: { width: 1440, height: 900 },
        reducedMotion: 'reduce',
        launchOptions: {
          env: { ...process.env, LANG: process.env.LANG || 'C.UTF-8', FONTCONFIG_FILE: path.join(here, 'fonts/fonts.conf') },
          args: ['--font-render-hinting=none', '--disable-lcd-text'],
        },
      },
    },
  ],
});
