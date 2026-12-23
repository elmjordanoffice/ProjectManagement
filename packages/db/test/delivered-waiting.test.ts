/**
 * A milestone delivered and waiting for its party (E168; migration 0127; docs/architecture.md section 3.19): the
 * database's half of `isDelivered` and `isLate` in packages/domain/src/trouble.ts.
 * - It has a day, the day of the delivery that stands, from the delivery until it is accepted or marked done; one
 *   its party sent back has none until it is delivered again.
 * - While it has, it is not late, for the pieces that wait for it on a representative's page included, and its
 *   owner's "at risk" is no evidence for the status.
 * - Whoever reads the plan reads the day, and nothing else of the acceptance. A client's representative reads it,
 *   with the day the review ends, of a delivery they were asked about; until then, that it is not late, and no more.
 *
 * The demo has no such milestone: each test makes one, in a transaction that is rolled back.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { deliveryStands, isAccepted, isDelivered, isLate, isMet, type AcceptanceStatus } from '@almodeer/domain';
import { planId } from '../seed/plan';
import { Conn, DEMO, OTHER, U, prepareTestDatabase, type Query } from './harness';

let owner: Conn;
let app: Conn;
const P = DEMO.project;
const TODAY = '2027-03-10';
/** Owed to the client, and due on 7 March 2027 by the contract. */
const MILESTONE = planId('m2');
const DUE = '2027-03-07';
const ACCEPTANCE = '01a2309e-9c00-7000-8000-00000000d168';

beforeAll(async () => {
  await prepareTestDatabase();
  owner = await Conn.open('owner');
  app = await Conn.open('app');
}, 60_000);
afterAll(async () => {
  await owner?.close();
  await app?.close();
});

/** The manager records the delivery, as the route does. */
const deliver = (q: Query, on: string, over: { review?: string | null } = {}) =>
  q('insert into acceptance (id, org_id, project_id, task_id, party_id, delivered_on, review_due, recorded_by) values ($1, $2, $3, $4, $5, $6, $7, app.user_id())', [ACCEPTANCE, DEMO.org, P, MILESTONE, DEMO.partyClient, on, over.review ?? null]);
const answer = (q: Query, set: string) => q(`update acceptance set ${set}, version = version + 1 where id = $1`, [ACCEPTANCE]);
const DEFECTS = "status = 'defects', defects_on = '2027-03-09', defects_note = 'The export is empty.'";
const AGAIN = "status = 'delivered', round = 2, delivered_on = '2027-03-10', defects_on = null, defects_note = null";
const ACCEPTED = "status = 'accepted', accepted_on = '2027-03-10', evidence = 'letter'";

const actAs = (q: Query, userId: string) => q("select set_config('app.user_id', $1, true)", [userId]);

/** One transaction as a person of the demo, on its day, rolled back. */
const played = (user: string, fn: (q: Query) => Promise<void>, today = TODAY) =>
  app.as(user, DEMO.org, async (q) => {
    await q("select set_config('app.today', $1, true)", [today]);
    await fn(q);
  });
/** The same as the tables' owner, who may write what no person writes by hand. */
const asOwner = (fn: (q: Query) => Promise<void>) =>
  owner.as(null, null, async (q) => {
    await q("select set_config('app.today', $1, true), set_config('app.user_id', $2, true), set_config('app.org_id', $3, true)", [TODAY, U.layla.id, DEMO.org]);
    await fn(q);
  });

const since = async (q: Query, task = MILESTONE) => (await q('select app.milestone_waiting_since($1)::text as on', [task]))[0]!.on as string | null;
const days = (q: Query) => q('select task_id, delivered_on::text, delivered_to from app.delivered_milestones($1)', [P]);
const theirs = (q: Query) => q('select task_id, delivered_on::text, review_due::text from app.my_party_delivered($1)', [P]);

describe('the day a milestone waiting for its party was delivered', () => {
  it('is there from the delivery until it is accepted or marked done, and not while it is sent back', () =>
    asOwner(async (q) => {
      expect(await since(q)).toBeNull();
      await deliver(q, '2027-03-05');
      expect(await since(q)).toBe('2027-03-05');
      await answer(q, DEFECTS);
      expect(await since(q)).toBeNull();
      await answer(q, AGAIN);
      expect(await since(q)).toBe('2027-03-10');
      await answer(q, ACCEPTED);
      expect(await since(q)).toBeNull();
      await answer(q, "status = 'delivered', accepted_on = null, evidence = null");
      await q("update plan_task set percent_complete = 100, status = 'done' where id = $1", [MILESTONE]);
      expect(await since(q)).toBeNull();
    }));

  it('is the day of the release that delivers it, for one owed to nobody', () =>
    asOwner(async (q) => {
      const task = (await q('select app.uuidv7() as id'))[0]!.id as string;
      await q("insert into agile_setup (project_id, org_id, cadence) values ($1, $2, 'sprints')", [P, DEMO.org]);
      await q("insert into plan_task (id, org_id, project_id, position, name, duration, created_by) values ($1, $2, $3, 900000, 'Internal release', 0, $4)", [task, DEMO.org, P, U.layla.id]);
      await q("insert into release (id, org_id, project_id, number, name, milestone_id, created_by) values (app.uuidv7(), $1, $2, 90, 'Release 90', $3, $4)", [DEMO.org, P, task, U.layla.id]);
      expect(await since(q, task)).toBeNull();
      await q("update release set delivered_on = '2027-02-18', delivered_at = now(), delivered_by = $2 where milestone_id = $1", [task, U.layla.id]);
      expect(await since(q, task)).toBe('2027-02-18');
      expect(await days(q)).toEqual([{ task_id: task, delivered_on: '2027-02-18', delivered_to: null }]);
      await q("update plan_task set percent_complete = 100, status = 'done' where id = $1", [task]);
      expect(await since(q, task)).toBeNull();
    }));

  it('agrees with the rule in packages/domain on whether it is delivered, and whether it is late, in each case', () =>
    asOwner(async (q) => {
      // The client's review, moved after the milestone, waits for it: whether what stands behind it is late is what the vendor would read.
      const compare = async (what: string) => {
        const [t] = await q('select status::text as status from plan_task where id = $1', [MILESTONE]);
        const [a] = await q('select status::text as status, delivered_on::text as on from acceptance where task_id = $1', [MILESTONE]);
        const status = t!.status as 'not_started' | 'in_progress' | 'done';
        const answered = a ? (a.status as AcceptanceStatus) : null;
        const met = isMet({ status, owedToParty: true }, answered !== null && isAccepted(answered));
        const deliveredOn = !met && answered !== null && deliveryStands(answered) ? (a!.on as string) : null;
        expect([what, await since(q)]).toEqual([what, deliveredOn]);
        const piece = { status: met ? ('done' as const) : status, due: DUE, deliveredOn };
        const [late] = await q("select w.status <> 'done' and w.delivered_on is null and w.due < app.project_day($1) as late, w.delivered_on is not null as delivered from app.work_pieces($1) w where w.id = $2", [P, MILESTONE]);
        expect([what, late]).toEqual([what, { late: isLate(piece, TODAY), delivered: isDelivered(piece) }]);
      };
      await compare('not delivered');
      await deliver(q, '2027-03-05');
      await compare('delivered on time');
      await answer(q, DEFECTS);
      await compare('sent back');
      await answer(q, AGAIN);
      await compare('delivered again, late');
      await answer(q, ACCEPTED);
      await compare('accepted later');
    }));
});

describe('who reads the day', () => {
  it('whoever reads the plan, and nothing else of the acceptance', () =>
    played(U.layla.id, async (q) => {
      expect(await days(q)).toEqual([]);
      await deliver(q, '2027-03-05', { review: '2027-03-19' });
      for (const reader of [U.layla.id, U.hana.id, U.yousef.id, U.omar.id]) {
        await actAs(q, reader);
        expect(await days(q)).toEqual([{ task_id: MILESTONE, delivered_on: '2027-03-05', delivered_to: 'client' }]);
        expect(await theirs(q)).toEqual([]);
      }
      expect(await q('select id from acceptance where task_id = $1', [MILESTONE])).toEqual([]);
      for (const other of [U.salma.id, U.rami.id, U.noura.id]) {
        await actAs(q, other);
        expect(await days(q)).toEqual([]);
      }
    }));

  it('a client’s representative once they were asked to answer, with the day their review ends; until then only that it waits', () =>
    played(U.layla.id, async (q) => {
      await deliver(q, '2027-03-05', { review: '2027-03-19' });
      await actAs(q, U.salma.id);
      expect(await theirs(q)).toEqual([{ task_id: MILESTONE, delivered_on: null, review_due: null }]);
      await actAs(q, U.layla.id);
      await q('select app.share_acceptance($1, 1)', [ACCEPTANCE]);
      await actAs(q, U.salma.id);
      expect(await theirs(q)).toEqual([{ task_id: MILESTONE, delivered_on: '2027-03-05', review_due: '2027-03-19' }]);
      // The vendor's page does not hold the milestone.
      await actAs(q, U.rami.id);
      expect(await theirs(q)).toEqual([]);
    }));

  it('nobody of another organisation', async () => {
    await app.as(OTHER.pm.id, OTHER.org, async (q) => expect([await days(q), await theirs(q)]).toEqual([[], []]));
  });

  it('is said of the key date’s milestone to whoever may read whether it is done, to a representative once they were asked', () =>
    played(U.layla.id, async (q) => {
      const key = (r: Query) => r('select done, done_on::text, delivered_on::text, delivered_to from app.key_date_done($1)', [P]);
      const id = '01a2309e-9c00-7000-8000-00000000d169';
      await q("insert into acceptance (id, org_id, project_id, task_id, party_id, delivered_on, recorded_by) values ($1, $2, $3, $4, $5, '2027-03-09', app.user_id())", [id, DEMO.org, P, planId('m6'), DEMO.partyClient]);
      const waits = [{ done: false, done_on: null, delivered_on: '2027-03-09', delivered_to: 'client' }];
      for (const reader of [U.layla.id, U.yousef.id, U.omar.id, U.noura.id]) {
        await actAs(q, reader);
        expect(await key(q)).toEqual(waits);
      }
      // Not told of it yet, she reads nothing of that milestone, so no page of hers counts days past its date (E168).
      await actAs(q, U.salma.id);
      expect(await key(q)).toEqual([]);
      await actAs(q, U.layla.id);
      await q('select app.share_acceptance($1, 1)', [id]);
      await actAs(q, U.salma.id);
      expect(await key(q)).toEqual(waits);
      await actAs(q, U.layla.id);
      await q("update acceptance set status = 'accepted', accepted_on = '2027-03-10', evidence = 'letter', version = version + 1 where id = $1", [id]);
      expect(await key(q)).toEqual([{ done: true, done_on: '2027-03-09', delivered_on: null, delivered_to: null }]);
    }));
});

describe('what follows from it', () => {
  it('is no late work behind a piece of a representative’s page, and still keeps from starting what comes after it', () =>
    asOwner(async (q) => {
      // Alone on the vendor's way: the hosting waits for the integration, which waits for the milestone, whose own work is done.
      await q('delete from task_link where successor_id = $1', [MILESTONE]);
      await q("delete from task_link where successor_id = $1", [planId('his')]);
      await q("insert into task_link (id, org_id, project_id, predecessor_id, successor_id, type) values (app.uuidv7(), $1, $2, $3, $4, 'FS')", [DEMO.org, P, MILESTONE, planId('his')]);
      const behind = async () => {
        await actAs(q, U.rami.id);
        const [row] = await q('select holds, late_behind from app.my_party_links($1) where successor_id = $2', [P, planId('hosting')]);
        await actAs(q, U.layla.id);
        return row;
      };
      expect(await behind()).toEqual({ holds: true, late_behind: true });
      await deliver(q, '2027-03-08');
      expect(await behind()).toEqual({ holds: true, late_behind: false });
      await answer(q, DEFECTS);
      expect(await behind()).toEqual({ holds: true, late_behind: true });
    }));

  it('leaves its owner’s earlier “at risk” out of the status’s evidence until the client sends it back', () =>
    asOwner(async (q) => {
      const counts = async () => (await q("select evidence->'confidence' as c from app.status_evidence_base($1, $2)", [P, TODAY]))[0]!.c as { on: string; count: number }[];
      const before = (await counts()).at(-1)?.count ?? 0;
      const [a] = await q('select person_id from task_assignment where task_id = $1 limit 1', [MILESTONE]);
      await q(
        "insert into commitment_checkin (id, org_id, project_id, task_id, person_id, confidence, checked_on, created_by) values (app.uuidv7(), $1, $2, $3, $4, 'will_miss', '2027-03-08', $5)",
        [DEMO.org, P, MILESTONE, a!.person_id, U.layla.id],
      );
      expect((await counts()).at(-1)?.count).toBe(before + 1);
      await deliver(q, '2027-03-08');
      expect((await counts()).at(-1)?.count ?? 0).toBe(before);
      await answer(q, DEFECTS);
      expect((await counts()).at(-1)?.count).toBe(before + 1);
    }));

  it('asks its owner for no word of it while it waits, and asks again once it is sent back', () =>
    asOwner(async (q) => {
      await q('insert into task_assignment (id, org_id, project_id, task_id, person_id) values (app.uuidv7(), $1, $2, $3, $4) on conflict do nothing', [DEMO.org, P, MILESTONE, DEMO.people.yousef]);
      await q('select app.ask_for_word($1, $2, $3::uuid[], null, null, null, null)', [P, `commitment:${MILESTONE}`, [DEMO.people.yousef]]);
      const asked = async () => {
        await actAs(q, U.yousef.id);
        const rows = await q('select task_id from app.my_word_requests($1)', [P]);
        await actAs(q, U.layla.id);
        return rows.map((r) => r.task_id);
      };
      expect(await asked()).toEqual([MILESTONE]);
      await deliver(q, '2027-03-08');
      expect(await asked()).toEqual([]);
      await answer(q, DEFECTS);
      expect(await asked()).toEqual([MILESTONE]);
    }));
});
