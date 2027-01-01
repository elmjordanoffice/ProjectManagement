/**
 * The archive's server tests start from Qamar lab results app as its fixture plays it through the routes
 * (scripts/qamar-lab.ts), then its knowledge (scripts/knowledge.ts), as `pnpm db:seed` leaves it: the
 * lessons its moments drafted are confirmed or set aside, so the archive check finds no lesson left a
 * draft. On the test database seeded with the demo, with the day pinned to Wednesday 10 March 2027 once
 * it has played. Deputy answers the agreement's reading from the hand-written
 * end-to-end fixtures and is off for the rest. Each test file plays it afresh.
 */
import pg from 'pg';
import { FixtureProvider, type AiSetup } from '@almodeer/ai';
import { createPool, DEMO } from '@almodeer/db';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { roleUrl } from '../../../packages/db/scripts/env';
import { fixtures } from '../../e2e/fixtures';
import { ORG_HEADER, createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { playQamarLab, QLR_TODAY, type QamarLabIds } from '../scripts/qamar-lab';
import { sampleFile } from '../scripts/sample-files';
import { playKnowledge } from '../scripts/knowledge';
import { baseEnv, client, signIn } from './helpers';

export type Who = 'hana' | 'yousef' | 'omar' | 'salma' | 'layla' | 'lina' | 'faris' | 'maha' | 'noura';

export interface PlayedQlr {
  env: ReturnType<typeof loadEnv>;
  built: ReturnType<typeof createApp>;
  owner: pg.Client;
  qlr: QamarLabIds;
  api: (who: Who) => ReturnType<typeof client>;
  /** Adds a file through the archive's upload route as `who`. */
  addFile: (who: Who, file: string, name: string, fields: Record<string, string>) => Promise<Response>;
  /** Moves the pinned day. */
  day: (on: string) => void;
  /** Switches Deputy on, answering from the hand-written end-to-end fixtures, or off. */
  deputy: (on: boolean) => void;
  close: () => Promise<void>;
}

export async function playedQamarLab(): Promise<PlayedQlr> {
  await prepareTestDatabase();
  const owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  const env = loadEnv({ ...baseEnv, ALMODEER_TODAY: '2026-03-01' });
  const pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  const off: AiSetup = { available: false, reason: 'off', effort: 'high' };
  const on: AiSetup = { available: true, provider: new FixtureProvider(fixtures), effort: 'high' };
  let ai: AiSetup = off;
  const built = createApp(env, pools, { ai: () => ai });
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
  env.ALMODEER_TODAY = QLR_TODAY;
  const cookies = new Map<Who, string>();
  for (const who of ['hana', 'yousef', 'omar', 'salma', 'layla', 'lina', 'faris', 'maha', 'noura'] as const) cookies.set(who, await signIn(built.app, DEMO.users[who].email));
  return {
    env,
    built,
    owner,
    qlr,
    api: (who) => client(built.app, cookies.get(who)!),
    addFile: async (who, file, name, fields) => {
      const form = new FormData();
      form.set('file', new Blob([new Uint8Array(sampleFile(file))]), name);
      for (const [k, v] of Object.entries(fields)) form.set(k, v);
      return built.app.fetch(
        new Request(`http://localhost:8787/api/projects/${qlr.project}/archive`, {
          method: 'POST',
          headers: { cookie: cookies.get(who)!, [ORG_HEADER]: DEMO.org, origin: baseEnv.APP_ORIGIN },
          body: form,
        }),
      );
    },
    day: (d) => {
      env.ALMODEER_TODAY = d;
    },
    deputy: (yes) => {
      ai = yes ? on : off;
    },
    close: async () => {
      await built.pdf.stop();
      await owner.end();
      await pools.app.end();
      await pools.auth.end();
    },
  };
}
