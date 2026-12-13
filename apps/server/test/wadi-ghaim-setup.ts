/**
 * The server tests of work in sprints start from Wadi Ghaim refill app as its fixture plays it through
 * the routes (scripts/wadi-ghaim.ts), on the test database seeded with the demo, with the day pinned to
 * Wednesday 10 March 2027 once it has played. Each test file plays it afresh.
 */
import pg from 'pg';
import { createPool, DEMO } from '@almodeer/db';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { addObserver, OBSERVER } from '../../../packages/db/test/registers-fixture';
import { roleUrl } from '../../../packages/db/scripts/env';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { playWadiGhaim, WG_TODAY, type WadiGhaimIds } from '../scripts/wadi-ghaim';
import { baseEnv, client, signIn } from './helpers';

export type Who = 'layla' | 'hana' | 'yousef' | 'omar' | 'lina' | 'reem' | 'salma' | 'rami' | 'observer' | 'maha';

export interface Played {
  env: ReturnType<typeof loadEnv>;
  built: ReturnType<typeof createApp>;
  pools: { app: pg.Pool; auth: pg.Pool };
  owner: pg.Client;
  wg: WadiGhaimIds;
  api: (who: Who) => ReturnType<typeof client>;
  /** Moves the pinned day, as the database's clock moves in the journeys. */
  day: (on: string) => void;
  close: () => Promise<void>;
}

export async function playedWadiGhaim(): Promise<Played> {
  await prepareTestDatabase();
  const owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  await addObserver(owner);
  const env = loadEnv({ ...baseEnv, ALMODEER_TODAY: '2026-12-31' });
  const pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  const built = createApp(env, pools, { ai: () => ({ available: false, reason: 'off', effort: 'high' }) });
  const wg = await playWadiGhaim({ app: built.app, env, appUrl: roleUrl('app', TEST_DB), ownerUrl: roleUrl('owner', TEST_DB) });
  env.ALMODEER_TODAY = WG_TODAY;
  // The observer is on Wadi Ghaim refill app too, as on the Qamar patient portal.
  await owner.query("insert into project_member (id, org_id, project_id, user_id, role, party_id) values (app.uuidv7(), $1, $2, $3, 'observer', $4)", [
    DEMO.org,
    wg.project,
    OBSERVER.id,
    wg.partyUs,
  ]);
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
  return {
    env,
    built,
    pools,
    owner,
    wg,
    api: (who) => client(built.app, cookies.get(who)!),
    day: (on) => {
      env.ALMODEER_TODAY = on;
    },
    close: async () => {
      await owner.end();
      await Promise.all([pools.app.end(), pools.auth.end()]);
    },
  };
}
