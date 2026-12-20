/**
 * Benefits at the database, as the review of Phase 5 found them wanting (migration 0109; docs/closure-and-portfolio.md
 * sections 5.2 and 5.3):
 * - measuring starts on recorded evidence when the start milestone is done with no actual finish, as on a project
 *   that went live before Phase 4's progress history: its acceptance's accepted day, else its delivered day, and
 *   failing both the benefit is said to wait for a day no one recorded, never on a day made up (finding 4);
 * - the measure opens only for `app.set_benefit_measure`, under a grant keyed by the transaction that the app role
 *   can neither read nor write: a session setting no longer opens it (finding 14);
 * - an import's file key is the organisation's own, for the bytes' SHA-256 (finding 16).
 *
 * On the demo's Qamar patient portal, whose go-live is not done as seeded.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { roleUrl } from '../scripts/env';
import { Conn, DEMO, OTHER, TEST_DB, U, prepareTestDatabase, type Query } from './harness';
import { FIXTURE, addObserver, insertRegisterFixture } from './registers-fixture';

let app: Conn;
let owner: Conn;
const ORG = DEMO.org;
const P = DEMO.project;
const TODAY = '2027-03-10';
/** Omar Saleh owns B2, measured from go-live as seeded; B1 is measured from a date. */
const B1 = FIXTURE.benefit(1);
const B2 = FIXTURE.benefit(2);
const SHA = 'c'.repeat(64);

const today = (q: Query) => q("select set_config('app.today', $1, true)", [TODAY]);
const version = async (q: Query, id: string) => (await q('select version from register_entry where id = $1', [id]))[0]!.version as number;
async function attempt(q: Query, text: string, params?: unknown[]): Promise<string> {
  await q('savepoint attempt');
  try {
    await q(text, params);
    await q('release savepoint attempt');
    return 'ok';
  } catch (e) {
    await q('rollback to savepoint attempt');
    return (e as Error).message;
  }
}

let goLive = '';

beforeAll(async () => {
  await prepareTestDatabase();
  const c = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await c.connect();
  try {
    await addObserver(c);
    await insertRegisterFixture(c);
  } finally {
    await c.end();
  }
  app = await Conn.open('app');
  owner = await Conn.open('owner');
  await app.commitAs(U.layla.id, ORG, async (q) => {
    await today(q);
    await q('select app.set_benefit_measure($1, $2, $3)', [B1, await version(q, B1), { unit: '%', better: 'up', decimals: 0, measureFrom: { date: '2027-01-01' }, every: 'month' }]);
    await q('select app.set_benefit_measure($1, $2, $3)', [B2, await version(q, B2), { unit: 'requests', better: 'up', decimals: 1, every: 'month' }]);
    goLive = (await q('select app.benefit_start_milestone($1) as id', [P]))[0]!.id as string;
  });
  // Go-live done before the progress history began: 100% and done, no actual finish, as 0100's backfill leaves it.
  await owner.commitAs(null, null, async (q) => {
    await q("select set_config('app.today', $1, true)", [TODAY]);
    await q("update plan_task set percent_complete = 100, status = 'done' where id = $1", [goLive]);
    await q('update plan_task set actual_start_on = null, actual_finish_on = null where id = $1', [goLive]);
  });
}, 60_000);

afterAll(async () => {
  await app?.close();
  await owner?.close();
});

const startedOn = () =>
  app.as(U.layla.id, ORG, async (q) => {
    await today(q);
    const [row] = await q('select started_on::text, start_done from app.benefit_states($1) where benefit_id = $2', [P, B2]);
    return row as { started_on: string | null; start_done: boolean | null };
  });

describe('when measuring starts on a go-live done with no actual finish (review finding 4)', () => {
  it('waits, saying the milestone is done with no day recorded, while nothing records a day', async () => {
    expect(await startedOn()).toEqual({ started_on: null, start_done: true });
  });

  it('starts on the day it was delivered, then on the day it was accepted, once recorded', async () => {
    const id = '01a2309e-9c00-7000-8000-00000000c001';
    await owner.commitAs(null, null, (q) =>
      q("insert into acceptance (id, org_id, project_id, task_id, party_id, delivered_on, status, recorded_by) values ($1, $2, $3, $4, $5, '2027-02-03', 'delivered', $6)", [
        id, ORG, P, goLive, DEMO.partyClient, U.layla.id,
      ]),
    );
    expect(await startedOn()).toEqual({ started_on: '2027-02-03', start_done: true });
    await owner.commitAs(null, null, (q) => q("update acceptance set status = 'accepted', accepted_on = '2027-02-08', evidence = 'letter' where id = $1", [id]));
    expect(await startedOn()).toEqual({ started_on: '2027-02-08', start_done: true });
    // A value for February then counts, where it was refused before.
    await app.as(U.layla.id, ORG, async (q) => {
      await today(q);
      expect(await attempt(q, "select app.record_benefit_value($1, 'value', '2027-02-28', 120.5, null, null, null, null, null)", [B2])).toBe('ok');
    });
    // Never a day after the project's today.
    await owner.commitAs(null, null, (q) => q("update acceptance set accepted_on = '2027-03-20', delivered_on = '2027-03-20' where id = $1", [id]));
    expect(await startedOn()).toEqual({ started_on: null, start_done: true });
  });

  it('lets a manager set measuring to start on a date instead', async () => {
    await app.as(U.layla.id, ORG, async (q) => {
      await today(q);
      await q('select app.set_benefit_measure($1, $2, $3)', [B2, await version(q, B2), { measureFrom: { date: '2027-01-15' } }]);
      expect(await q('select started_on::text from app.benefit_states($1) where benefit_id = $2', [P, B2])).toEqual([{ started_on: '2027-01-15' }]);
    });
  });
});

describe('the measure opens for its own function alone (review finding 14)', () => {
  it('is no longer opened by a session setting the app role can set itself', async () => {
    await app.as(U.layla.id, ORG, async (q) => {
      await q("select set_config('app.benefit_measure', 'on', true)");
      await q(`update register_entry set fields = fields || '{"unit": "forged", "measureSet": {"unit": {"on": "2020-01-01", "by": "${U.omar.id}"}}}' where id = $1`, [B1]);
      const f = (await q('select fields from register_entry where id = $1', [B1]))[0]!.fields as { unit: string; measureSet: { unit: { by: string } } };
      expect([f.unit, f.measureSet.unit.by]).toEqual(['%', U.layla.id]);
    });
  });

  it('keeps its grant where the app role can neither read nor write it', async () => {
    await app.as(U.layla.id, ORG, async (q) => {
      expect(await attempt(q, 'insert into benefit_measure_grant (txid) values (txid_current())')).toMatch(/permission denied/);
      expect(await attempt(q, 'select * from benefit_measure_grant')).toMatch(/permission denied/);
    });
    // Its function still sets the measure, and leaves no grant behind.
    await app.as(U.layla.id, ORG, async (q) => {
      await today(q);
      await q('select app.set_benefit_measure($1, $2, $3)', [B1, await version(q, B1), { unit: 'percent' }]);
      expect((await q('select fields from register_entry where id = $1', [B1]))[0]!.fields).toMatchObject({ unit: 'percent' });
    });
    expect(await owner.as(null, null, (q) => q('select count(*)::int as n from benefit_measure_grant'))).toEqual([{ n: 0 }]);
  });
});

describe('an import’s file (review finding 16)', () => {
  it('is refused under another organisation’s key, or a key that does not name its SHA-256', async () => {
    await app.as(U.layla.id, ORG, async (q) => {
      await today(q);
      const rows = JSON.stringify([{ benefit: B1, for: '2027-02-28', value: 45 }]);
      expect(await attempt(q, "select app.apply_benefit_import($1, $2, $3, 'v.xlsx', 1, $4, null)", [P, `${OTHER.org}/${SHA}`, SHA, rows])).toBe('badFile');
      expect(await attempt(q, "select app.apply_benefit_import($1, $2, $3, 'v.xlsx', 1, $4, null)", [P, `${ORG}/${'d'.repeat(64)}`, SHA, rows])).toBe('badFile');
      expect(await attempt(q, "select app.apply_benefit_import($1, $2, $3, 'v.xlsx', 1, $4, null)", [P, `${ORG}/${SHA}`, SHA, rows])).toBe('ok');
    });
  });
});
