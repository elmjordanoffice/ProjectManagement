/**
 * Who can answer for their own work (migration 0188, docs/delivery-and-agile.md section 4.7): a person with an account that is on the
 * project, which `app.has_account` alone says. Whoever was removed is answered for by the managers, as a person without an account is,
 * under the manager's own name; and once they are invited again they are the person they were, with the work that is theirs.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Conn, DEMO, OTHER, prepareTestDatabase, U, type Query } from './harness';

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
const PEOPLE = DEMO.people;
type Person = keyof typeof PEOPLE;
const TODAY = '2027-03-10';

const actAs = (q: Query, user: string, org: string = DEMO.org) => q("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true), set_config('app.today', $3, true)", [user, org, TODAY]);
const remove = async (q: Query, who: keyof typeof U) => {
  await actAs(q, U.maha.id);
  await q('select app.remove_member($1)', [U[who].id]);
};
/** Runs one statement in a savepoint and gives its refusal's message, or null when it was allowed. */
async function attempt(q: Query, text: string, params: unknown[] = []): Promise<string | null> {
  await q('savepoint attempt');
  try {
    await q(text, params);
    await q('release savepoint attempt');
    return null;
  } catch (error) {
    await q('rollback to savepoint attempt');
    return (error as Error).message;
  }
}
const withAccount = async (q: Query): Promise<Person[]> => {
  const has = (await q('select pe.id from person pe where pe.project_id = $1 and app.has_account(pe.id)', [P])).map((r) => r.id as string);
  return (Object.keys(PEOPLE) as Person[]).filter((p) => has.includes(PEOPLE[p]));
};
/** A piece of work this person has on their own, open. */
const workOf = async (q: Query, who: Person): Promise<string> =>
  (
    await q(
      `select t.id from plan_task t join task_assignment a on a.task_id = t.id
       where a.person_id = $1 and t.percent_complete < 100 and not exists (select 1 from plan_task c where c.parent_id = t.id)
         and (select count(*) from task_assignment b where b.task_id = t.id) = 1 order by t.id limit 1`,
      [PEOPLE[who]],
    )
  )[0]!.id as string;
const CHECK_IN = "select app.check_in($1, $2, 'likely', null, null, null, $3)";

describe('whether somebody can answer for themselves', () => {
  it('is an account that is on the project: nobody’s who has none, and nobody’s of another organisation', () =>
    owner.as(null, null, async (q) => {
      for (const reader of [U.layla.id, U.yousef.id, U.salma.id, U.omar.id]) {
        await actAs(q, reader);
        expect(await withAccount(q)).toEqual(['layla', 'hana', 'yousef', 'omar', 'salma', 'rami']);
      }
      await actAs(q, OTHER.pm.id, OTHER.org);
      expect(await withAccount(q)).toEqual([]);
      // Whoever is gone themselves is told nothing of who is on it.
      await remove(q, 'hana');
      await actAs(q, U.hana.id);
      expect(await withAccount(q)).toEqual([]);
    }));

  it('ends as they are removed, from the organisation or from this project alone, and their name stays on their work', () =>
    owner.as(null, null, async (q) => {
      const task = await workOf(q, 'yousef');
      await remove(q, 'yousef');
      await q('delete from project_member where project_id = $1 and user_id = $2', [P, U.hana.id]);
      await actAs(q, U.layla.id);
      expect(await withAccount(q)).toEqual(['layla', 'omar', 'salma', 'rami']);
      const [owns] = await q('select pe.name from task_assignment a join person pe on pe.id = a.person_id where a.task_id = $1', [task]);
      expect(owns!.name).toBe('Yousef Karim');
    }));
});

describe('the work of somebody who was removed', () => {
  it('is checked in on by the manager, under the owner’s name and as the manager’s record; while the owner is there, only by them', () =>
    owner.as(null, null, async (q) => {
      const task = await workOf(q, 'yousef');
      await actAs(q, U.layla.id);
      expect(await attempt(q, CHECK_IN, [task, PEOPLE.yousef, TODAY])).toBe('only the owner checks in');
      await remove(q, 'yousef');
      // Nobody but a manager, and not the one who is gone.
      for (const other of [U.omar.id, U.salma.id]) {
        await actAs(q, other);
        expect(await attempt(q, CHECK_IN, [task, PEOPLE.yousef, TODAY])).not.toBeNull();
      }
      await actAs(q, U.yousef.id);
      expect(await attempt(q, CHECK_IN, [task, PEOPLE.yousef, TODAY])).toBe('task not found');
      await actAs(q, U.layla.id);
      expect(await attempt(q, CHECK_IN, [task, PEOPLE.yousef, TODAY])).toBeNull();
      const [said] = await q('select person_id, created_by from commitment_checkin where task_id = $1 order by created_at desc, id desc limit 1', [task]);
      expect(said).toEqual({ person_id: PEOPLE.yousef, created_by: U.layla.id });
    }));

  it('isn’t asked about in the app: "Not heard yet" knows they can’t be, and a note to them is refused', () =>
    owner.as(null, null, async (q) => {
      const task = await workOf(q, 'yousef');
      const ASK = 'select app.ask_for_word($1, $2, $3::uuid[], null, null, null, null)';
      const reached = async () => {
        await actAs(q, U.layla.id);
        const rows = await q("select facts from app.not_heard($1) where kind = 'commitment'", [P]);
        const owners = rows.flatMap((r) => (r.facts as { owners: { personId: string; hasAccount: boolean }[] }).owners);
        return [...new Set(owners.filter((o) => o.personId === PEOPLE.yousef).map((o) => o.hasAccount))];
      };
      expect(await reached()).toEqual([true]);
      await q('savepoint asked');
      expect(await attempt(q, ASK, [P, `commitment:${task}`, [PEOPLE.yousef]])).toBeNull();
      await q('rollback to savepoint asked');
      await remove(q, 'yousef');
      expect(await reached()).toEqual([false]);
      expect(await attempt(q, ASK, [P, `commitment:${task}`, [PEOPLE.yousef]])).toBe('notOurSide');
    }));
});

describe('somebody who is invited again', () => {
  const invite = async (q: Query, who: 'yousef' | 'salma', id: string) => {
    const guest = who === 'salma';
    await q(
      `insert into invitation (id, org_id, email, org_role, project_id, project_role, party_id, invited_by, expires_at)
       values ($1, $2, $3, $4, $5, $6, $7, $8, now() + interval '14 days')`,
      [id, DEMO.org, U[who].email, guest ? 'guest' : 'member', P, guest ? 'client_rep' : 'team', guest ? DEMO.partyClient : DEMO.partyUs, U.layla.id],
    );
    await actAs(q, U[who].id);
    await q('select app.accept_invitation($1)', [id]);
  };

  it('is the person they were, with their work, even where no address was written beside their name', () =>
    owner.as(null, null, async (q) => {
      const people = async () => (await q('select id from person where project_id = $1 order by id', [P])).map((r) => r.id);
      const before = await people();
      const task = await workOf(q, 'yousef');
      await q('update person set email = null where id = $1', [PEOPLE.yousef]);
      await remove(q, 'yousef');
      await invite(q, 'yousef', '01a230a0-0000-7000-8000-00000188aa01');
      expect(await people()).toEqual(before);
      expect((await q('select person_id, role::text as role from project_member where project_id = $1 and user_id = $2', [P, U.yousef.id]))[0]).toEqual({ person_id: PEOPLE.yousef, role: 'team' });
      expect((await withAccount(q)).includes('yousef')).toBe(true);
      expect(await attempt(q, CHECK_IN, [task, PEOPLE.yousef, TODAY])).toBeNull();
    }));

  it('comes back to a restored project they weren’t brought back with, which until then says they aren’t on it', () =>
    owner.as(null, null, async (q) => {
      await q("update project set phase = 'closing' where id = $1", [P]);
      await actAs(q, U.layla.id);
      await q("select app.archive_project($1, 'Closed early for the test.', '{}'::jsonb)", [P]);
      // An archived project reads as it stood.
      expect((await withAccount(q)).includes('salma')).toBe(true);
      await q("select app.restore_project($1, 'Warranty fix.', '{}'::uuid[], null)", [P]);
      expect(await withAccount(q)).toEqual(['layla', 'hana', 'yousef', 'omar']);
      await invite(q, 'salma', '01a230a0-0000-7000-8000-00000188aa02');
      expect((await q('select app.project_role($1)::text as r', [P]))[0]!.r).toBe('client_rep');
      expect((await withAccount(q)).includes('salma')).toBe(true);
    }));
});
