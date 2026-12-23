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

describe('how late the finished projects were is counted in calendar days', () => {
  it('gives the range from the first baseline\'s finish to the day it was done, which is the day it was delivered where that is recorded: 28 days for one accepted 34 days after', async () => {
    await owner.query('begin');
    try {
      // Three finished projects of the same approach: on their first baseline's date, 10 calendar days after it, and
      // marked done 34 days after it, when the client accepted what had been delivered 28 days after it.
      for (const [i, done] of ['2026-09-30', '2026-10-10', '2026-11-03'].entries()) {
        const id = async () => (await owner.query('select app.uuidv7() as id')).rows[0].id as string;
        const [project, key] = [await id(), await id()];
        await owner.query("insert into project (id, org_id, name, code, phase, starts_on, finishes_on) values ($1, $2, $3, $3, 'closing', '2026-05-03', '2026-09-30')", [project, DEMO.org, `LT${'ABC'[i]}`]);
        await owner.query("insert into plan_task (id, org_id, project_id, position, name, duration, deadline, percent_complete, status, created_by) values ($1, $2, $3, 0, 'Go-live', 0, '2026-09-30', 100, 'done', $4)", [key, DEMO.org, project, U.layla.id]);
        await owner.query('update plan_task set actual_start_on = $2, actual_finish_on = $2 where id = $1', [key, done]);
        await owner.query("insert into plan_baseline (id, org_id, project_id, saved_by, saved_at, tasks) values (app.uuidv7(), $1, $2, $3, '2026-05-03', $4)", [DEMO.org, project, U.layla.id, { [key]: { start: '2026-09-30', finish: '2026-09-30', duration: 0 } }]);
        if (done !== '2026-11-03') continue;
        const party = await id();
        await owner.query("insert into party (id, org_id, project_id, name, kind) values ($1, $2, $3, 'Client', 'client')", [party, DEMO.org, project]);
        await owner.query('update plan_task set owed_to_party_id = $2 where id = $1', [key, party]);
        await owner.query(
          "insert into acceptance (id, org_id, project_id, task_id, party_id, delivered_on, status, accepted_on, evidence, recorded_by) values (app.uuidv7(), $1, $2, $3, $4, '2026-10-28', 'accepted', $5, 'letter', $6)",
          [DEMO.org, project, key, party, done, U.layla.id],
        );
      }
      await owner.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [U.layla.id, DEMO.org]);
      expect((await owner.query('select app.outside_view($1) as v', [DEMO.project])).rows[0].v).toEqual({ approach: 'step_by_step', n: 3, late: 2, min: 10, max: 28 });
    } finally {
      await owner.query('rollback');
    }
  });
});

describe('the outside view\'s helpers stay the database\'s own', () => {
  it('refuses them to the app role', async () => {
    await expect(app.as(U.layla.id, DEMO.org, (q) => q('select app.approach_key($1)', [DEMO.project]))).rejects.toThrow(/permission denied/);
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
