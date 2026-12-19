/**
 * The progress history at the data layer (migration 0100; docs/foresight.md sections 4 and 12): every
 * change to a task's percent adds a row dated with the project's day, by whatever route; no role updates
 * or deletes one, or writes one directly; a task's actual start and finish follow its percent, and the
 * app role cannot write them; the history is read as the Schedule is, by every role of the project and
 * by no one else; and the seed's history gives Requirements workshops its actual dates.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { roleUrl } from '../scripts/env';
import { planId } from '../seed/plan';
import { Conn, DEMO, OTHER, TEST_DB, U, prepareTestDatabase, type Query } from './harness';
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

const DENIED = /permission denied|row-level security/;
const TODAY = '2027-03-10';
const pin = (q: Query, day = TODAY) => q("select set_config('app.today', $1, true)", [day]);
const sdd = planId('sdd');
const ux = planId('ux');
const envs = planId('envs');

/** Sets a task's percent as the task panel does, with the status the percent implies. */
async function setPercent(q: Query, task: string, percent: number): Promise<void> {
  await q(
    `update plan_task set percent_complete = $2::smallint, status = (case when $2::smallint = 100 then 'done' when $2::smallint > 0 then 'in_progress' else 'not_started' end)::task_status, version = version + 1 where id = $1`,
    [task, percent],
  );
}

const events = (q: Query, task: string) => q('select percent, on_day::text as on, source, by_user from task_progress_event where task_id = $1 order by on_day, at, id', [task]);

describe('the seed keeps QPP\'s progress history (section 14.1)', () => {
  it('gives Requirements workshops its actual start of 24 January 2027 and finish of 4 February 2027', async () => {
    const row = (await owner.query('select actual_start_on::text as s, actual_finish_on::text as f from plan_task where id = $1', [planId('workshops')])).rows[0];
    expect(row).toEqual({ s: '2027-01-24', f: '2027-02-04' });
    const kept = (await owner.query('select progress_kept_from::text as d from project where id = $1', [DEMO.project])).rows[0].d;
    expect(kept).toBe('2026-12-01');
  });

  it('ends at the percents the tasks hold, so step 3c\'s pace is unchanged', async () => {
    const off = (
      await owner.query(
        `select t.name from plan_task t where t.project_id = $1 and app.progress_at(t.id, '2027-03-10') <> t.percent_complete`,
        [DEMO.project],
      )
    ).rows;
    expect(off).toEqual([]);
  });
});

describe('every change to a task\'s percent is kept, dated with the project\'s day', () => {
  it('records an edit by the person who made it, and the actual start when it first rises above 0', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      await pin(q);
      await setPercent(q, envs, 20);
      expect(await events(q, envs)).toEqual([{ percent: 20, on: TODAY, source: 'edit', by_user: U.layla.id }]);
      expect((await q('select actual_start_on::text as s, actual_finish_on as f from plan_task where id = $1', [envs]))[0]).toEqual({ s: TODAY, f: null });
      // Several changes on one day are all kept; the reading takes the last.
      await setPercent(q, envs, 35);
      expect((await events(q, envs)).map((e) => e.percent)).toEqual([20, 35]);
      expect((await q("select app.progress_at($1, '2027-03-10') as p", [envs]))[0]!.p).toBe(35);
      expect((await q("select app.progress_at($1, '2027-03-09') as p", [envs]))[0]!.p).toBe(0);
    });
  });

  it('sets the actual finish at 100%, clears it if the percent drops back, and keeps the actual start', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      await pin(q);
      await setPercent(q, sdd, 100);
      expect((await q('select actual_start_on::text as s, actual_finish_on::text as f from plan_task where id = $1', [sdd]))[0]).toEqual({ s: '2027-02-02', f: TODAY });
      await pin(q, '2027-03-11');
      await setPercent(q, sdd, 90);
      expect((await q('select actual_start_on::text as s, actual_finish_on as f from plan_task where id = $1', [sdd]))[0]).toEqual({ s: '2027-02-02', f: null });
      expect((await events(q, sdd)).slice(-2).map((e) => [e.percent, e.on])).toEqual([[100, TODAY], [90, '2027-03-11']]);
    });
  });

  it('records a check-in that carries a percent as a check-in', async () => {
    await app.as(U.yousef.id, DEMO.org, async (q) => {
      await pin(q);
      await q("select * from app.check_in($1, $2, 'likely', 70::smallint, null, null, $3::date)", [sdd, DEMO.people.yousef, TODAY]);
      expect((await events(q, sdd)).at(-1)).toMatchObject({ percent: 70, on: TODAY, source: 'checkin' });
    });
  });

  it('records nothing when the percent does not change', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      await pin(q);
      const before = (await events(q, ux)).length;
      await q("update plan_task set notes = 'A note.', version = version + 1 where id = $1", [ux]);
      expect(await events(q, ux)).toHaveLength(before);
    });
  });
});

describe('no role writes the history or the actual dates directly', () => {
  const ROLES = [
    ['the project manager', U.layla.id],
    ['the co-manager', U.hana.id],
    ['a team member', U.yousef.id],
    ['the sponsor', U.omar.id],
  ] as const;

  it.each(ROLES)('%s cannot insert, update or delete an event', async (_, user) => {
    for (const sql of [
      "insert into task_progress_event (org_id, project_id, task_id, percent, on_day, source) values ($1, $2, $3, 50, '2027-03-10', 'edit')",
      'update task_progress_event set percent = 99 where project_id = $2 and $1::uuid is not null and $3::uuid is not null',
      'delete from task_progress_event where project_id = $2 and $1::uuid is not null and $3::uuid is not null',
    ]) {
      await expect(app.as(user, DEMO.org, (q) => q(sql, [DEMO.org, DEMO.project, sdd]))).rejects.toThrow(DENIED);
    }
  });

  it.each(ROLES)('%s cannot set a task\'s actual dates', async (_, user) => {
    await expect(app.as(user, DEMO.org, (q) => q("update plan_task set actual_start_on = '2027-01-01' where id = $1", [sdd]))).rejects.toThrow(DENIED);
    await expect(app.as(user, DEMO.org, (q) => q("update plan_task set actual_finish_on = '2027-01-01' where id = $1", [sdd]))).rejects.toThrow(DENIED);
  });

  it('a task inserted with actual dates gets the ones its percent gives', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      await pin(q);
      const id = (await q('select app.uuidv7() as id'))[0]!.id as string;
      await q(
        `insert into plan_task (id, org_id, project_id, position, name, duration, percent_complete, status, created_by, actual_start_on, actual_finish_on)
         values ($1, $2, $3, 999999, 'Inserted', 3, 0, 'not_started', $4, '2020-01-01', '2020-01-02')`,
        [id, DEMO.org, DEMO.project, U.layla.id],
      );
      expect((await q('select actual_start_on, actual_finish_on from plan_task where id = $1', [id]))[0]).toEqual({ actual_start_on: null, actual_finish_on: null });
      expect(await events(q, id)).toEqual([]);
    });
  });

  it('a task made already under way, or done, has no actual dates the history did not see', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      await pin(q);
      for (const [percent, status] of [[40, 'in_progress'], [100, 'done']] as const) {
        const id = (await q('select app.uuidv7() as id'))[0]!.id as string;
        await q(
          `insert into plan_task (id, org_id, project_id, position, name, duration, percent_complete, status, created_by)
           values ($1, $2, $3, 999998, 'Made under way', 3, $4::smallint, $5::task_status, $6)`,
          [id, DEMO.org, DEMO.project, percent, status, U.layla.id],
        );
        expect((await q('select actual_start_on, actual_finish_on from plan_task where id = $1', [id]))[0]).toEqual({ actual_start_on: null, actual_finish_on: null });
        // Its history begins with the percent it was made with.
        expect((await events(q, id)).map((e) => e.percent)).toEqual([percent]);
      }
    });
  });
});

describe('a task deleted and put back keeps its history', () => {
  it('saves its events and actual dates with it, and puts them back with no new event', async () => {
    const workshops = planId('workshops');
    await app.as(U.layla.id, DEMO.org, async (q) => {
      await pin(q);
      const before = await events(q, workshops);
      const version = (await q('select version from plan_task where id = $1', [workshops]))[0]!.version;
      const trash = (await q('select app.delete_tasks($1, $2) as t', [DEMO.project, JSON.stringify([{ id: workshops, version }])]))[0]!.t;
      expect(await events(q, workshops)).toEqual([]);
      await q('select * from app.restore_tasks($1)', [trash]);
      expect(await events(q, workshops)).toEqual(before);
      expect((await q('select actual_start_on::text as s, actual_finish_on::text as f from plan_task where id = $1', [workshops]))[0]).toEqual({ s: '2027-01-24', f: '2027-02-04' });
    });
  });

  it('refuses the restore grant to the app role', async () => {
    await expect(app.as(U.layla.id, DEMO.org, (q) => q('insert into progress_restore_grant (txid) values (txid_current())'))).rejects.toThrow(/permission denied/);
  });
});

describe('the history is read as the Schedule is (section 10)', () => {
  const count = (user: string, org: string) => app.as(user, org, async (q) => Number((await q('select count(*) as n from task_progress_event where project_id = $1', [DEMO.project]))[0]!.n));

  it.each([
    ['the project manager', U.layla.id],
    ['the co-manager', U.hana.id],
    ['a team member', U.yousef.id],
    ['the sponsor', U.omar.id],
  ] as const)('%s reads it', async (_, user) => {
    expect(await count(user, DEMO.org)).toBeGreaterThan(10);
  });

  it.each([
    ['the client representative', U.salma.id],
    ['the vendor representative', U.rami.id],
    ['the observer', OBSERVER.id],
    ['the owner with no project role', U.faris.id],
    ['the admin with no project role', U.maha.id],
    ['the portfolio lead with no project role', U.noura.id],
  ] as const)('%s reads none of it', async (_, user) => {
    expect(await count(user, DEMO.org)).toBe(0);
  });

  it('the other organisation reads none of it, and the demo none of theirs', async () => {
    expect(await count(OTHER.pm.id, OTHER.org)).toBe(0);
    const theirs = await app.as(U.layla.id, DEMO.org, async (q) => Number((await q('select count(*) as n from task_progress_event where org_id = $1', [OTHER.org]))[0]!.n));
    expect(theirs).toBe(0);
  });
});

describe('app.progress_at reads with the caller\'s own rights', () => {
  it('gives a reader of the Schedule the percent of the day, and anyone else 0, with nothing recorded to read', async () => {
    const at = (user: string) => app.as(user, DEMO.org, async (q) => (await q("select app.progress_at($1, '2027-02-01') as p", [planId('workshops')]))[0]!.p);
    expect(await at(U.yousef.id)).toBe(80);
    expect(await at(OBSERVER.id)).toBe(0);
    expect(await at(U.salma.id)).toBe(0);
  });

  it('keeps the trigger\'s helpers from the app role', async () => {
    for (const sql of ["select app.progress_source($1, 50::smallint)", 'select app.record_progress()']) {
      await expect(app.as(U.layla.id, DEMO.org, (q) => q(sql, sql.includes('$1') ? [sdd] : []))).rejects.toThrow(/permission denied|trigger functions can only be called as triggers/);
    }
  });
});

describe('an archived project keeps its history read-only', () => {
  it('carries the archive guard', async () => {
    const guard = (await owner.query("select 1 from pg_trigger where tgrelid = 'public.task_progress_event'::regclass and tgname = 'task_progress_event_archived'")).rows;
    expect(guard).toHaveLength(1);
  });
});
