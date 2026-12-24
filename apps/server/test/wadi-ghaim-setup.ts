/**
 * The server tests of work in sprints start from Wadi Ghaim refill app as its fixture plays it through
 * the routes (scripts/wadi-ghaim.ts), on the test database seeded with the demo, with the day pinned to
 * Wednesday 10 March 2027 once it has played. Each test file plays it afresh; one may ask for its
 * ceremonies too (scripts/wadi-ghaim-ceremonies.ts), for the slow fixture beside it, and for the demo's
 * seeded status, as `pnpm db:seed` records it.
 */
import pg from 'pg';
import type { AiSetup } from '@almodeer/ai';
import { createPool, DEMO } from '@almodeer/db';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { addObserver, OBSERVER } from '../../../packages/db/test/registers-fixture';
import { roleUrl } from '../../../packages/db/scripts/env';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { recordSeededStatus } from '../src/status/seed';
import { playWadiGhaim, WG_TODAY, type WadiGhaimIds } from '../scripts/wadi-ghaim';
import { playCeremonies, routeCaller } from '../scripts/wadi-ghaim-ceremonies';
import { baseEnv, client, signIn } from './helpers';

export type Who = 'layla' | 'hana' | 'yousef' | 'omar' | 'lina' | 'reem' | 'salma' | 'rami' | 'observer' | 'maha';

export interface Played {
  env: ReturnType<typeof loadEnv>;
  built: ReturnType<typeof createApp>;
  pools: { app: pg.Pool; auth: pg.Pool };
  owner: pg.Client;
  wg: WadiGhaimIds;
  /** The slow fixture, when asked for. */
  slow: WadiGhaimIds | null;
  api: (who: Who) => ReturnType<typeof client>;
  /** Moves the pinned day, as the database's clock moves in the journeys. */
  day: (on: string) => void;
  /** Sets Deputy up, or turns it off again: it is off while Wadi Ghaim is played. */
  deputy: (setup: AiSetup | null) => void;
  close: () => Promise<void>;
}

export async function playedWadiGhaim(opts: { ceremonies?: boolean; slow?: boolean; seededStatus?: boolean } = {}): Promise<Played> {
  await prepareTestDatabase();
  const owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  await addObserver(owner);
  if (opts.seededStatus) await recordSeededStatus(roleUrl('owner', TEST_DB));
  const env = loadEnv({ ...baseEnv, ALMODEER_TODAY: '2026-12-31' });
  const pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  const off: AiSetup = { available: false, reason: 'off', effort: 'high' };
  let ai: AiSetup = off;
  const built = createApp(env, pools, { ai: () => ai });
  const wg = await playWadiGhaim({ app: built.app, env });
  const slow = opts.slow ? await playWadiGhaim({ app: built.app, env, variant: 'slow' }) : null;
  env.ALMODEER_TODAY = WG_TODAY;
  const emails: Record<Who, string> = {
    layla: DEMO.users.layla.email,
    hana: DEMO.users.hana.email,
    yousef: DEMO.users.yousef.email,
    omar: DEMO.users.omar.email,
    lina: DEMO.users.lina.email,
    reem: DEMO.users.reem.email,
    salma: DEMO.users.salma.email,
    rami: DEMO.users.rami.email,
    maha: DEMO.users.maha.email,
    observer: OBSERVER.email,
  };
  const cookies = new Map<Who, string>();
  for (const [who, email] of Object.entries(emails) as [Who, string][]) cookies.set(who, await signIn(built.app, email));
  // The observer is on Wadi Ghaim refill app too, as on the Qamar patient portal: Layla invites them, and they accept.
  const invited = await client(built.app, cookies.get('layla')!).invitations.create.mutate({ email: OBSERVER.email, orgRole: 'member', projectId: wg.project, projectRole: 'observer' });
  await client(built.app, cookies.get('observer')!).invitations.accept.mutate({ id: invited.id });
  if (opts.ceremonies) {
    await playCeremonies({ projectId: wg.project, as: (who) => routeCaller(client(built.app, cookies.get(who)!)), day: (on) => (env.ALMODEER_TODAY = on) });
    env.ALMODEER_TODAY = WG_TODAY;
  }
  return {
    env,
    built,
    pools,
    owner,
    wg,
    slow,
    api: (who) => client(built.app, cookies.get(who)!),
    day: (on) => {
      env.ALMODEER_TODAY = on;
    },
    deputy: (setup) => {
      ai = setup ?? off;
    },
    close: async () => {
      await built.pdf.stop();
      await owner.end();
      await Promise.all([pools.app.end(), pools.auth.end()]);
    },
  };
}
