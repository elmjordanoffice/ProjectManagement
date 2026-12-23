/**
 * The private milestone review (migration 0105; docs/foresight.md section 9; decisions E104 and E105):
 * the project manager's alone at the database, by direct SQL as the app role. The co-manager, the
 * organisation's owner and admin, a portfolio lead, the sponsor, the team and the guests read nothing
 * and write nothing. Its facts name no one but its reader and are frozen; it is deletable, on an
 * archived project too; it is kept when its holder leaves the project and deleted when they leave
 * the organisation.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { planId } from '../seed/plan';
import { Conn, DEMO, U, prepareTestDatabase, type Query } from './harness';

let app: Conn;
let owner: Conn;

beforeAll(async () => {
  await prepareTestDatabase();
  app = await Conn.open('app');
  owner = await Conn.open('owner');
}, 60_000);

afterAll(async () => {
  await app?.close();
  await owner?.close();
});

const P = DEMO.project;
const ORG = DEMO.org;
const actAs = (q: Query, userId: string) => q("select set_config('app.user_id', $1, true)", [userId]);
const count = async (q: Query, text: string, params?: unknown[]) => Number((await q(text, params))[0]!.n);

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

/** Facts as the review keeps them: records and dates, no person. */
const FACTS = {
  milestone: { taskId: planId('kickoff'), name: 'Project kick-off', occasion: 'done', on: '2027-01-17' },
  from: '2027-01-10',
  to: '2027-01-17',
  early: [{ id: 'F1', kind: 'low_checkin', record: { kind: 'task', id: planId('ux'), name: 'UX design and clickable prototype' }, signOn: '2027-03-04', confidence: 'at_risk', eventOn: '2027-03-21' }],
  late: [],
  decisions: [],
  lastHabit: null,
};

const insertReview = (q: Query, who: string, facts: unknown = FACTS, task = 'kickoff') =>
  q(
    `insert into private_review (id, org_id, project_id, milestone_task_id, occasion, owner_user_id, prepared_on, milestone_on, period_from, period_to, facts)
     values (app.uuidv7(), $1, $2, $3, 'done', $4, '2027-03-10', '2027-01-17', '2027-01-10', '2027-01-17', $5) returning id`,
    [ORG, P, planId(task), who, facts],
  );

/** Everyone in the organisation but the project manager, each with their role. */
const OTHERS = [U.hana, U.faris, U.maha, U.noura, U.omar, U.yousef, U.salma, U.rami];

describe('the private review is the project manager’s alone', () => {
  it('the project manager makes and reads their own; every other role reads no row, by direct SQL', async () => {
    await app.as(U.layla.id, ORG, async (q) => {
      const [{ id }] = (await insertReview(q, U.layla.id)) as [{ id: string }];
      expect(await count(q, 'select count(*) as n from private_review')).toBe(1);
      for (const who of OTHERS) {
        await actAs(q, who.id);
        expect([who.name, await count(q, 'select count(*) as n from private_review')]).toEqual([who.name, 0]);
        expect([who.name, await count(q, 'select count(*) as n from private_review where id = $1', [id])]).toEqual([who.name, 0]);
        expect([who.name, await count(q, 'select count(*) as n from private_review_made')]).toEqual([who.name, 0]);
      }
    });
  });

  it('no one else makes one, changes one or deletes one: not the co-manager, the owner, an admin or a portfolio lead', async () => {
    await app.as(U.layla.id, ORG, async (raw) => {
      const q = guarded(raw);
      const [{ id }] = (await insertReview(q, U.layla.id)) as [{ id: string }];
      for (const who of OTHERS) {
        await actAs(q, who.id);
        // For themselves: only the project manager holds reviews. For the project manager: never.
        await expect(insertReview(q, who.id, FACTS, 'm2')).rejects.toThrow(/row-level security/);
        await expect(insertReview(q, U.layla.id, FACTS, 'm2')).rejects.toThrow(/row-level security/);
        expect(await q("update private_review set own_words = 'x' where id = $1 returning id", [id])).toEqual([]);
        expect(await q('delete from private_review where id = $1 returning id', [id])).toEqual([]);
        expect((await q('select app.save_private_review($1, null, null, $2) as ok', [id, 'x']))[0]!.ok).toBe(false);
        expect((await q('select app.delete_private_review($1) as ok', [id]))[0]!.ok).toBe(false);
      }
      await actAs(q, U.layla.id);
      expect(await q('select own_words from private_review where id = $1', [id])).toEqual([{ own_words: null }]);
    });
  });

  it('its facts are frozen: only the habit, the own words, the suggestion and when it was read change', async () => {
    await app.as(U.layla.id, ORG, async (raw) => {
      const q = guarded(raw);
      const [{ id }] = (await insertReview(q, U.layla.id)) as [{ id: string }];
      await expect(q('update private_review set facts = $1 where id = $2', [{}, id])).rejects.toThrow(/permission denied/);
      await expect(q('update private_review set owner_user_id = $1 where id = $2', [U.hana.id, id])).rejects.toThrow(/permission denied/);
      await expect(q("update private_review set milestone_on = '2027-01-18' where id = $1", [id])).rejects.toThrow(/permission denied/);
      expect((await q("select app.save_private_review($1, 'record_outcomes', null, 'For me alone.') as ok", [id]))[0]!.ok).toBe(true);
      expect(await q('select habit_key, habit_own, own_words from private_review where id = $1', [id])).toEqual([
        { habit_key: 'record_outcomes', habit_own: null, own_words: 'For me alone.' },
      ]);
      // A chosen habit or one in the project manager's own words, never both; own words at most 4,000 characters.
      await expect(q("select app.save_private_review($1, 'record_outcomes', 'Mine.', null)", [id])).rejects.toThrow(/check constraint/);
      await expect(q('select app.save_private_review($1, null, null, $2)', [id, 'x'.repeat(4001)])).rejects.toThrow(/check constraint/);
    });
  });

  it('names no one but its reader: facts holding another person’s id or name are refused', async () => {
    await app.as(U.layla.id, ORG, async (raw) => {
      const q = guarded(raw);
      const withId = { ...FACTS, early: [{ ...FACTS.early[0], by: DEMO.people.dana }] };
      const withName = { ...FACTS, late: [{ id: 'F2', kind: 'overdue_no_sign', record: { kind: 'task', id: planId('ux'), name: 'Dana Yassin’s design' }, signOn: null, eventOn: '2027-03-01' }] };
      const withUser = { ...FACTS, early: [{ ...FACTS.early[0], user: U.yousef.id }] };
      for (const facts of [withId, withName, withUser]) await expect(insertReview(q, U.layla.id, facts)).rejects.toThrow(/namesSomeone/);
      // Its reader's own name is theirs to see.
      await insertReview(q, U.layla.id, { ...FACTS, note: 'Layla Haddad' });
    });
  });

  it('the server asks the same rule before composing: the full name of anyone in the organisation, on the project or not', async () => {
    await app.as(U.layla.id, ORG, async (raw) => {
      const q = guarded(raw);
      const texts = ['Sign-off by Faris Nasser', 'Write the solution design document', 'Layla Haddad’s own milestone', `Owner ${DEMO.people.dana}`];
      expect((await q('select app.review_names_someone($1, $2::text[]) as r', [P, texts]))[0]!.r).toEqual([true, false, false, true]);
      // Faris Nasser is a member of the organisation and no person on the project: the database refuses him too.
      const naming = { ...FACTS, milestone: { ...FACTS.milestone, name: 'Sign-off by Faris Nasser' } };
      await expect(insertReview(q, U.layla.id, naming)).rejects.toThrow(/namesSomeone/);
      // Only the project manager asks it, of their own project: not the co-manager, the owner, the sponsor, or the other organisation's manager.
      for (const who of [U.hana.id, U.faris.id, U.omar.id, '01a2309f-0000-7000-8000-000000000006']) {
        await actAs(q, who);
        await expect(q('select app.review_names_someone($1, $2::text[])', [P, texts])).rejects.toThrow(/notAllowed/);
      }
    });
  });

  it('the other organisation’s manager sees nothing of it, even pointing the context at the demo organisation', async () => {
    await app.as(U.layla.id, ORG, async (q) => {
      await insertReview(q, U.layla.id);
      await q("select set_config('app.org_id', $1, true), set_config('app.user_id', $2, true)", [ORG, '01a2309f-0000-7000-8000-000000000006']);
      expect(await count(q, 'select count(*) as n from private_review')).toBe(0);
    });
  });
});

describe('keeping and deleting', () => {
  it('holds its milestone by id, with no key to the task: deleting reviewed milestones one after another never fails', async () => {
    expect((await owner.as(null, null, (q) => q("select count(*)::int as n from pg_constraint where conrelid = 'private_review'::regclass and confrelid = 'plan_task'::regclass")))[0]!.n).toBe(0);
    await app.as(U.layla.id, ORG, async (q) => {
      await insertReview(q, U.layla.id, FACTS, 'kickoff');
      await insertReview(q, U.layla.id, { ...FACTS, milestone: { ...FACTS.milestone, taskId: planId('m2'), name: 'Solution design accepted' } }, 'm2');
      for (const key of ['kickoff', 'm2']) {
        const [{ version }] = (await q('select version from plan_task where id = $1', [planId(key)])) as [{ version: number }];
        await q('select app.delete_tasks($1, $2)', [P, JSON.stringify([{ id: planId(key), version }])]);
      }
      expect(await q('select milestone_task_id from private_review order by milestone_task_id')).toEqual([{ milestone_task_id: planId('kickoff') }, { milestone_task_id: planId('m2') }].sort((a, b) => a.milestone_task_id.localeCompare(b.milestone_task_id)));
      // Still one review for each milestone and occasion: the same milestone, deleted, takes no second.
      await expect(q('savepoint again').then(() => insertReview(q, U.layla.id, FACTS, 'kickoff'))).rejects.toThrow(/private_review_once_idx/);
      await q('rollback to savepoint again');
    });
  });

  it('its holder deletes it, and it is gone', async () => {
    await app.as(U.layla.id, ORG, async (q) => {
      const [{ id }] = (await insertReview(q, U.layla.id)) as [{ id: string }];
      expect((await q('select app.delete_private_review($1) as ok', [id]))[0]!.ok).toBe(true);
      expect(await count(q, 'select count(*) as n from private_review where id = $1', [id])).toBe(0);
    });
  });

  it('is kept, readable by its holder, when they stop being the project’s manager', async () => {
    const [{ id }] = (await app.commitAs(U.layla.id, ORG, (q) => insertReview(q, U.layla.id))) as [{ id: string }];
    await owner.commitAs(null, null, (q) => q("update project_member set role = 'team' where project_id = $1 and user_id = $2", [P, U.layla.id]));
    try {
      await app.as(U.layla.id, ORG, async (q) => {
        expect((await q('select app.is_project_manager($1) as pm', [P]))[0]!.pm).toBe(false);
        expect(await count(q, 'select count(*) as n from private_review where id = $1', [id])).toBe(1);
      });
    } finally {
      await owner.commitAs(null, null, async (q) => {
        await q("update project_member set role = 'manager' where project_id = $1 and user_id = $2", [P, U.layla.id]);
        await q('delete from private_review where id = $1', [id]);
      });
    }
  });

  it('on an archived project, its holder still reads and deletes it; other records stay read-only', async () => {
    await owner.commitAs(null, null, (q) => q("update project set phase = 'closing' where id = $1", [P]));
    const [{ id }] = (await app.commitAs(U.layla.id, ORG, (q) => insertReview(q, U.layla.id))) as [{ id: string }];
    await app.commitAs(U.layla.id, ORG, (q) => q("select app.archive_project($1, 'Closed early for the test.', '{\"items_open\": 2}'::jsonb)", [P]));
    try {
      await app.as(U.layla.id, ORG, async (raw) => {
        const q = guarded(raw);
        expect(await count(q, 'select count(*) as n from private_review where id = $1', [id])).toBe(1);
        expect((await q("select app.save_private_review($1, null, 'Ask earlier.', null) as ok", [id]))[0]!.ok).toBe(true);
        await expect(q("update plan_task set notes = 'x' where project_id = $1", [P])).rejects.toThrow(/projectArchived/);
        expect((await q('select app.delete_private_review($1) as ok', [id]))[0]!.ok).toBe(true);
      });
    } finally {
      await app.commitAs(U.layla.id, ORG, (q) => q("select app.restore_project($1, 'Back for the next test.', '{}'::uuid[], null)", [P]));
      await owner.commitAs(null, null, async (q) => {
        await q('delete from private_review where project_id = $1', [P]);
        await q("update project set phase = 'executing' where id = $1", [P]);
      });
    }
  });

  it('is deleted in the same transaction when its holder’s membership of the organisation ends', async () => {
    await owner.as(null, null, async (o) => {
      await o("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [U.layla.id, ORG]);
      await o(
        `insert into private_review (id, org_id, project_id, milestone_task_id, occasion, owner_user_id, prepared_on, milestone_on, period_from, period_to, facts)
         values (app.uuidv7(), $1, $2, $3, 'done', $4, '2027-03-10', '2027-01-17', '2027-01-10', '2027-01-17', $5)`,
        [ORG, P, planId('kickoff'), U.layla.id, FACTS],
      );
      await o(`insert into private_review_made (id, org_id, project_id, owner_user_id, milestone_task_id, occasion, milestone_on) values (app.uuidv7(), $1, $2, $3, $4, 'done', '2027-01-17')`, [
        ORG,
        P,
        U.layla.id,
        planId('kickoff'),
      ]);
      expect(await count(o, 'select count(*) as n from private_review where owner_user_id = $1', [U.layla.id])).toBe(1);
      await o('delete from project_member where user_id = $1 and org_id = $2', [U.layla.id, ORG]);
      // Leaving the project alone keeps them.
      expect(await count(o, 'select count(*) as n from private_review where owner_user_id = $1', [U.layla.id])).toBe(1);
      await o('delete from membership where user_id = $1 and org_id = $2', [U.layla.id, ORG]);
      expect(await count(o, 'select count(*) as n from private_review where owner_user_id = $1', [U.layla.id])).toBe(0);
      expect(await count(o, 'select count(*) as n from private_review_made where owner_user_id = $1', [U.layla.id])).toBe(0);
    });
  });
});
