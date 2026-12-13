/**
 * Plays Wadi Ghaim refill app through the server's routes, in process, after the demo seed (`pnpm
 * db:seed`) and for the `sprints` end-to-end journeys (docs/delivery-and-agile.md section 22.1): its
 * history to Wednesday 10 March 2027 (wadi-ghaim.ts), then its ceremonies (wadi-ghaim-ceremonies.ts).
 * Demo data, fictional and written by us. Development and CI only.
 */
import { mkdtempSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createPool, DEMO } from '@almodeer/db';
import { roleUrl } from '../../../packages/db/scripts/env';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { clientOf, playWadiGhaim, signInDev, WG_TODAY } from './wadi-ghaim';
import { playCeremonies, routeCaller, type CeremonyPerson } from './wadi-ghaim-ceremonies';

if (process.env.NODE_ENV === 'production') throw new Error('The demo fixtures are for development and CI only.');
const origin = 'http://localhost:8787';
const env = loadEnv({
  NODE_ENV: 'test',
  DATABASE_URL: roleUrl('app'),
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
const built = createApp(env, pools, { ai: () => ({ available: false, reason: 'off', effort: 'high' }) });
try {
  const ids = await playWadiGhaim({ app: built.app, env });
  const callers = {} as Record<CeremonyPerson, ReturnType<typeof routeCaller>>;
  for (const who of ['yousef', 'lina'] as const) callers[who] = routeCaller(clientOf(built.app, await signInDev(built.app, DEMO.users[who].email, env.APP_ORIGIN)));
  await playCeremonies({ projectId: ids.project, as: (who) => callers[who], day: (on) => (env.ALMODEER_TODAY = on) });
  env.ALMODEER_TODAY = WG_TODAY;
  console.log(`Played Wadi Ghaim refill app (${ids.project}) and its ceremonies to 10 March 2027.`);
} finally {
  await built.pdf.stop();
  await Promise.all([pools.app.end(), pools.auth.end()]);
}
