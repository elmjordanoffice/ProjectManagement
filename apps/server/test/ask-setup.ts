/**
 * The server tests of one search everywhere and Ask start from the demo with its confirmed register
 * fixture on the Qamar patient portal, and Qamar lab results app as its fixture plays it through the
 * routes (scripts/qamar-lab.ts), with the day pinned to Wednesday 10 March 2027 once it has played. Its
 * lessons L1 to L3 are shared with the organisation and L4 kept to the project, as section 21.2 of
 * docs/knowledge-and-archive.md has Hana Aziz set them. Deputy answers from the HAND-WRITTEN end-to-end
 * fixtures (apps/e2e/fixtures), never a model, and every request it receives is kept to be read.
 */
import pg from 'pg';
import { FixtureProvider, type AiRequest, type AiSetup } from '@almodeer/ai';
import { createDb, createPool, DEMO, type Db } from '@almodeer/db';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { addObserver, insertRegisterFixture, OBSERVER } from '../../../packages/db/test/registers-fixture';
import { roleUrl } from '../../../packages/db/scripts/env';
import { fixtures } from '../../e2e/fixtures';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { playQamarLab, QLR_TODAY, type QamarLabIds } from '../scripts/qamar-lab';
import { baseEnv, client, signIn } from './helpers';

export const PEOPLE = ['layla', 'hana', 'yousef', 'omar', 'salma', 'rami', 'faris', 'maha', 'noura', 'lina'] as const;
export type Who = (typeof PEOPLE)[number] | 'observer';

export interface AskSetup {
  built: ReturnType<typeof createApp>;
  /** The worker's own connection, with no one signed in, as the sweep runs. */
  db: Db;
  owner: pg.Client;
  qlr: QamarLabIds;
  api: (who: Who) => ReturnType<typeof client>;
  /** Every request Deputy received, in order; a test empties it before it asks. */
  sent: AiRequest<unknown>[];
  /** Switches Deputy on or off for what follows. */
  deputy: (on: boolean) => void;
  close: () => Promise<void>;
}

export async function askSetup(): Promise<AskSetup> {
  await prepareTestDatabase();
  const owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  await addObserver(owner);
  await insertRegisterFixture(owner);
  await owner.query('delete from job where org_id = $1', [DEMO.org]);
  const env = loadEnv({ ...baseEnv, ALMODEER_TODAY: '2026-03-01' });
  const pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  const answers = new FixtureProvider(fixtures);
  const sent: AskSetup['sent'] = [];
  const on: AiSetup = {
    available: true,
    effort: 'high',
    provider: {
      name: 'fixture',
      model: answers.model,
      complete: (request) => {
        sent.push(request);
        return answers.complete(request);
      },
    },
  };
  const off: AiSetup = { available: false, reason: 'off', effort: 'high' };
  let ai: AiSetup = off;
  const built = createApp(env, pools, { ai: () => ai });
  const qlr = await playQamarLab({ app: built.app, env, drain: () => built.worker.drain(), deputy: (yes) => (ai = yes ? on : off) });
  env.ALMODEER_TODAY = QLR_TODAY;
  // Hana shares L1 to L3 with the organisation and keeps L4 to the project (section 21.2).
  await owner.query("update register_entry set scope = 'organisation', scope_set_by = $2, scope_set_at = now() where id = any($1::uuid[])", [
    [qlr.lessons.L1, qlr.lessons.L2, qlr.lessons.L3],
    DEMO.users.hana.id,
  ]);
  ai = on;
  const cookies = new Map<Who, string>();
  for (const who of PEOPLE) cookies.set(who, await signIn(built.app, DEMO.users[who].email));
  cookies.set('observer', await signIn(built.app, OBSERVER.email));
  const api = (who: Who) => client(built.app, cookies.get(who)!);
  return {
    built,
    db: createDb(pools.app),
    owner,
    qlr,
    api,
    sent,
    deputy: (yes) => (ai = yes ? on : off),
    close: async () => {
      await built.pdf.stop();
      await owner.end();
      await pools.app.end();
      await pools.auth.end();
    },
  };
}
