/**
 * Plays Wadi Ghaim refill app's history through the server's routes, in process, after the demo seed
 * (`pnpm db:seed`) and for the `sprints` end-to-end journeys (docs/delivery-and-agile.md section 22.1).
 * Demo data, fictional and written by us (scripts/wadi-ghaim.ts). Development and CI only.
 */
import { mkdtempSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createPool } from '@almodeer/db';
import { roleUrl } from '../../../packages/db/scripts/env';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { playWadiGhaim } from './wadi-ghaim';

if (process.env.NODE_ENV === 'production') throw new Error('The demo fixtures are for development and CI only.');
const appUrl = roleUrl('app');
const origin = 'http://localhost:8787';
const env = loadEnv({
  NODE_ENV: 'test',
  DATABASE_URL: appUrl,
  AUTH_DATABASE_URL: roleUrl('auth'),
  BETTER_AUTH_SECRET: 'fixture-secret-that-is-long-enough-for-better-auth',
  BETTER_AUTH_URL: origin,
  APP_ORIGIN: origin,
  ALMODEER_DEV_SIGNIN: '1',
  ALMODEER_WORKER: '0',
  FILE_STORAGE_DIR: mkdtempSync(path.join(os.tmpdir(), 'almodeer-fixture-')),
  FILE_ENCRYPTION_KEY: Buffer.alloc(32, 9).toString('base64'),
  FILE_SIGNING_SECRET: 'fixture-signing-secret-that-is-long-enough',
  ALMODEER_TODAY: '2026-12-31',
});
const pools = { app: createPool(env.DATABASE_URL), auth: createPool(env.AUTH_DATABASE_URL) };
try {
  const { app } = createApp(env, pools, { ai: () => ({ available: false, reason: 'off', effort: 'high' }) });
  const ids = await playWadiGhaim({ app, env, appUrl, ownerUrl: process.env.DATABASE_OWNER_URL ?? roleUrl('owner') });
  console.log(`Played Wadi Ghaim refill app (${ids.project}) to 10 March 2027.`);
} finally {
  await Promise.all([pools.app.end(), pools.auth.end()]);
}
