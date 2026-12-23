/**
 * What an applied scenario showed when it was applied (migration 0107; docs/foresight.md section 6.7):
 * `scenario_applied` and `app.keep_applied_scenario`, against every role. Only the manager who applies
 * a scenario keeps its record, and only in the transaction that applies it; the managers alone read it;
 * nothing writes it directly; and another organisation reaches none of it.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { roleUrl } from '../scripts/env';
import { planId } from '../seed/plan';
import { Conn, DEMO, OTHER, TEST_DB, U, prepareTestDatabase, type Query } from './harness';
import { OBSERVER, addObserver } from './registers-fixture';

let app: Conn;

const BOOKING = planId('booking');
const TODAY = '2027-03-10';
const CHANGES = JSON.stringify([{ kind: 'duration', taskId: BOOKING, days: 35 }]);
const EDITS = JSON.stringify({ tasks: [{ taskId: BOOKING, duration: 35 }], links: [], calendar: null });
const RECORD = JSON.stringify({ result: { key: { name: 'Go-live' } }, names: { schedule: { tasks: [], links: [] } } });

beforeAll(async () => {
  await prepareTestDatabase();
  const owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  try {
    await addObserver(owner);
  } finally {
    await owner.end();
  }
  app = await Conn.open('app');
}, 60_000);

afterAll(async () => {
  await app?.close();
});

const count = async (q: Query, text: string, params?: unknown[]) => Number((await q(text, params))[0]!.n);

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

const save = async (q: Query, name: string) =>
  ((await q("select id from app.save_scenario($1, null, null, $2, $3::jsonb, 'plan', $4)", [DEMO.project, name, CHANGES, TODAY])) as { id: string }[])[0]!.id;

const MANAGERS = [U.layla, U.hana] as const;
const OTHERS = [U.yousef, U.omar, U.salma, U.rami, OBSERVER, U.faris, U.maha, U.noura, U.lina] as const;

describe('what an applied scenario showed (migration 0107)', () => {
  it.each(MANAGERS.map((u) => [u.name, u.id]))('%s, a manager, keeps it in the transaction that applies the scenario, and reads it', async (_name, id) => {
    await app.as(id, DEMO.org, async (q) => {
      const scenario = await save(q, 'Longer booking');
      // Not applied yet: nothing to keep.
      expect(await refusal(q, 'select app.keep_applied_scenario($1, $2::jsonb)', [scenario, RECORD])).toBe('22023');
      await q('select app.apply_scenario($1, 1, $2::jsonb)', [scenario, EDITS]);
      await q('select app.keep_applied_scenario($1, $2::jsonb)', [scenario, RECORD]);
      expect(await q('select record from scenario_applied where scenario_id = $1', [scenario])).toEqual([{ record: JSON.parse(RECORD) }]);
      // Kept again in the same apply, it is replaced, never added to.
      await q('select app.keep_applied_scenario($1, $2::jsonb)', [scenario, JSON.stringify({ result: {} })]);
      expect(await count(q, 'select count(*) as n from scenario_applied where scenario_id = $1', [scenario])).toBe(1);
      // Never anything but an object.
      expect(await refusal(q, "select app.keep_applied_scenario($1, '[]'::jsonb)", [scenario])).toBe('22023');
    });
  });

  it('is never written after the apply, nor by the other manager, nor directly', async () => {
    let scenario = '';
    await app.commitAs(U.layla.id, DEMO.org, async (q) => {
      scenario = await save(q, 'Applied by Layla');
      await q('select app.apply_scenario($1, 1, $2::jsonb)', [scenario, EDITS]);
      await q('select app.keep_applied_scenario($1, $2::jsonb)', [scenario, RECORD]);
    });
    await app.as(U.layla.id, DEMO.org, async (q) => {
      expect(await refusal(q, 'select app.keep_applied_scenario($1, $2::jsonb)', [scenario, '{"result":{}}'])).toBe('22023');
      expect(await refusal(q, "update scenario_applied set record = '{}' where scenario_id = $1", [scenario])).toBe('42501');
      expect(await refusal(q, 'delete from scenario_applied where scenario_id = $1', [scenario])).toBe('42501');
      expect(await refusal(q, "insert into scenario_applied (scenario_id, org_id, project_id, applied_at, record) values ($1, $2, $3, now(), '{}')", [scenario, DEMO.org, DEMO.project])).toBe('42501');
    });
    await app.as(U.hana.id, DEMO.org, async (q) => {
      expect(await count(q, 'select count(*) as n from scenario_applied where scenario_id = $1', [scenario])).toBe(1);
      expect(await refusal(q, 'select app.keep_applied_scenario($1, $2::jsonb)', [scenario, '{"result":{}}'])).toBe('22023');
    });
    // Undone, the scenario no longer reads it; removed, it goes with the scenario.
    await app.commitAs(U.layla.id, DEMO.org, async (q) => {
      await q('select app.undo_scenario($1)', [scenario]);
      await q('delete from scenario where id = $1', [scenario]);
      expect(await count(q, 'select count(*) as n from scenario_applied where scenario_id = $1', [scenario])).toBe(0);
    });
  });

  it.each(OTHERS.map((u) => [u.name, u.id]))('%s reads none of it, and keeping one is refused', async (_name, id) => {
    let scenario = '';
    await app.commitAs(U.layla.id, DEMO.org, async (q) => {
      scenario = await save(q, `Applied for ${id.slice(-4)}`);
      await q('select app.apply_scenario($1, 1, $2::jsonb)', [scenario, EDITS]);
      await q('select app.keep_applied_scenario($1, $2::jsonb)', [scenario, RECORD]);
    });
    await app.as(id, DEMO.org, async (q) => {
      expect(await count(q, 'select count(*) as n from scenario_applied')).toBe(0);
      expect(await refusal(q, 'select app.keep_applied_scenario($1, $2::jsonb)', [scenario, RECORD])).toBe('42501');
      expect(await refusal(q, "insert into scenario_applied (scenario_id, org_id, project_id, applied_at, record) values ($1, $2, $3, now(), '{}')", [scenario, DEMO.org, DEMO.project])).toBe('42501');
    });
    await app.commitAs(U.layla.id, DEMO.org, async (q) => {
      await q('select app.undo_scenario($1)', [scenario]);
      await q('delete from scenario where id = $1', [scenario]);
    });
  });

  it('another organisation reaches none of it, and its own manager cannot keep one on a demo scenario', async () => {
    let scenario = '';
    await app.commitAs(U.layla.id, DEMO.org, async (q) => {
      scenario = await save(q, 'Applied, for isolation');
      await q('select app.apply_scenario($1, 1, $2::jsonb)', [scenario, EDITS]);
      await q('select app.keep_applied_scenario($1, $2::jsonb)', [scenario, RECORD]);
    });
    await app.as(OTHER.pm.id, OTHER.org, async (q) => {
      expect(await count(q, 'select count(*) as n from scenario_applied where org_id = $1', [DEMO.org])).toBe(0);
      expect(await refusal(q, 'select app.keep_applied_scenario($1, $2::jsonb)', [scenario, RECORD])).toBe('42501');
    });
    await app.as(OTHER.pm.id, DEMO.org, async (q) => {
      expect(await count(q, 'select count(*) as n from scenario_applied')).toBe(0);
      expect(await refusal(q, 'select app.keep_applied_scenario($1, $2::jsonb)', [scenario, RECORD])).toBe('42501');
    });
    await app.as(null, null, async (q) => {
      expect(await count(q, 'select count(*) as n from scenario_applied')).toBe(0);
    });
  });
});
