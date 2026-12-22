/**
 * Plays Qamar lab results app through the server's routes, in process, after the Wadi Ghaim fixture
 * (`pnpm db:seed`) and for the `archive` end-to-end journeys (docs/knowledge-and-archive.md section
 * 21.1): its history from 1 March to 30 November 2026 (qamar-lab.ts), left in Closing and not archived.
 * Demo data, fictional and written by us. Development and CI only.
 *
 * Its files are stored where the server that will show them reads them: the file store and key in the
 * environment (the end-to-end server's, or the development server's from the repository's .env), or a
 * folder of its own when none is set.
 */
import { mkdtempSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { FixtureProvider, type AiSetup } from '@almodeer/ai';
import { createPool } from '@almodeer/db';
import { env as dbEnv, roleUrl } from '../../../packages/db/scripts/env';
import { fixtures } from '../../e2e/fixtures';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { playQamarLab, QLR_TODAY } from './qamar-lab';

if (process.env.NODE_ENV === 'production') throw new Error('The demo fixtures are for development and CI only.');
const origin = 'http://localhost:8787';
const stored = process.env.FILE_STORAGE_DIR && process.env.FILE_ENCRYPTION_KEY;
const env = loadEnv({
  NODE_ENV: 'test',
  DATABASE_URL: roleUrl('app'),
  AUTH_DATABASE_URL: roleUrl('auth'),
  BETTER_AUTH_SECRET: 'fixture-secret-that-is-long-enough-for-better-auth',
  BETTER_AUTH_URL: origin,
  APP_ORIGIN: origin,
  ALMODEER_DEV_SIGNIN: '1',
  ALMODEER_WORKER: '0',
  FILE_STORAGE_DIR: stored ? path.resolve(process.env.FILE_STORAGE_DIR!) : mkdtempSync(path.join(os.tmpdir(), 'almodeer-fixture-')),
  FILE_ENCRYPTION_KEY: stored ? process.env.FILE_ENCRYPTION_KEY! : Buffer.alloc(32, 9).toString('base64'),
  FILE_SIGNING_SECRET: 'fixture-signing-secret-that-is-long-enough',
  ALMODEER_TODAY: '2026-03-01',
});
const pools = { app: createPool(env.DATABASE_URL), auth: createPool(env.AUTH_DATABASE_URL) };
const off: AiSetup = { available: false, reason: 'off', effort: 'high' };
// Deputy answers the agreement's reading from the hand-written end-to-end fixtures, never a live model.
const on: AiSetup = { available: true, provider: new FixtureProvider(fixtures), effort: 'high' };
let ai: AiSetup = off;
const built = createApp(env, pools, { ai: () => ai });
try {
  const ids = await playQamarLab({
    app: built.app,
    env,
    database: dbEnv.database,
    drain: () => built.worker.drain(),
    deputy: (yes) => {
      ai = yes ? on : off;
    },
  });
  env.ALMODEER_TODAY = QLR_TODAY;
  console.log(`Played Qamar lab results app (${ids.project}) to 30 November 2026, in Closing.`);
} finally {
  await built.pdf.stop();
  await Promise.all([pools.app.end(), pools.auth.end()]);
}
