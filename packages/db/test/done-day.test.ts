/**
 * The day a milestone was done (E164; migration 0127; docs/architecture.md section 3.19), and so how late it was:
 * - the day it was delivered, where a delivery is recorded and stands; the client's acceptance is a later day of
 *   its own, never counted as our lateness;
 * - else its actual finish, and none while it is not done, whatever was delivered;
 * - a delivery the client sent back gives no day until it is delivered again;
 * - a release that delivers a milestone owed to nobody is a delivery of it too.
 *
 * What did not change with it: when a benefit is measured from, but for a release's day where nothing else gives one
 * (migration 0202). On the demo's Qamar patient portal, whose go-live
 * is not done as seeded.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { planId } from '../seed/plan';
import { Conn, DEMO, U, prepareTestDatabase, type Query } from './harness';

let owner: Conn;
const P = DEMO.project;
const TODAY = '2027-03-10';
const MILESTONE = planId('m2');
const ACCEPTANCE = '01a2309e-9c00-7000-8000-00000000d001';

beforeAll(async () => {
  await prepareTestDatabase();
  owner = await Conn.open('owner');
}, 60_000);
afterAll(async () => owner?.close());

const doneDay = async (q: Query, task = MILESTONE) => (await q('select app.milestone_done_day($1)::text as on', [task]))[0]!.on as string | null;
/** Marks the milestone done in the plan, with the actual finish the progress history would have kept, or none. */
const markDone = async (q: Query, actual: string | null, task = MILESTONE) => {
  await q("update plan_task set percent_complete = 100, status = 'done' where id = $1", [task]);
  await q('update plan_task set actual_start_on = null, actual_finish_on = $2 where id = $1', [task, actual]);
};
const deliver = (q: Query, on: string) =>
  q("insert into acceptance (id, org_id, project_id, task_id, party_id, delivered_on, recorded_by) values ($1, $2, $3, $4, $5, $6, $7)", [ACCEPTANCE, DEMO.org, P, MILESTONE, DEMO.partyClient, on, U.layla.id]);
const answer = (q: Query, set: string) => q(`update acceptance set ${set} where id = $1`, [ACCEPTANCE]);

/** One transaction, rolled back, as the tables' owner on the demo's day. */
const played = (fn: (q: Query) => Promise<void>) =>
  owner.as(null, null, async (q) => {
    await q("select set_config('app.today', $1, true)", [TODAY]);
    await fn(q);
  });

describe('the day a milestone was done', () => {
  it('is the day it was delivered, not the later day its party accepted it or the plan marked it done', () =>
    played(async (q) => {
      await deliver(q, '2027-02-20');
      // Delivered and waiting for an answer, it is not done: it has no day.
      expect(await doneDay(q)).toBeNull();
      await answer(q, "status = 'accepted', accepted_on = '2027-03-01', evidence = 'letter'");
      expect(await doneDay(q)).toBe('2027-02-20');
      await markDone(q, '2027-03-02');
      expect(await doneDay(q)).toBe('2027-02-20');
    }));

  it('is the day it was delivered when it counted as accepted, and when the plan says it is done before the client answers', () =>
    played(async (q) => {
      await deliver(q, '2027-02-20');
      await answer(q, "status = 'deemed', review_due = '2027-03-05', accepted_on = '2027-03-06', deemed_on = '2027-03-06', deemed_fact_id = app.uuidv7(), deemed_fact_key = 'k', deemed_fact_hash = repeat('a', 64), deemed_fact_label = 'Clause 4.3'");
      expect(await doneDay(q)).toBe('2027-02-20');
      await answer(q, "status = 'delivered', accepted_on = null, deemed_on = null, deemed_fact_id = null, deemed_fact_key = null, deemed_fact_hash = null, deemed_fact_label = null");
      expect(await doneDay(q)).toBeNull();
      await markDone(q, '2027-02-25');
      expect(await doneDay(q)).toBe('2027-02-20');
    }));

  it('is never the day of a delivery the client sent back, until it is delivered again', () =>
    played(async (q) => {
      await deliver(q, '2027-02-20');
      await answer(q, "status = 'defects', defects_on = '2027-02-24', defects_note = 'The export is empty.'");
      expect(await doneDay(q)).toBeNull();
      await markDone(q, '2027-02-26');
      expect(await doneDay(q)).toBe('2027-02-26');
      await answer(q, "status = 'delivered', round = 2, delivered_on = '2027-03-04', defects_on = null, defects_note = null");
      expect(await doneDay(q)).toBe('2027-03-04');
      await answer(q, "status = 'accepted', accepted_on = '2027-03-09', evidence = 'letter'");
      expect(await doneDay(q)).toBe('2027-03-04');
    }));

  it('is its actual finish while no delivery is recorded, and none when neither is', () =>
    played(async (q) => {
      expect(await doneDay(q)).toBeNull();
      await markDone(q, '2027-02-26');
      expect(await doneDay(q)).toBe('2027-02-26');
      await markDone(q, null);
      expect(await doneDay(q)).toBeNull();
    }));

  it('is the day of the release that delivers it, for a milestone owed to nobody, and none until the plan marks it done', () =>
    played(async (q) => {
      const task = (await q('select app.uuidv7() as id'))[0]!.id as string;
      // A release belongs to a project whose work runs in sprints.
      await q("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [U.layla.id, DEMO.org]);
      await q("insert into agile_setup (project_id, org_id, cadence) values ($1, $2, 'sprints')", [P, DEMO.org]);
      await q("insert into plan_task (id, org_id, project_id, position, name, duration, created_by) values ($1, $2, $3, 900000, 'Internal release', 0, $4)", [task, DEMO.org, P, U.layla.id]);
      await q(
        "insert into release (id, org_id, project_id, number, name, milestone_id, delivered_on, delivered_at, delivered_by, created_by) values (app.uuidv7(), $1, $2, 90, 'Release 90', $3, '2027-02-18', now(), $4, $4)",
        [DEMO.org, P, task, U.layla.id],
      );
      expect(await doneDay(q, task)).toBeNull();
      await markDone(q, '2027-02-22', task);
      expect(await doneDay(q, task)).toBe('2027-02-18');
    }));
});

describe('when a benefit is measured from', () => {
  it('stays the day the plan recorded its milestone as done, else the day it was accepted, else delivered', () =>
    played(async (q) => {
      const from = async () => (await q("select app.benefit_start_day($1, jsonb_build_object('measureFrom', jsonb_build_object('milestone', $2::text)))::text as on", [P, MILESTONE]))[0]!.on;
      await deliver(q, '2027-02-20');
      expect(await from()).toBeNull();
      await answer(q, "status = 'accepted', accepted_on = '2027-03-01', evidence = 'letter'");
      expect(await from()).toBe('2027-03-01');
      await markDone(q, '2027-03-02');
      expect(await from()).toBe('2027-03-02');
      await answer(q, "status = 'delivered', accepted_on = null, evidence = null");
      await markDone(q, null);
      expect(await from()).toBe('2027-02-20');
    }));

  it('is the day of the release that delivered it, where the plan marks it done with no day of its own', () =>
    played(async (q) => {
      const from = async () => (await q("select app.benefit_start_day($1, jsonb_build_object('measureFrom', jsonb_build_object('milestone', $2::text)))::text as on", [P, MILESTONE]))[0]!.on;
      await markDone(q, null);
      expect(await from()).toBeNull();
      await q("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [U.layla.id, DEMO.org]);
      await q("insert into agile_setup (project_id, org_id, cadence) values ($1, $2, 'sprints')", [P, DEMO.org]);
      await q(
        "insert into release (id, org_id, project_id, number, name, milestone_id, delivered_on, delivered_at, delivered_by, created_by) values (app.uuidv7(), $1, $2, 91, 'Release 91', $3, '2027-02-18', now(), $4, $4)",
        [DEMO.org, P, MILESTONE, U.layla.id],
      );
      expect([await from(), await doneDay(q)]).toEqual(['2027-02-18', '2027-02-18']);
    }));
});
