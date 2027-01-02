/**
 * Go-live is known by the milestone it is (migration 0221; docs/ui/pages/sheets-states.md section 12): its date in the contract is the
 * project's own, so the two change as one, and another milestone that is given the same date doesn't take its place.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Conn, DEMO, U, prepareTestDatabase, type Query } from './harness';

let app: Conn;
const ORG = DEMO.org;
const P = DEMO.project;
const CONTRACT = '2027-08-31';

const goLiveOf = async (q: Query) => (await q('select app.benefit_start_milestone($1) as id', [P]))[0]!.id as string | null;
const projectOf = async (q: Query) => (await q('select finishes_on::text as on, version from project where id = $1', [P]))[0] as { on: string; version: number };
const dueOf = async (q: Query, id: string) => (await q('select deadline::text as on, alt_deadline::text as other from plan_task where id = $1', [id]))[0] as { on: string | null; other: string | null };
const dated = (q: Query, id: string, on: string | null) => q('update plan_task set deadline = $2 where id = $1', [id, on]);
/** Another milestone, after everything else in the plan. */
const milestone = async (q: Query, name: string, deadline: string | null) =>
  (
    await q(
      `insert into plan_task (id, org_id, project_id, position, name, duration, deadline, created_by)
       select app.uuidv7(), $1, $2, max(position) + 1024, $3, 0, $4::date, app.user_id() from plan_task where project_id = $2 returning id`,
      [ORG, P, name, deadline],
    )
  )[0]!.id as string;

/** Deletes a milestone as the plan does, and puts back what a deletion kept. */
const gone = async (q: Query, id: string) =>
  (await q("select app.delete_tasks($1, (select jsonb_build_array(jsonb_build_object('id', id, 'version', version)) from plan_task where id = $2)) as trash", [P, id]))[0]!.trash as string;
const back = (q: Query, trash: string) => q('select * from app.restore_tasks($1)', [trash]);

beforeAll(async () => {
  await prepareTestDatabase();
  app = await Conn.open('app');
}, 60_000);
afterAll(() => app.close());

describe('go-live and the contract’s date', () => {
  it('a new date given to go-live is the project’s too, and the other way round', () =>
    app.as(U.layla.id, ORG, async (q) => {
      const live = (await goLiveOf(q))!;
      expect(await dueOf(q, live)).toMatchObject({ on: CONTRACT });
      const { version } = await projectOf(q);
      await dated(q, live, '2027-09-14');
      expect(await projectOf(q)).toEqual({ on: '2027-09-14', version: version + 1 });
      expect(await goLiveOf(q)).toBe(live);

      await q("update plan_task set alt_deadline = '2027-09-21' where id = $1", [live]);
      await q("select app.update_project_details(p.id, p.name, 'Qamar Health Cluster', p.starts_on, '2027-09-28', p.approach, p.version) from project p where p.id = $1", [P]);
      expect(await dueOf(q, live)).toEqual({ on: '2027-09-28', other: null });
      expect(await goLiveOf(q)).toBe(live);
    }));

  it('another milestone given the same date isn’t go-live, whichever has it first', () =>
    app.as(U.layla.id, ORG, async (q) => {
      const live = (await goLiveOf(q))!;
      const papers = await milestone(q, 'Papers handed over', null);
      await dated(q, papers, CONTRACT);
      expect(await goLiveOf(q)).toBe(live);
      // And its own date goes with nothing else.
      await dated(q, papers, '2027-10-05');
      expect(await projectOf(q)).toMatchObject({ on: CONTRACT });

      const after = await milestone(q, 'Training closed', CONTRACT);
      expect(await goLiveOf(q)).toBe(live);
      await dated(q, live, '2027-09-14');
      expect(await dueOf(q, after)).toMatchObject({ on: CONTRACT });
      expect(await goLiveOf(q)).toBe(live);
    }));

  it('go-live taken out of the plan, or left without a date, leaves the contract’s date as it was', () =>
    app.as(U.layla.id, ORG, async (q) => {
      const live = (await goLiveOf(q))!;
      await dated(q, live, '2027-09-14');
      await dated(q, live, null);
      expect(await projectOf(q)).toMatchObject({ on: '2027-09-14' });
      expect(await goLiveOf(q)).toBeNull();
      const next = await milestone(q, 'Go-live, the second try', '2027-09-14');
      expect(await goLiveOf(q)).toBe(next);
      await dated(q, next, '2027-09-20');
      await q('delete from plan_task where id = $1', [next]);
      expect(await projectOf(q)).toMatchObject({ on: '2027-09-20' });
      expect(await goLiveOf(q)).toBeNull();
    }));

  it('a whole plan put in at once has the last of its milestones on the contract’s date as go-live', () =>
    app.as(U.layla.id, ORG, async (q) => {
      await dated(q, (await goLiveOf(q))!, null);
      const rows = (
        await q(
          `insert into plan_task (id, org_id, project_id, position, name, duration, deadline, created_by)
           select app.uuidv7(), $1, $2, 900000 + n, 'Milestone ' || n, 0, $3::date, app.user_id() from generate_series(1, 3) n returning id, position`,
          [ORG, P, CONTRACT],
        )
      ) as { id: string; position: number }[];
      expect(await goLiveOf(q)).toBe(rows.sort((a, b) => b.position - a.position)[0]!.id);
    }));

  it('go-live deleted and put back is go-live again, with another milestone on the same day', () =>
    app.as(U.layla.id, ORG, async (q) => {
      const live = (await goLiveOf(q))!;
      const papers = await milestone(q, 'Papers handed over', CONTRACT);
      const before = await projectOf(q);
      const trash = await gone(q, live);
      expect(await goLiveOf(q)).toBe(papers);
      // A third on that day, taken out again, settles nothing for when go-live is back.
      await q('delete from plan_task where id = $1', [await milestone(q, 'Training closed', CONTRACT)]);
      // The one in its place goes too, and both come back, the last first.
      const second = await gone(q, papers);
      expect(await goLiveOf(q)).toBeNull();
      await back(q, second);
      expect(await goLiveOf(q)).toBe(papers);
      await back(q, trash);
      expect(await goLiveOf(q)).toBe(live);
      expect(await dueOf(q, live)).toMatchObject({ on: CONTRACT });
      expect(await projectOf(q)).toEqual(before);
      // It is go-live in all that follows: the contract's date goes with it alone.
      await dated(q, papers, '2027-10-05');
      expect(await projectOf(q)).toMatchObject({ on: CONTRACT });
      await dated(q, live, '2027-09-14');
      expect(await projectOf(q)).toMatchObject({ on: '2027-09-14' });
    }));

  it('go-live whose day wasn’t the contract’s comes back with its own day, and is go-live still', () =>
    app.as(U.layla.id, ORG, async (q) => {
      const live = (await goLiveOf(q))!;
      const papers = await milestone(q, 'Papers handed over', CONTRACT);
      // Work for a while, with another day, and a milestone again.
      await q('update plan_task set duration = 3 where id = $1', [live]);
      await dated(q, live, '2027-09-14');
      await q('update plan_task set duration = 0 where id = $1', [live]);
      expect([await goLiveOf(q), (await projectOf(q)).on]).toEqual([live, CONTRACT]);
      const trash = await gone(q, live);
      expect(await goLiveOf(q)).toBe(papers);
      await back(q, trash);
      expect(await goLiveOf(q)).toBe(live);
      expect(await dueOf(q, live)).toMatchObject({ on: '2027-09-14' });
      expect(await projectOf(q)).toMatchObject({ on: CONTRACT });
    }));

  it('go-live put back after the contract’s date changed has that date, and leaves another that moved with it where it is', () =>
    app.as(U.layla.id, ORG, async (q) => {
      const live = (await goLiveOf(q))!;
      const change = (on: string) =>
        q("select app.update_project_details(p.id, p.name, 'Qamar Health Cluster', p.starts_on, $2, p.approach, p.version) from project p where p.id = $1", [P, on]);
      let trash = await gone(q, live);
      await change('2027-09-28');
      const [restored] = await back(q, trash);
      expect(await goLiveOf(q)).toBe(live);
      expect(await dueOf(q, live)).toEqual({ on: '2027-09-28', other: null });
      expect(await projectOf(q)).toMatchObject({ on: '2027-09-28' });
      // Its version is the one that was given back, so the next change to it isn't refused.
      expect(await q('select version from plan_task where id = $1', [live])).toEqual([{ version: restored!.version }]);

      const papers = await milestone(q, 'Papers handed over', '2027-09-28');
      trash = await gone(q, live);
      await dated(q, papers, '2027-10-05');
      await back(q, trash);
      expect(await goLiveOf(q)).toBe(papers);
      expect(await dueOf(q, live)).toMatchObject({ on: '2027-09-28' });
      expect(await projectOf(q)).toMatchObject({ on: '2027-10-05' });
    }));
});
