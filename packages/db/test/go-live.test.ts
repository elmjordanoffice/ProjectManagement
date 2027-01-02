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
});
