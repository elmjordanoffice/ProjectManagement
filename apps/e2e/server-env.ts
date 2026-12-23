import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));

/** The end-to-end database, made afresh by the global setup. */
export const E2E_DB = 'almodeer_e2e';
export const PORT = 8788;
const url = (role: string) => `postgres://almodeer_${role}:almodeer_${role}@${process.env.PG_HOST ?? 'localhost:5432'}/${E2E_DB}`;

/**
 * The environment the end-to-end server runs with (playwright.config.ts), which the server's own
 * scripts the journeys run share: the database, the encrypted file store and the pinned day.
 */
export const SERVER_ENV: Record<string, string> = {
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
  // The journeys move the pinned day (POST /api/dev/today), as closing Sprint 4 on its last day needs. Set here alone, never on the demo.
  ALMODEER_DEV_CLOCK: '1',
  // Deputy reads a message as soon as it is posted, not five minutes later.
  ALMODEER_DEPUTY_WAIT_MINUTES: '0',
};
