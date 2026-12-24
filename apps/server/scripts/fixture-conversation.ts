/**
 * Plays the demo's conversations through the server's routes, in process, after every other fixture
 * (`pnpm db:seed`; docs/conversation.md section 14): the ten messages of the Qamar patient portal's team
 * channel and one on Wadi Ghaim refill app. Demo data, fictional and written by us. Development and CI only.
 *
 * The photo is stored where the server that will read it again stores files: the file store and key in the
 * environment (the development server's from the repository's .env), or a folder of its own when none is set.
 * Its thumbnail is drawn by the first worker that runs.
 *
 * With the name of one of them, such as `qpp`, it plays that one alone, as the end-to-end journeys do.
 */
import { mkdtempSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createPool } from '@almodeer/db';
import { roleUrl } from '../../../packages/db/scripts/env';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { CONVERSATIONS, playConversation, type Conversation } from './conversation';

if (process.env.NODE_ENV === 'production') throw new Error('The demo fixtures are for development and CI only.');
const asked = process.argv[2] as Conversation | undefined;
if (asked && !(asked in CONVERSATIONS)) throw new Error(`No conversation is named ${asked}. They are ${Object.keys(CONVERSATIONS).join(', ')}.`);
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
  ALMODEER_TODAY: CONVERSATIONS.qpp.messages[0].on,
});
const pools = { app: createPool(env.DATABASE_URL), auth: createPool(env.AUTH_DATABASE_URL) };
const built = createApp(env, pools, { ai: () => ({ available: false, reason: 'off', effort: 'high' }) });
try {
  const played: readonly Conversation[] = asked ? [asked] : ['qpp', 'wgr'];
  for (const which of played) await playConversation({ app: built.app, env }, which);
  console.log(`Played ${played.map((which) => `${CONVERSATIONS[which].messages.length} messages of ${CONVERSATIONS[which].code}`).join(' and ')}.`);
} finally {
  await built.pdf.stop();
  await Promise.all([pools.app.end(), pools.auth.end()]);
}
