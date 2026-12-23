/**
 * Shared setup for the tests of new projects, the suggested approach and the Organisation area
 * (docs/delivery-and-agile.md sections 4 and 18): the app over the test database with Deputy switched
 * on or off as a test needs, every demo account signed in, and the Wadi Ghaim contract fixture, which
 * is fictional and written by us. Deputy answers from the hand-written end-to-end fixtures
 * (apps/e2e/fixtures), so these tests run the same real checks the journeys do.
 */
import pg from 'pg';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FixtureProvider, type AiSetup, type FixtureSet } from '@almodeer/ai';
import { createPool, DEMO } from '@almodeer/db';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { roleUrl } from '../../../packages/db/scripts/env';
import { fixtures } from '../../e2e/fixtures';
import { createApp, ORG_HEADER } from '../src/app';
import { loadEnv } from '../src/env';
import { baseEnv, client as clientFor, code, message, signIn } from './helpers';

const here = path.dirname(fileURLToPath(import.meta.url));

/** The Wadi Ghaim contract fixture (apps/e2e/fixtures/contracts/wadi-ghaim-contract.docx). */
export const WADI_CONTRACT = readFileSync(path.resolve(here, '../../e2e/fixtures/contracts/wadi-ghaim-contract.docx'));

export type Who = keyof typeof DEMO.users;
const PEOPLE = Object.keys(DEMO.users) as Who[];

/** Deputy on, answering from the end-to-end fixtures, or with some answers replaced. */
export const deputyOn = (answers: FixtureSet = {}): AiSetup => ({ available: true, provider: new FixtureProvider({ ...fixtures, ...answers }), effort: 'high' });
export const DEPUTY_OFF: AiSetup = { available: false, reason: 'off', effort: 'high' };

export interface Harness {
  built: ReturnType<typeof createApp>;
  owner: pg.Client;
  api: (who: Who) => ReturnType<typeof clientFor>;
  /** Switches Deputy for what follows. */
  setAi: (ai: AiSetup) => void;
  /** Adds a file to a project as `who`, through the upload route, asking for it to be read once parsed. */
  upload: (who: Who, projectId: string, file: Buffer, name: string, opts?: { read?: boolean; kind?: string }) => Promise<Response>;
  close: () => Promise<void>;
}

/** The app on a fresh test database, with Deputy on from the end-to-end fixtures unless switched. */
export async function startHarness(): Promise<Harness> {
  await prepareTestDatabase();
  const pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  let ai: AiSetup = deputyOn();
  const built = createApp(loadEnv({ ...baseEnv, ALMODEER_TODAY: '2026-12-31' }), pools, { ai: () => ai });
  const owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  // The database harness seeds a reading of the demo project for its access tests; these tests start from none.
  await owner.query('delete from extraction_run where project_id = $1', [DEMO.project]);
  await owner.query('delete from job where org_id = $1', [DEMO.org]);
  const cookies = {} as Record<Who, string>;
  for (const who of PEOPLE) cookies[who] = await signIn(built.app, DEMO.users[who].email);
  const cookieOf = (who: Who) => cookies[who];
  return {
    built,
    owner,
    api: (who) => clientFor(built.app, cookieOf(who)),
    setAi: (next) => {
      ai = next;
    },
    upload: async (who, projectId, file, name, opts = {}) => {
      const form = new FormData();
      form.set('file', new Blob([new Uint8Array(file)]), name);
      form.set('kind', opts.kind ?? 'contract');
      if (opts.read) form.set('read', '1');
      return built.app.fetch(
        new Request(`http://localhost:8787/api/projects/${projectId}/documents`, {
          method: 'POST',
          headers: { cookie: cookieOf(who), [ORG_HEADER]: DEMO.org, origin: baseEnv.APP_ORIGIN },
          body: form,
        }),
      );
    },
    close: async () => {
      await built.events.stop();
      await owner.end();
      await pools.app.end();
      await pools.auth.end();
    },
  };
}

/** The refusal a call ends with: its code and its message. */
export async function refusal(promise: Promise<unknown>): Promise<{ code: string | undefined; message: string | undefined }> {
  try {
    await promise;
  } catch (e) {
    return { code: code(e), message: message(e) };
  }
  throw new Error('expected a refusal');
}

/** Wadi Ghaim refill app as journey F1 creates it, from the Mixed template, its approach left to decide after the reading. */
export const WADI_GHAIM = {
  name: 'Wadi Ghaim refill app',
  code: 'WGR',
  client: 'Wadi Ghaim Pharmacies',
  ourParty: null,
  startsOn: '2027-01-03',
  finishesOn: '2027-07-29',
  template: 'mixed',
  approach: 'later',
  managerId: null,
  clientPart: 'with_client',
  people: [
    { name: 'Hana Aziz', email: 'hana@sarab.example', roleTitle: 'PMO analyst', role: 'co_manager' },
    { name: 'Reem Khatib', email: 'reem@wadi-ghaim.example', roleTitle: null, role: 'client_rep' },
    { name: 'Bilal Saad', email: null, roleTitle: 'Pharmacy operations lead', role: 'client_rep' },
  ],
  language: 'en',
} as const;
