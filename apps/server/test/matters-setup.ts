/**
 * The demo project as the matters' tests read it: the seed, the contract read by the end-to-end
 * fixtures (apps/e2e/fixtures, HAND-WRITTEN, never a model's answers) with every fact confirmed, the
 * registers drafted from it and confirmed, and Deputy off from then on, on Wednesday 10 March 2027.
 */
import pg from 'pg';
import { FixtureProvider, type AiSetup } from '@almodeer/ai';
import { createPool, DEMO } from '@almodeer/db';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { roleUrl } from '../../../packages/db/scripts/env';
import { fixtures } from '../../e2e/fixtures';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { baseEnv, client, code, message, signIn } from './helpers';

export const TODAY = '2027-03-10';
export const EVERYONE = ['faris', 'maha', 'noura', 'layla', 'hana', 'yousef', 'omar', 'salma', 'rami'] as const;
export type Person = (typeof EVERYONE)[number];

/** What a call was refused with, "FORBIDDEN notAllowed"; "allowed" when it was not. */
export const refusal = async (run: Promise<unknown>): Promise<string> => run.then(() => 'allowed', (e: unknown) => `${code(e)} ${message(e)}`);

export interface PlayedMatters {
  owner: pg.Client;
  api: (who: Person) => ReturnType<typeof client>;
  day: (on: string) => void;
  close: () => Promise<void>;
}

export async function playedMatters(): Promise<PlayedMatters> {
  await prepareTestDatabase();
  const pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  let ai: AiSetup = { available: true, provider: new FixtureProvider(fixtures), effort: 'high' };
  const env = loadEnv({ ...baseEnv, ALMODEER_TODAY: TODAY });
  const built = createApp(env, pools, { ai: () => ai });
  const owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  // The harness's own reading and registers give way to those the contract gives.
  await owner.query('delete from extraction_run where project_id = $1', [DEMO.project]);
  await owner.query('delete from job where org_id = $1', [DEMO.org]);
  const cookies = {} as Record<Person, string>;
  for (const who of EVERYONE) cookies[who] = await signIn(built.app, DEMO.users[who].email);
  const api = (who: Person) => client(built.app, cookies[who]);
  const layla = api('layla');
  await layla.reading.start.mutate({ projectId: DEMO.project });
  await built.worker.drain();
  for (const item of await layla.reading.items.query({ projectId: DEMO.project })) {
    if (item.reviewStatus === 'proposed') await layla.reading.review.mutate({ action: 'confirm', itemId: item.id, version: item.version });
  }
  await layla.drafting.start.mutate({ projectId: DEMO.project, language: 'en' });
  await built.worker.drain();
  const drafts = (await owner.query<{ id: string; version: number }>("select id, version from register_entry where project_id = $1 and state = 'draft' and kind in ('risk', 'dependency')", [DEMO.project])).rows;
  await layla.registers.confirmAll.mutate({ table: 'register_entry', rows: drafts });
  ai = { available: false, reason: 'off', effort: 'high' };
  return {
    owner,
    api,
    day: (on) => {
      env.ALMODEER_TODAY = on;
    },
    close: async () => {
      await built.pdf.stop();
      await owner.end();
      await Promise.all([pools.app.end(), pools.auth.end()]);
    },
  };
}
