/**
 * The time machine (migration 0102; docs/foresight.md sections 6, 10 and 12; docs/architecture.md
 * section 3.16): every role against `scenario` and `penalty_anchor` and their functions, the plan's
 * fingerprint unchanged by a scenario (gate item 8), applying as one change with undo, and both
 * refused whole when a task they touch changed since, naming who changed it (gate item 11). At most 10
 * scenarios not applied, counted under a lock whichever way a row comes; an applied one removed; an
 * apply refused at a version saved since, or when a dependency it holds is linked to another task.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { roleUrl } from '../scripts/env';
import { planId } from '../seed/plan';
import { Conn, DEMO, TEST_DB, U, prepareTestDatabase, type Query } from './harness';
import { OBSERVER, addObserver } from './registers-fixture';

let app: Conn;
let auditor: Conn;

const PENALTY = '01a230c1-0000-7000-8000-000000000001';
const BOOKING = planId('booking');
const GOLIVE = planId('m6');
const SDD = planId('sdd');
const TODAY = '2027-03-10';

beforeAll(async () => {
  await prepareTestDatabase();
  const owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  try {
    await addObserver(owner);
    // The demo contract's delay penalty, confirmed: clause 9.1's rate and clause 9.2's cap.
    await owner.query(
      `insert into contract_item (id, org_id, project_id, kind, fields, origin, review_status, reviewed_by, reviewed_at)
       values ($1, $2, $3, 'penalty', $4, 'manual', 'confirmed', $5, now())`,
      [PENALTY, DEMO.org, DEMO.project, { kind: 'delay', trigger: 'Go-live is late', ratePercent: 0.5, ratePer: 'week', rateBase: 'the total fee', capPercent: 10, capAmount: null, currency: null }, U.layla.id],
    );
  } finally {
    await owner.end();
  }
  app = await Conn.open('app');
  auditor = await Conn.open('owner');
}, 60_000);

afterAll(async () => {
  await app?.close();
  await auditor?.close();
});

const count = async (q: Query, text: string, params?: unknown[]) => Number((await q(text, params))[0]!.n);
/** How many rows a write touched, as its `returning` gives them back. */
const touched = async (q: Query, text: string, params?: unknown[]) => (await q(text, params)).length;

/** Runs a statement in a savepoint and gives back the error code it failed with, or null. */
async function refusal(q: Query, text: string, params?: unknown[]): Promise<string | null> {
  await q('savepoint attempt');
  try {
    await q(text, params);
    await q('release savepoint attempt');
    return null;
  } catch (e) {
    await q('rollback to savepoint attempt');
    return (e as { code?: string }).code ?? 'error';
  }
}

const CHANGES = JSON.stringify([{ kind: 'duration', taskId: BOOKING, days: 35 }]);
const save = (q: Query, name: string, changes = CHANGES) =>
  q("select id, version from app.save_scenario($1, null, null, $2, $3::jsonb, 'plan', $4)", [DEMO.project, name, changes, TODAY]) as Promise<{ id: string; version: number }[]>;
const EDITS = JSON.stringify({ tasks: [{ taskId: BOOKING, duration: 35 }], links: [], calendar: null });

const MANAGERS = [U.layla, U.hana] as const;
const OTHERS = [U.yousef, U.omar, U.salma, U.rami, OBSERVER, U.faris, U.maha, U.noura, U.lina] as const;

describe('who may use the time machine (gate item 13; section 10)', () => {
  it.each(MANAGERS.map((u) => [u.name, u.id]))('%s, a manager, saves, reads and removes a scenario and names the penalty’s milestone', async (_name, id) => {
    await app.as(id, DEMO.org, async (q) => {
      const [made] = await save(q, 'Hosting approved seven weeks late');
      expect(made!.version).toBe(1);
      expect(await q('select name, state, base, made_by from scenario where id = $1', [made!.id])).toEqual([
        { name: 'Hosting approved seven weeks late', state: 'draft', base: 'plan', made_by: id },
      ]);
      await q('select app.set_penalty_anchor($1, $2)', [PENALTY, GOLIVE]);
      expect(await count(q, 'select count(*) as n from penalty_anchor where penalty_id = $1 and task_id = $2', [PENALTY, GOLIVE])).toBe(1);
      expect(await touched(q, 'delete from scenario where id = $1 returning 1 as n', [made!.id])).toBe(1);
    });
  });

  it.each(OTHERS.map((u) => [u.name, u.id]))('%s reads no scenario or anchor, and every write and function is refused', async (_name, id) => {
    let scenarioId = '';
    await app.commitAs(U.layla.id, DEMO.org, async (q) => {
      scenarioId = (await save(q, `Kept for ${id.slice(-4)}`))[0]!.id;
      await q('select app.set_penalty_anchor($1, $2)', [PENALTY, GOLIVE]);
    });
    await app.as(id, DEMO.org, async (q) => {
      expect(await count(q, 'select count(*) as n from scenario')).toBe(0);
      expect(await count(q, 'select count(*) as n from penalty_anchor')).toBe(0);
      expect(await refusal(q, "insert into scenario (id, org_id, project_id, name, fingerprint, basis, worked_out_on, made_by) values (app.uuidv7(), $1, $2, 'Mine', md5('x'), '{}', $3, $4)", [DEMO.org, DEMO.project, TODAY, id])).not.toBeNull();
      expect(await refusal(q, "insert into penalty_anchor (id, org_id, project_id, penalty_id, task_id, set_by) values (app.uuidv7(), $1, $2, $3, $4, $5)", [DEMO.org, DEMO.project, PENALTY, GOLIVE, id])).not.toBeNull();
      expect(await refusal(q, "select * from app.save_scenario($1, null, null, 'Mine', '[]'::jsonb, 'plan', $2)", [DEMO.project, TODAY])).toBe('42501');
      expect(await refusal(q, 'select app.apply_scenario($1, 1, $2::jsonb)', [scenarioId, EDITS])).toBe('42501');
      expect(await refusal(q, 'select app.undo_scenario($1)', [scenarioId])).toBe('42501');
      expect(await refusal(q, 'select app.set_penalty_anchor($1, $2)', [PENALTY, GOLIVE])).toBe('42501');
      expect(await touched(q, "update scenario set name = 'Changed' where id = $1 returning 1 as n", [scenarioId])).toBe(0);
      expect(await touched(q, 'delete from scenario where id = $1 returning 1 as n', [scenarioId])).toBe(0);
      expect(await refusal(q, 'update penalty_anchor set task_id = $1', [SDD])).not.toBeNull();
    });
    await app.commitAs(U.layla.id, DEMO.org, (q) => q('delete from scenario where id = $1', [scenarioId]));
  });

  it('a manager cannot write a scenario’s state or what it applied directly', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const [made] = await save(q, 'Direct');
      expect(await refusal(q, "update scenario set state = 'applied' where id = $1", [made!.id])).toBe('42501');
      expect(await refusal(q, "update scenario set applied = '{}' where id = $1", [made!.id])).toBe('42501');
      expect(await refusal(q, "insert into scenario (id, org_id, project_id, name, fingerprint, basis, worked_out_on, made_by, state, applied_by, applied_at, applied) values (app.uuidv7(), $1, $2, 'x', md5('x'), '{}', $3, $4, 'applied', $4, now(), '{}')", [DEMO.org, DEMO.project, TODAY, U.layla.id])).toBe('42501');
    });
  });

  it('refuses a change outside the fixed set and more than 20', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      expect(await refusal(q, "select * from app.save_scenario($1, null, null, 'Rates', $2::jsonb, 'plan', $3)", [DEMO.project, JSON.stringify([{ kind: 'rate', personId: SDD }]), TODAY])).toBe('23514');
      const many = JSON.stringify(Array.from({ length: 21 }, () => ({ kind: 'defer', taskId: SDD })));
      expect(await refusal(q, "select * from app.save_scenario($1, null, null, 'Many', $2::jsonb, 'plan', $3)", [DEMO.project, many, TODAY])).toBe('23514');
    });
  });

  it('keeps at most 10 scenarios not applied per project, whether saved or inserted directly', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      for (let i = 1; i <= 10; i++) await save(q, `Option ${i}`);
      expect(await refusal(q, "select * from app.save_scenario($1, null, null, 'Eleventh', '[]'::jsonb, 'plan', $2)", [DEMO.project, TODAY])).toBe('22023');
      expect(
        await refusal(q, "insert into scenario (id, org_id, project_id, name, fingerprint, basis, worked_out_on, made_by) values (app.uuidv7(), $1, $2, 'Direct', md5('x'), '{}', $3, $4)", [DEMO.org, DEMO.project, TODAY, U.layla.id]),
      ).toBe('22023');
      // An applied one does not count: applying one of the ten makes room for another.
      const [first] = (await q("select id, version from scenario where name = 'Option 1'")) as { id: string; version: number }[];
      expect(((await q('select app.apply_scenario($1, $2, $3::jsonb) as r', [first!.id, first!.version, EDITS]))[0] as { r: { ok: boolean } }).r.ok).toBe(true);
      expect(await save(q, 'Eleventh, once one is applied')).toHaveLength(1);
      expect(await refusal(q, "select * from app.save_scenario($1, null, null, 'Twelfth', '[]'::jsonb, 'plan', $2)", [DEMO.project, TODAY])).toBe('22023');
    });
  });

  it('counts them under the project’s lock, so two saved at once never make 11', async () => {
    const other = await Conn.open('app');
    const owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
    await owner.connect();
    try {
      await app.commitAs(U.layla.id, DEMO.org, async (q) => {
        for (let i = 1; i <= 9; i++) await save(q, `Locked ${i}`);
      });
      let release!: () => void;
      const held = new Promise<void>((r) => (release = r));
      let saved!: () => void;
      const inserted = new Promise<void>((r) => (saved = r));
      const first = app.commitAs(U.layla.id, DEMO.org, async (q) => {
        await save(q, 'Tenth, by Layla');
        saved();
        await held;
      });
      await inserted;
      const second = other.as(U.hana.id, DEMO.org, (q) => refusal(q, "select * from app.save_scenario($1, null, null, 'Tenth, by Hana', '[]'::jsonb, 'plan', $2)", [DEMO.project, TODAY]));
      // Hana's save waits for Layla's to end before it counts.
      for (let i = 0; i < 200; i++) {
        if ((await owner.query("select count(*)::int as n from pg_locks where locktype = 'advisory' and not granted")).rows[0].n > 0) break;
        await new Promise((r) => setTimeout(r, 25));
      }
      expect((await owner.query("select count(*)::int as n from pg_locks where locktype = 'advisory' and not granted")).rows[0].n).toBe(1);
      release();
      await first;
      expect(await second).toBe('22023');
      expect((await owner.query('select count(*)::int as n from scenario where project_id = $1', [DEMO.project])).rows[0].n).toBe(10);
    } finally {
      await owner.query("delete from scenario where name like 'Locked %' or name like 'Tenth, %'");
      await owner.end();
      await other.close();
    }
  });

  it('only a milestone owed to a party, with a date, and a confirmed penalty, can anchor a penalty, and only through the function', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      expect(await refusal(q, 'select app.set_penalty_anchor($1, $2)', [PENALTY, SDD])).toBe('22023');
      await q('select app.set_penalty_anchor($1, $2)', [PENALTY, GOLIVE]);
      // A manager cannot point the anchor at another task, of this project or any other, by writing the row.
      expect(await refusal(q, 'update penalty_anchor set task_id = $1 where penalty_id = $2', [SDD, PENALTY])).toBe('42501');
      expect(await refusal(q, 'update penalty_anchor set task_id = gen_random_uuid() where penalty_id = $1', [PENALTY])).toBe('42501');
      expect(
        await refusal(q, 'insert into penalty_anchor (id, org_id, project_id, penalty_id, task_id, set_by) values (app.uuidv7(), $1, $2, $3, $4, $5)', [DEMO.org, DEMO.project, PENALTY, SDD, U.layla.id]),
      ).toBe('42501');
      expect(await q('select task_id from penalty_anchor where penalty_id = $1', [PENALTY])).toEqual([{ task_id: GOLIVE }]);
    });
  });
});

describe('a scenario changes nothing until applied (gate item 8)', () => {
  it('leaves the plan’s fingerprint as it was', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const [{ f: before }] = (await q('select app.plan_fingerprint($1) as f', [DEMO.project])) as [{ f: string }];
      const [made] = await save(q, 'Hosting approved seven weeks late', JSON.stringify([{ kind: 'start', taskId: planId('hosting'), on: '2027-05-03' }]));
      await q("select * from app.save_scenario($1, $2, 1, 'Hosting approved seven weeks late', '[]'::jsonb, 'pace', $3)", [DEMO.project, made!.id, TODAY]);
      const [{ f: after }] = (await q('select app.plan_fingerprint($1) as f', [DEMO.project])) as [{ f: string }];
      expect(after).toBe(before);
      expect(await q('select fingerprint from scenario where id = $1', [made!.id])).toEqual([{ fingerprint: before }]);
      // Any change to the plan changes it.
      await q('update plan_task set duration = duration + 1, version = version + 1 where id = $1', [SDD]);
      const [{ f: changed }] = (await q('select app.plan_fingerprint($1) as f', [DEMO.project])) as [{ f: string }];
      expect(changed).not.toBe(before);
    });
  });
});

describe('applying, and undo (gate item 11; section 6.7)', () => {
  const booking = async (q: Query) => (await q('select duration, version from plan_task where id = $1', [BOOKING]))[0] as { duration: number; version: number };

  it('writes the Schedule as one change, keeps it in the history, and undo puts it back', async () => {
    let id = '';
    let before = { duration: 0, version: 0 };
    await app.commitAs(U.layla.id, DEMO.org, async (q) => {
      before = await booking(q);
      id = (await save(q, 'Longer booking'))[0]!.id;
    });
    await app.commitAs(U.layla.id, DEMO.org, async (q) => {
      expect(await q('select app.apply_scenario($1, 1, $2::jsonb) as r', [id, EDITS])).toEqual([{ r: { ok: true, tasks: 1, links: 0, calendar: false } }]);
      expect((await booking(q)).duration).toBe(35);
      expect(await q('select state, applied_by from scenario where id = $1', [id])).toEqual([{ state: 'applied', applied_by: U.layla.id }]);
      // An applied scenario is no longer changed directly.
      expect(await touched(q, "update scenario set name = 'Changed' where id = $1 returning 1 as n", [id])).toBe(0);
    });
    await app.commitAs(U.hana.id, DEMO.org, async (q) => {
      expect(await q('select app.undo_scenario($1) as r', [id])).toEqual([{ r: { ok: true } }]);
      expect((await booking(q)).duration).toBe(before.duration);
      expect(await q('select state, undone_by from scenario where id = $1', [id])).toEqual([{ state: 'undone', undone_by: U.hana.id }]);
    });
    await auditor.as(null, null, async (q) => {
      expect(await count(q, "select count(*) as n from audit_event where subject_id = $1 and action = 'scenario.apply' and actor_user_id = $2", [id, U.layla.id])).toBe(1);
      expect(await count(q, "select count(*) as n from audit_event where subject_id = $1 and action = 'scenario.undo' and actor_user_id = $2", [id, U.hana.id])).toBe(1);
    });
  });

  it('removes an applied scenario from the list and leaves what it wrote in the Schedule and its history', async () => {
    let id = '';
    await app.commitAs(U.layla.id, DEMO.org, async (q) => {
      id = (await save(q, 'Applied, then removed'))[0]!.id;
      expect(((await q('select app.apply_scenario($1, 1, $2::jsonb) as r', [id, EDITS]))[0] as { r: { ok: boolean } }).r.ok).toBe(true);
    });
    await app.commitAs(U.hana.id, DEMO.org, async (q) => {
      expect(await touched(q, 'delete from scenario where id = $1 returning 1 as n', [id])).toBe(1);
      expect((await booking(q)).duration).toBe(35);
      // Its undo went with it.
      expect(await refusal(q, 'select app.undo_scenario($1)', [id])).toBe('P0002');
    });
    await auditor.as(null, null, async (q) => {
      expect(await count(q, "select count(*) as n from audit_event where subject_id = $1 and action = 'scenario.apply'", [id])).toBe(1);
    });
  });

  it('refuses an apply worked out from a version saved over since', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const [made] = await save(q, 'Saved over');
      await q("select * from app.save_scenario($1, $2, 1, 'Saved over', $3::jsonb, 'plan', $4)", [DEMO.project, made!.id, CHANGES, TODAY]);
      expect(await refusal(q, 'select app.apply_scenario($1, 1, $2::jsonb)', [made!.id, EDITS])).toBe('40001');
      expect(((await q('select app.apply_scenario($1, 2, $2::jsonb) as r', [made!.id, EDITS]))[0] as { r: { ok: boolean } }).r.ok).toBe(true);
    });
  });

  it('is refused whole when a dependency it holds is linked to another task since, and the fingerprint says so', async () => {
    const entry = '01a230c1-0000-7000-8000-0000000000d1';
    const link = '01a230c1-0000-7000-8000-0000000000d2';
    const hosting = planId('hosting');
    await auditor.as(null, null, async (q) => {
      await q(
        `insert into register_entry (id, org_id, project_id, kind, title, status, raised_on, fields, state, origin, sharing, confirmed_by, created_by)
         values ($1, $2, $3, 'dependency', 'The client’s written approval of the hosting company.', 'open', '2027-02-24', $4, 'confirmed', 'entry', 'internal', $5, $5)`,
        [entry, DEMO.org, DEMO.project, { onPartyId: DEMO.partyClient, onPersonId: null, needed: null, neededBy: '2027-03-15', direction: 'we_wait' }, U.layla.id],
      );
      await q("insert into record_link (id, org_id, project_id, from_type, from_id, to_type, to_id, relation, created_by) values ($1, $2, $3, 'register_entry', $4, 'plan_task', $5, 'related', $6)", [
        link, DEMO.org, DEMO.project, entry, hosting, U.layla.id,
      ]);
      await q('commit');
      await q('begin');
    });
    try {
      let made = { id: '', version: 0 };
      let before = '';
      await app.commitAs(U.layla.id, DEMO.org, async (q) => {
        made = (await save(q, 'Hosting approved seven weeks late', JSON.stringify([{ kind: 'dependency', entryId: entry, on: '2027-05-03' }])))[0]!;
        before = ((await q('select app.plan_fingerprint($1) as f', [DEMO.project]))[0] as { f: string }).f;
      });
      // The entry is linked to another task: a hold worked out on Production environment ready would land on Build appointment booking.
      await auditor.as(null, null, async (q) => {
        await q('update record_link set to_id = $2 where id = $1', [link, BOOKING]);
        await q('commit');
        await q('begin');
      });
      await app.as(U.layla.id, DEMO.org, async (q) => {
        expect(((await q('select app.plan_fingerprint($1) as f', [DEMO.project]))[0] as { f: string }).f).not.toBe(before);
        const edits = JSON.stringify({ tasks: [{ taskId: BOOKING, constraintType: 'SNET', constraintDate: '2027-05-03' }], links: [], calendar: null });
        const [{ r }] = (await q('select app.apply_scenario($1, $2, $3::jsonb) as r', [made.id, made.version, edits])) as [{ r: { ok: boolean; changed: unknown[] } }];
        expect(r).toEqual({ ok: false, changed: [{ entryId: entry, entry: true, name: 'The client’s written approval of the hosting company.' }] });
      });
    } finally {
      await auditor.as(null, null, async (q) => {
        await q("delete from scenario where name = 'Hosting approved seven weeks late'");
        await q('delete from record_link where id = $1', [link]);
        await q('delete from register_entry where id = $1', [entry]);
        await q('commit');
        await q('begin');
      });
    }
  });

  it('is refused whole, naming the task and who changed it, when a task it touches changed since it was worked out', async () => {
    let id = '';
    await app.commitAs(U.layla.id, DEMO.org, async (q) => {
      id = (await save(q, 'Start the build while the design is reviewed'))[0]!.id;
    });
    await app.commitAs(U.hana.id, DEMO.org, (q) => q('update plan_task set notes = $2, duration = duration + 1, version = version + 1 where id = $1', [BOOKING, 'Two more screens.']));
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const [{ r }] = (await q('select app.apply_scenario($1, 1, $2::jsonb) as r', [id, EDITS])) as [{ r: { ok: boolean; changed: unknown[] } }];
      expect(r).toEqual({ ok: false, changed: [{ taskId: BOOKING, name: 'Build appointment booking', by: 'Hana Aziz' }] });
      expect(await q('select state from scenario where id = $1', [id])).toEqual([{ state: 'draft' }]);
    });
  });

  it('undo names no one when the change since was made by no one the history names, not who applied it', async () => {
    let id = '';
    await app.commitAs(U.layla.id, DEMO.org, async (q) => {
      id = (await save(q, 'Applied, then changed by the worker'))[0]!.id;
      await q('select app.apply_scenario($1, 1, $2::jsonb)', [id, EDITS]);
    });
    // A change with no one acting: the worker, a migration, the seed.
    await auditor.as(null, null, async (q) => {
      await q('update plan_task set duration = 37, version = version + 1 where id = $1', [BOOKING]);
      await q('commit');
      await q('begin');
    });
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const [{ r }] = (await q('select app.undo_scenario($1) as r', [id])) as [{ r: { ok: boolean; changed: { name: string; by: string | null }[] } }];
      expect(r).toEqual({ ok: false, changed: [{ taskId: BOOKING, name: 'Build appointment booking', by: null }] });
    });
  });

  it('undo is refused whole, naming the task, when it changed since it was applied', async () => {
    let id = '';
    await app.commitAs(U.layla.id, DEMO.org, async (q) => {
      id = (await save(q, 'Applied then changed'))[0]!.id;
      await q('select app.apply_scenario($1, 1, $2::jsonb)', [id, EDITS]);
    });
    await app.commitAs(U.hana.id, DEMO.org, (q) => q('update plan_task set duration = 36, version = version + 1 where id = $1', [BOOKING]));
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const [{ r }] = (await q('select app.undo_scenario($1) as r', [id])) as [{ r: { ok: boolean; changed: { name: string; by: string }[] } }];
      expect(r.ok).toBe(false);
      expect(r.changed).toEqual([{ taskId: BOOKING, name: 'Build appointment booking', by: 'Hana Aziz' }]);
      expect((await booking(q)).duration).toBe(36);
    });
  });

  it('writes the calendar copy’s days off to the project calendar, and undo takes them away', async () => {
    let id = '';
    const days = ['2027-05-16', '2027-05-17', '2027-05-18', '2027-05-19', '2027-05-20'];
    await app.commitAs(U.layla.id, DEMO.org, async (q) => {
      id = (await save(q, 'Holidays from 16 to 20 May 2027', JSON.stringify([{ kind: 'daysOff', from: days[0], to: days[4] }])))[0]!.id;
      const edits = JSON.stringify({ tasks: [], links: [], calendar: { workingWeekdays: [0, 1, 2, 3, 4], holidays: days } });
      expect(((await q('select app.apply_scenario($1, 1, $2::jsonb) as r', [id, edits]))[0] as { r: { calendar: boolean } }).r.calendar).toBe(true);
      expect(await q('select holidays::text[] as h from project where id = $1', [DEMO.project])).toEqual([{ h: days }]);
    });
    await app.commitAs(U.layla.id, DEMO.org, async (q) => {
      expect(await q('select app.undo_scenario($1) as r', [id])).toEqual([{ r: { ok: true } }]);
      expect(await q('select holidays::text[] as h from project where id = $1', [DEMO.project])).toEqual([{ h: [] }]);
    });
  });

  it('never writes the baseline or a contract date', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const read = () => q('select (select count(*) from plan_baseline where project_id = $1)::int as baselines, (select deadline::text from plan_task where id = $2) as golive', [DEMO.project, GOLIVE]);
      const before = await read();
      const [made] = await save(q, 'Longer again');
      await q('select app.apply_scenario($1, 1, $2::jsonb)', [made!.id, JSON.stringify({ tasks: [{ taskId: BOOKING, duration: 40 }], links: [], calendar: null })]).catch(() => null);
      expect(await read()).toEqual(before);
    });
  });
});
