/**
 * Plays Knowledge onto Qamar lab results app through the server's routes, in process, after QLR's own
 * fixture (`pnpm db:seed`) and for the `knowledge` end-to-end journeys (docs/knowledge-and-archive.md
 * sections 13 to 15 and 21.2): the moments' drafts set aside, the lessons' costs, tags and who may
 * learn from them, and the Library. Demo data, fictional and written by us. Development and CI only.
 *
 * The template file is stored where the server that will offer it reads it: the file store and key in
 * the environment (the end-to-end server's, or the development server's from the repository's .env),
 * or a folder of its own when none is set.
 */
import { mkdtempSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createPool } from '@almodeer/db';
import { roleUrl } from '../../../packages/db/scripts/env';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { playKnowledge } from './knowledge';
import { QLR_TODAY } from './qamar-lab';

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
  ALMODEER_TODAY: QLR_TODAY,
});
const pools = { app: createPool(env.DATABASE_URL), auth: createPool(env.AUTH_DATABASE_URL) };
const built = createApp(env, pools, { ai: () => ({ available: false, reason: 'off', effort: 'high' }) });
try {
  await playKnowledge({ app: built.app, env });
  console.log('Played Knowledge on Qamar lab results app: its lessons shared and the Library.');
} finally {
  await built.pdf.stop();
  await Promise.all([pools.app.end(), pools.auth.end()]);
}
