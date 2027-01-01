/**
 * The demo's other samples, beside the seeded Qamar patient portal: Wadi Ghaim refill app, run in sprints;
 * Qamar lab results app, finished, with its knowledge and its benefits; and the conversations. Each is played
 * through the server's routes, in process, on the days of its story. `pnpm db:seed` adds them, and so does a
 * demo copy when it starts (src/demoSamples.ts).
 *
 * Only what is missing is added, so a copy that began with fewer samples gets the others, and what people did
 * in those it has stays as they left it. Demo data, fictional and written by us. Never in production.
 */
import pg from 'pg';
import { FixtureProvider, type AiSetup } from '@almodeer/ai';
import { clientConfig, createPool, DEMO, seedAccounts, type Connection } from '@almodeer/db';
import { fixtures } from '../../e2e/fixtures';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { playBenefits } from './benefits';
import { CONVERSATIONS, playConversation } from './conversation';
import { playKnowledge } from './knowledge';
import { playQamarLab, QLR_PROJECT } from './qamar-lab';
import { clientOf, playWadiGhaim, signInDev, WG_VARIANTS } from './wadi-ghaim';
import { playCeremonies, routeCaller, type CeremonyPerson } from './wadi-ghaim-ceremonies';

/** Adds the samples the demo organisation does not hold yet, and says which. `settings` are the server's own. */
export async function addSamples(owner: Connection, settings: Record<string, string | undefined>): Promise<string[]> {
  if (settings.NODE_ENV === 'production') throw new Error('The samples belong only in a demo copy, in development and in tests.');
  const db = new pg.Client(clientConfig(owner));
  await db.connect();
  try {
    // Two starts at once take turns, as in the start step.
    await db.query("select pg_advisory_lock(hashtext('almodeer samples'))");
    const held = new Set((await db.query<{ code: string }>('select code from project where org_id = $1', [DEMO.org])).rows.map((p) => p.code));
    const spoken = (await db.query('select 1 from message where project_id = $1 limit 1', [DEMO.project])).rows.length > 0;
    const wadiGhaim = !held.has(WG_VARIANTS.demo.code);
    const qamarLab = !held.has(QLR_PROJECT.code);
    if (!wadiGhaim && !qamarLab && spoken) return [];
    await seedAccounts(db);

    const env = loadEnv({ ...settings, ALMODEER_DEV_SIGNIN: '1', ALMODEER_WORKER: '0', ALMODEER_TODAY: '2026-12-31' });
    const pools = { app: createPool(env.DATABASE_URL), auth: createPool(env.AUTH_DATABASE_URL) };
    // Deputy reads the finished project's agreement from the hand-written answers, never a live model.
    const off: AiSetup = { available: false, reason: 'off', effort: 'high' };
    const on: AiSetup = { available: true, provider: new FixtureProvider(fixtures), effort: 'high' };
    let ai: AiSetup = off;
    const built = createApp(env, pools, { ai: () => ai });
    const added: string[] = [];
    try {
      if (wadiGhaim) {
        const { project } = await playWadiGhaim({ app: built.app, env });
        const callers = {} as Record<CeremonyPerson, ReturnType<typeof routeCaller>>;
        for (const who of ['yousef', 'lina'] as const) callers[who] = routeCaller(clientOf(built.app, await signInDev(built.app, DEMO.users[who].email, env.APP_ORIGIN)));
        await playCeremonies({ projectId: project, as: (who) => callers[who], day: (day) => (env.ALMODEER_TODAY = day) });
        await playConversation({ app: built.app, env }, 'wgr');
        added.push(WG_VARIANTS.demo.code);
      }
      if (qamarLab) {
        await playQamarLab({ app: built.app, env, database: owner, drain: () => built.worker.drain(), deputy: (yes) => (ai = yes ? on : off) });
        await playKnowledge({ app: built.app, env });
        await playBenefits({ app: built.app, env });
        added.push(QLR_PROJECT.code);
      }
      if (!spoken) {
        await playConversation({ app: built.app, env }, 'qpp');
        added.push(CONVERSATIONS.qpp.code);
      }
    } finally {
      await built.pdf.stop();
      await Promise.all([pools.app.end(), pools.auth.end()]);
    }
    return added;
  } finally {
    // Closing the connection releases the lock.
    await db.end();
  }
}
