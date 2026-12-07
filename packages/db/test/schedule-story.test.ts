/**
 * One honest schedule story (migration 0015): where a deadline comes from and the second date a
 * contract may give for it, who records them, the count of open date conflicts readiness uses, and
 * an owner's own date for overdue work, given only by the owner, today or later, and never changed.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { planId } from '../seed/plan';
import { Conn, DEMO, OTHER, U, prepareTestDatabase, type Query } from './harness';

let app: Conn;

beforeAll(async () => {
  await prepareTestDatabase();
  app = await Conn.open('app');
}, 60_000);

afterAll(async () => {
  await app?.close();
});

const TODAY = '2027-03-10';
const P = DEMO.people;
const actAs = (q: Query, userId: string) => q("select set_config('app.user_id', $1, true)", [userId]);

/** Runs each statement in a savepoint, so one refusal does not abort the rest of the test's transaction. */
const guarded =
  (q: Query): Query =>
  async (text, params) => {
    await q('savepoint attempt');
    try {
      const rows = await q(text, params);
      await q('release savepoint attempt');
      return rows;
    } catch (e) {
      await q('rollback to savepoint attempt');
      throw e;
    }
  };

const expectLanding = (q: Query, task: string, person: string, expected: string, today = TODAY) =>
  q('select * from app.expect_landing($1, $2, $3::date, null, $4, null, $5::date)', [planId(task), person, expected, 'Two reviewers are back on the 15th.', today]);

describe('where a deadline comes from, and a second date', () => {
  it('the seed records the clause each contract deadline comes from, and the release’s two dates', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const rows = await q('select id, deadline::text, deadline_source, alt_deadline::text, alt_deadline_source from plan_task where id = any($1) order by deadline', [
        [planId('m6'), planId('m4')],
      ]);
      expect(rows).toEqual([
        { id: planId('m4'), deadline: '2027-06-15', deadline_source: 'Clause 4.3', alt_deadline: '2027-06-22', alt_deadline_source: 'Annex B, M4' },
        { id: planId('m6'), deadline: '2027-08-31', deadline_source: 'Clause 4.4', alt_deadline: null, alt_deadline_source: null },
      ]);
    });
  });

  it('the manager records them; a second date needs a deadline and differs from it; the history counts it as a deadline change', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      expect(await q("update plan_task set alt_deadline = '2027-05-07', alt_deadline_source = 'Annex C' where id = $1 returning id", [planId('m3')])).toHaveLength(1);
      const history = await q("select details from app.task_history($1) where action = 'plan_task.update' order by at desc limit 1", [planId('m3')]);
      expect(history[0]!.details).toMatchObject({ changed: ['deadline'] });
      await expect(q("update plan_task set alt_deadline = deadline where id = $1", [planId('m3')])).rejects.toThrow(/plan_task_alt_deadline_check/);
      await expect(q("update plan_task set alt_deadline = null, alt_deadline_source = 'Annex C' where id = $1", [planId('m3')])).rejects.toThrow(/plan_task_alt_source_check/);
      await expect(q("update plan_task set alt_deadline = '2027-05-07' where id = $1", [planId('sdd')])).rejects.toThrow(/plan_task_alt_deadline_check/);
      await expect(q('update plan_task set deadline_source = $2 where id = $1', [planId('m3'), 'x'.repeat(81)])).rejects.toThrow(/check constraint/);
      await expect(q("update plan_task set deadline_source = '   ' where id = $1", [planId('m3')])).rejects.toThrow(/check constraint/);
    });
  });

  it('the team and the sponsor cannot record them, and nobody records them in another organisation', async () => {
    for (const user of [U.yousef, U.omar]) {
      await app.as(user.id, DEMO.org, async (q) => {
        expect(await q("update plan_task set deadline_source = 'Clause 1', alt_deadline = null where id = $1 returning id", [planId('m4')])).toHaveLength(0);
      });
    }
    await app.as(OTHER.pm.id, OTHER.org, async (q) => {
      expect(await q("update plan_task set deadline_source = 'Clause 1' where id = $1 returning id", [planId('m4')])).toHaveLength(0);
    });
  });
});

describe('open date conflicts, for readiness', () => {
  it('our side of the project, who see readiness, get the count; the client, the vendor and another organisation get nothing', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      for (const user of [U.layla, U.hana, U.yousef, U.omar]) {
        await actAs(q, user.id);
        expect([user.name, (await q('select app.open_date_conflicts($1) as n', [DEMO.project]))[0]!.n]).toEqual([user.name, 1]);
      }
      for (const user of [U.salma, U.rami]) {
        await actAs(q, user.id);
        expect([user.name, (await q('select app.open_date_conflicts($1) as n', [DEMO.project]))[0]!.n]).toEqual([user.name, null]);
      }
      // Settling it with the client keeps one date: the conflict is gone.
      await actAs(q, U.layla.id);
      await q('update plan_task set alt_deadline = null, alt_deadline_source = null where id = $1', [planId('m4')]);
      expect((await q('select app.open_date_conflicts($1) as n', [DEMO.project]))[0]!.n).toBe(0);
    });
    await app.as(OTHER.pm.id, OTHER.org, async (q) => {
      expect((await q('select app.open_date_conflicts($1) as n', [DEMO.project]))[0]!.n).toBeNull();
    });
  });
});

describe('when overdue work will land', () => {
  it('the owner gives the date, with a check-in that says the work will land late', async () => {
    await app.as(U.salma.id, DEMO.org, async (q) => {
      const [row] = await expectLanding(q, 'review', P.salma, '2027-03-24');
      expect(row!.checkin_id).toBeTruthy();
      const latest = (await q('select confidence, checked_on::text, expected_on::text, note, created_by from commitment_checkin where id = $1', [row!.checkin_id]))[0];
      expect(latest).toEqual({ confidence: 'will_miss', checked_on: TODAY, expected_on: '2027-03-24', note: 'Two reviewers are back on the 15th.', created_by: U.salma.id });
    });
  });

  it('it confirms Deputy’s progress draft as a check-in does, once', async () => {
    await app.as(U.yousef.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const draft = (await q(
        "insert into progress_draft (id, org_id, project_id, task_id, person_id, evidence_key, requested_by) values (app.uuidv7(), $1, $2, $3, $4, 'a:b', $5) returning id",
        [DEMO.org, DEMO.project, planId('sdd'), P.yousef, U.yousef.id],
      ))[0]!.id as string;
      await q("update progress_draft set status = 'succeeded', percent = 75, note = 'Sections 1 to 4 are drafted.' where id = $1", [draft]);
      const land = (d: string) =>
        q('select * from app.expect_landing($1, $2, $3::date, 75::smallint, $4, $5, $6::date)', [planId('sdd'), P.yousef, '2027-03-21', 'Sections 1 to 4 are drafted.', d, TODAY]);
      const [row] = await land(draft);
      expect((await q('select expected_on::text, note_source, draft_id from commitment_checkin where id = $1', [row!.checkin_id]))[0]).toEqual({
        expected_on: '2027-03-21',
        note_source: 'draft',
        draft_id: draft,
      });
      expect((await q('select outcome from progress_draft where id = $1', [draft]))[0]).toEqual({ outcome: 'confirmed' });
      expect((await q('select percent_complete from plan_task where id = $1', [planId('sdd')]))[0]).toEqual({ percent_complete: 75 });
      await expect(land(draft)).rejects.toThrow(/draft not available/);
    });
  });

  it('only the owner gives it, for themselves, on what they own; the date is today or later; it is never changed afterwards', async () => {
    await app.as(U.yousef.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await expect(expectLanding(q, 'review', P.salma, '2027-03-24')).rejects.toThrow(/only the owner/);
      await expect(expectLanding(q, 'review', P.yousef, '2027-03-24')).rejects.toThrow(/not an owner/);
      await expect(expectLanding(q, 'sdd', P.yousef, '2027-03-09')).rejects.toThrow(/today or later/);
      await actAs(q, U.omar.id);
      await expect(expectLanding(q, 'sdd', P.yousef, '2027-03-24')).rejects.toThrow(/only the owner/);
      await actAs(q, U.yousef.id);
      const [row] = await expectLanding(q, 'sdd', P.yousef, TODAY);
      await expect(q("update commitment_checkin set expected_on = '2027-04-01' where id = $1", [row!.checkin_id])).rejects.toThrow(/permission denied/);
    });
  });
});
