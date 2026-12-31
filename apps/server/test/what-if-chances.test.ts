/**
 * A scenario's chances through the routes (docs/foresight.md sections 6.3 and 14.4): What if
 * replays each scenario's Schedule at the pace of each of the project's own four-week stretches, beside
 * the plan as it is. On the seed, 10 March 2027, the Qamar patient portal has five stretches, too few,
 * so every scenario says it is too early; with QPP's fixture progress played to Sunday 28 March 2027 it
 * has eight, the plan as it is reads the forecast's own chances, and each fixture scenario of
 * apps/e2e/fixtures/what-if.ts gets its own, the same in the app as on the server.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool, DEMO } from '@almodeer/db';
import { workOutScenario, type WhatIfChange } from '@almodeer/domain';
import { chancesSaid } from '@almodeer/i18n';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { roleUrl } from '../../../packages/db/scripts/env';
import { planId } from '../../../packages/db/seed/plan';
import { playProgress } from '../../e2e/fixtures/foresight-progress';
import { whatIfScenarios, type WhatIfKey } from '../../e2e/fixtures/what-if';
import type { Call } from '../../e2e/fixtures/second-project';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { recordSeededStatus } from '../src/status/seed';
import { baseEnv, client, signIn } from './helpers';

const P = DEMO.project;
const HOSTING_DEPENDENCY = '01a230c2-0000-7000-8000-000000000002';
const env = loadEnv({ ...baseEnv, ALMODEER_TODAY: '2027-03-10' });
let pools: { app: pg.Pool; auth: pg.Pool };
let built: ReturnType<typeof createApp>;
let owner: pg.Client;
let cookie: string;
let scenarios: ReturnType<typeof whatIfScenarios>;
const layla = () => client(built.app, cookie);

const call: Call = async <T>(procedure: string, input: unknown, kind: 'query' | 'mutation') => {
  const [space, name] = procedure.split('.') as [string, string];
  const node = (layla() as unknown as Record<string, Record<string, { query: (i: unknown) => Promise<T>; mutate: (i: unknown) => Promise<T> }>>)[space]![name]!;
  return kind === 'query' ? node.query(input) : node.mutate(input);
};

beforeAll(async () => {
  await prepareTestDatabase();
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  // The dependency on the client's written approval of the hosting company, confirmed and linked to Production environment ready.
  await owner.query(
    `insert into register_entry (id, org_id, project_id, kind, number, title, status, raised_on, fields, state, origin, confirmed_by, confirmed_at, created_by)
     values ($1, $2, $3, 'dependency', 1, 'The client’s written approval of the hosting company.', 'open', '2027-02-01', $4, 'confirmed', 'manager', $5, now(), $5)`,
    [HOSTING_DEPENDENCY, DEMO.org, P, { onPartyId: DEMO.partyClient, onPersonId: null, needed: 'The client’s written approval of the hosting company.', neededBy: '2027-03-15', direction: 'we_wait' }, DEMO.users.layla.id],
  );
  await owner.query(
    `insert into record_link (id, org_id, project_id, from_type, from_id, to_type, to_id, relation, created_by) values (app.uuidv7(), $1, $2, 'register_entry', $3, 'plan_task', $4, 'affects', $5)`,
    [DEMO.org, P, HOSTING_DEPENDENCY, planId('hosting'), DEMO.users.layla.id],
  );
  const links = (await owner.query<{ id: string; p: string; s: string }>('select l.id, p.name as p, s.name as s from task_link l join plan_task p on p.id = l.predecessor_id join plan_task s on s.id = l.successor_id where l.project_id = $1', [P])).rows;
  const tasks = (await owner.query<{ id: string; name: string }>('select id, name from plan_task where project_id = $1', [P])).rows;
  scenarios = whatIfScenarios({
    task: (name) => tasks.find((t) => t.name === name)!.id,
    link: (from, to) => links.find((x) => x.p === from && x.s === to)!.id,
    dependency: () => HOSTING_DEPENDENCY,
  });
  await recordSeededStatus(roleUrl('owner', TEST_DB));
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  built = createApp(env, pools, { ai: () => ({ available: false, reason: 'off', effort: 'high' }) });
  cookie = await signIn(built.app, DEMO.users.layla.email);
}, 120_000);

afterAll(async () => {
  await built?.pdf.stop();
  await owner?.end();
  await pools?.app.end();
  await pools?.auth.end();
});

const workOut = (changes: unknown[]) => layla().whatIf.workOut.query({ projectId: P, changes, base: 'plan' });

describe('on the seed, 10 March 2027', () => {
  it('says it is too early for a scenario’s chances, as for the plan as it is: five stretches of the eight needed', async () => {
    for (const s of Object.values(scenarios)) {
      const { chances } = await workOut(s.changes);
      expect(chances!.now).toMatchObject({ case: 'too_early', k: 5 });
      expect(chancesSaid('en', chances!.now)).toEqual({ said: 'Too early for chances: they need eight four-week stretches of work, and this project has 5.', each: null });
    }
  });
});

describe('QPP played forward to Sunday 28 March 2027', () => {
  beforeAll(async () => {
    await playProgress(call, (day) => void (env.ALMODEER_TODAY = day), '2027-03-10', '2027-03-28');
  }, 120_000);

  afterAll(() => {
    env.ALMODEER_TODAY = '2027-03-10';
  });

  it('reads the plan as it is with the forecast’s own chances, from its eight stretches', async () => {
    const { result } = await layla().whatIf.get.query({ projectId: P, id: null });
    const { chances } = await layla().forecast.replay.query({ projectId: P });
    expect(result.chances!.asIs).toEqual(chances);
    expect(result.chances!.now).toEqual(chances);
    expect([chances!.k, chances!.m, chances!.slowest]).toEqual([8, 0, '2029-02-08']);
  });

  it('works out each fixture scenario’s chances, the stretches’ paces kept and each date replayed (section 14.4)', async () => {
    const figures = {} as Record<WhatIfKey, unknown>;
    for (const key of Object.keys(scenarios) as WhatIfKey[]) {
      const { chances } = await workOut(scenarios[key].changes);
      const now = chances!.now;
      expect(now.stretches.map((s) => [s.from, s.to, s.pace])).toEqual(chances!.asIs.stretches.map((s) => [s.from, s.to, s.pace]));
      expect(now.m).toBe(now.stretches.filter((s) => s.byContract).length);
      figures[key] = { k: now.k, m: now.m, fastest: now.fastest, slowest: now.slowest };
    }
    expect(figures).toEqual({
      hosting: { k: 8, m: 0, fastest: '2028-02-01', slowest: '2029-02-08' },
      overlap: { k: 8, m: 0, fastest: '2028-01-09', slowest: '2028-12-17' },
      holidays: { k: 8, m: 0, fastest: '2028-02-08', slowest: '2029-02-15' },
      messaging: { k: 8, m: 0, fastest: '2028-02-01', slowest: '2029-02-08' },
    });
    const overlap = (await workOut(scenarios.overlap.changes)).chances!.now;
    expect(chancesSaid('en', overlap)).toEqual({
      said: 'None of 8 makes 31 August 2027. Slowest: 17 December 2028.',
      each: 'Each is the rest of the plan at the pace of one of the 8 four-week stretches so far.',
    });
  });

  it('gives the same chances in the app as on the server, for each scenario and the live slider', async () => {
    const { plan } = await layla().whatIf.get.query({ projectId: P, id: null });
    const slider: WhatIfChange[] = [{ kind: 'duration', taskId: planId('review'), days: 15 }];
    for (const changes of [...Object.values(scenarios).map((s) => s.changes as WhatIfChange[]), slider]) {
      expect(workOutScenario(plan, changes, 'plan').chances).toEqual((await workOut(changes)).chances);
    }
  });
});
