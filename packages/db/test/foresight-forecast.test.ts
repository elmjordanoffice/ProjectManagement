/**
 * The forecast's inputs and the outside view at the data layer (migration 0101; docs/foresight.md
 * sections 5, 10 and 12): `app.forecast_inputs` reads the progress history with the caller's own rights,
 * so it gives the history to those who read the Schedule and nothing to anyone else; `app.outside_view`
 * answers the managers alone, with counts and never an id; and a snapshot keeps the replay its pipeline
 * set as it was added.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { roleUrl } from '../scripts/env';
import { Conn, DEMO, OTHER, TEST_DB, U, prepareTestDatabase } from './harness';
import { OBSERVER, addObserver } from './registers-fixture';

let app: Conn;
let owner: pg.Client;

beforeAll(async () => {
  await prepareTestDatabase();
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  await addObserver(owner);
  app = await Conn.open('app');
}, 60_000);

afterAll(async () => {
  await app?.close();
  await owner?.end();
});

const MANAGERS = [
  ['the project manager', U.layla.id],
  ['the co-manager', U.hana.id],
] as const;
const PLAN_READERS = [
  ['a team member', U.yousef.id],
  ['the sponsor', U.omar.id],
] as const;
const NO_PLAN = [
  ['the client representative', U.salma.id],
  ['the vendor representative', U.rami.id],
  ['the observer', OBSERVER.id],
  ['the owner with no project role', U.faris.id],
  ['the admin with no project role', U.maha.id],
  ['the portfolio lead with no project role', U.noura.id],
] as const;

type Inputs = { keptFrom: string; events: { taskId: string; on: string; percent: number }[] } | null;
const inputs = (user: string, org: string = DEMO.org) => app.as(user, org, async (q) => (await q("select app.forecast_inputs($1, '2027-03-10') as v", [DEMO.project]))[0]!.v as Inputs);
const outside = (user: string, org: string = DEMO.org) => app.as(user, org, async (q) => (await q('select app.outside_view($1) as v', [DEMO.project]))[0]!.v as unknown);

describe('app.forecast_inputs reads the history with the caller\'s rights', () => {
  it.each([...MANAGERS, ...PLAN_READERS])('%s reads the history, the last change of each day', async (_, user) => {
    const v = (await inputs(user))!;
    expect(v.keptFrom).toBe('2026-12-01');
    expect(v.events.length).toBe(19);
    expect(v.events.every((e) => e.on <= '2027-03-10')).toBe(true);
  });

  it.each(NO_PLAN)('%s reads nothing', async (_, user) => {
    expect(await inputs(user)).toBeNull();
  });

  it('the other organisation reads nothing of the demo', async () => {
    expect(await inputs(OTHER.pm.id, OTHER.org)).toBeNull();
  });
});

describe('app.outside_view answers the managers alone (E92)', () => {
  it.each(MANAGERS)('%s reads the counts, with no id', async (_, user) => {
    expect(await outside(user)).toEqual({ approach: 'step_by_step', n: 0 });
  });

  it.each([...PLAN_READERS, ...NO_PLAN])('%s reads nothing', async (_, user) => {
    expect(await outside(user)).toBeNull();
  });

  it('the other organisation reads nothing of the demo', async () => {
    expect(await outside(OTHER.pm.id, OTHER.org)).toBeNull();
  });
});

describe('the outside view\'s helpers stay the database\'s own', () => {
  it('refuses them to the app role', async () => {
    for (const sql of ['select app.approach_key($1)', "select app.workdays_between('2027-01-03', '2027-01-10', '{0,1,2,3,4}', '{}') where $1::uuid is not null"]) {
      await expect(app.as(U.layla.id, DEMO.org, (q) => q(sql, [DEMO.project]))).rejects.toThrow(/permission denied/);
    }
  });
});

describe('a snapshot keeps the replay its pipeline set', () => {
  it('copies it in as the row is added, and the row is never changed after', async () => {
    const id = (await owner.query('select app.uuidv7() as id')).rows[0].id as string;
    await owner.query('begin');
    try {
      await owner.query("select set_config('app.status_replay', '{\"finish\":null,\"releases\":null}', true), set_config('app.status_replay_managers', '', true)");
      await owner.query(
        `insert into status_snapshot (id, org_id, project_id, status, since_on, computed_on, reasons, evidence_key, rule_version)
         values ($1, $2, $3, 'on_track', '2027-03-10', '2027-03-10', '[]', repeat('0', 64), 1)`,
        [id, DEMO.org, DEMO.project],
      );
      const row = (await owner.query('select replay, replay_managers from status_snapshot where id = $1', [id])).rows[0];
      expect(row).toEqual({ replay: { finish: null, releases: null }, replay_managers: null });
      await expect(owner.query("update status_snapshot set replay = '{}' where id = $1", [id])).rejects.toThrow(/only added/);
    } finally {
      await owner.query('rollback');
    }
  });
});
