/**
 * Adds the demo's other samples (samples.ts), with the settings of the server that will show them: a demo
 * copy's own, or those of the repository's .env, for what local work leaves unset.
 */
import { mkdtempSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { roleUrl } from '../../../packages/db/scripts/env';
import { connectionFor } from '../src/database';
import { log } from '../src/logger';
import { addSamples } from './samples';

const origin = 'http://localhost:8787';
const ownerUrl = process.env.DATABASE_OWNER_URL ?? roleUrl('owner');
const added = await addSamples(connectionFor('DATABASE_OWNER_URL', ownerUrl), {
  NODE_ENV: 'test',
  DATABASE_URL: roleUrl('app'),
  AUTH_DATABASE_URL: roleUrl('auth'),
  BETTER_AUTH_SECRET: 'samples-secret-that-is-long-enough-for-better-auth',
  BETTER_AUTH_URL: origin,
  APP_ORIGIN: origin,
  // Without a place of its own to store files, a server shows the samples' files as missing.
  ...(process.env.FILE_STORAGE_DIR ? {} : { FILE_STORAGE_DIR: mkdtempSync(path.join(os.tmpdir(), 'almodeer-samples-')) }),
  FILE_ENCRYPTION_KEY: Buffer.alloc(32, 9).toString('base64'),
  FILE_SIGNING_SECRET: 'samples-signing-secret-that-is-long-enough',
  ...process.env,
});
log('info', 'samples.added', { projects: added.join(', ') || 'none' });
