/**
 * The portfolio's server tests (docs/closure-and-portfolio.md sections 6 and 12.3, gate items 24 to 32)
 * start from the demo as `pnpm db:seed` leaves it: the seed with its first status, Wadi Ghaim refill app
 * and its ceremonies, Qamar lab results app with its knowledge and, since Phase 5's join, its benefits,
 * each played through the routes, with the day pinned to Wednesday 10 March 2027 once they have played. Deputy answers the agreement's reading of
 * Qamar lab results app from the hand-written end-to-end fixtures and is off for the rest. Each test
 * file plays it afresh.
 */
import pg from 'pg';
import { FixtureProvider, type AiSetup } from '@almodeer/ai';
import { createPool, DEMO } from '@almodeer/db';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { roleUrl } from '../../../packages/db/scripts/env';
import { fixtures } from '../../e2e/fixtures';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { recordSeededStatus } from '../src/status/seed';
import { playBenefits, type BenefitIds } from '../scripts/benefits';
import { playKnowledge } from '../scripts/knowledge';
import { playQamarLab } from '../scripts/qamar-lab';
import { clientOf, playWadiGhaim, signInDev } from '../scripts/wadi-ghaim';
import { playCeremonies, routeCaller, type CeremonyPerson } from '../scripts/wadi-ghaim-ceremonies';
import { baseEnv, client, signIn } from './helpers';

export type Who = 'faris' | 'maha' | 'noura' | 'layla' | 'hana' | 'yousef' | 'omar' | 'salma' | 'rami' | 'lina';

export const WHO: readonly Who[] = ['faris', 'maha', 'noura', 'layla', 'hana', 'yousef', 'omar', 'salma', 'rami', 'lina'];

/** The demo's day for the portfolio's gate. */
export const PORTFOLIO_TODAY = '2027-03-10';

export interface PlayedPortfolio {
  env: ReturnType<typeof loadEnv>;
  built: ReturnType<typeof createApp>;
  owner: pg.Client;
  ids: { qpp: string; wgr: string; qlr: string };
  /** QLR's benefits, B1 to B3, as its fixture played them. */
  benefits: BenefitIds['benefits'];
  api: (who: Who) => ReturnType<typeof client>;
  /** Moves the pinned day. */
  day: (on: string) => void;
  close: () => Promise<void>;
}

export async function playedPortfolio(): Promise<PlayedPortfolio> {
  await prepareTestDatabase();
  const owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  await recordSeededStatus(roleUrl('owner', TEST_DB));
  const env = loadEnv({ ...baseEnv, ALMODEER_TODAY: '2026-12-31' });
  const pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  const off: AiSetup = { available: false, reason: 'off', effort: 'high' };
  const on: AiSetup = { available: true, provider: new FixtureProvider(fixtures), effort: 'high' };
  let ai: AiSetup = off;
  const built = createApp(env, pools, { ai: () => ai });
  const wg = await playWadiGhaim({ app: built.app, env });
  const callers = {} as Record<CeremonyPerson, ReturnType<typeof routeCaller>>;
  for (const who of ['yousef', 'lina'] as const) callers[who] = routeCaller(clientOf(built.app, await signInDev(built.app, DEMO.users[who].email, env.APP_ORIGIN)));
  await playCeremonies({ projectId: wg.project, as: (who) => callers[who], day: (d) => (env.ALMODEER_TODAY = d) });
  env.ALMODEER_TODAY = '2026-03-01';
  const qlr = await playQamarLab({
    app: built.app,
    env,
    database: roleUrl('owner', TEST_DB),
    drain: () => built.worker.drain(),
    deputy: (yes) => {
      ai = yes ? on : off;
    },
  });
  await playKnowledge({ app: built.app, env });
  const played = await playBenefits({ app: built.app, env });
  env.ALMODEER_TODAY = PORTFOLIO_TODAY;
  const cookies = new Map<Who, string>();
  for (const who of WHO) cookies.set(who, await signIn(built.app, DEMO.users[who].email));
  return {
    env,
    built,
    owner,
    ids: { qpp: DEMO.project, wgr: wg.project, qlr: qlr.project },
    benefits: played.benefits,
    api: (who) => client(built.app, cookies.get(who)!),
    day: (d) => {
      env.ALMODEER_TODAY = d;
    },
    close: async () => {
      await built.pdf.stop();
      await owner.end();
      await Promise.all([pools.app.end(), pools.auth.end()]);
    },
  };
}
