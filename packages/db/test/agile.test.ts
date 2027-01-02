/**
 * New projects and work in sprints (migrations 0041 to 0045, docs/delivery-and-agile.md sections 4 to 13,
 * 17 and 19 to 21, docs/architecture.md sections 3.14 and 4.1): who may create a project and what
 * creating one gives; the organisation's members and settings; templates that hold structure and never
 * a fact; how the work runs; who reads each new table, role by role; every write refused to a role it is
 * not given to, by a direct call; the backlog, sprints, the board and releases; item history and the
 * product owner's answers, only ever added to; the client in agile work (decision D11); the stand-up,
 * whose summary never names who has not answered; reviews and retrospectives, whose notes carry no
 * name; and how agile work joins the status evidence, readiness, "Since you last looked", report
 * approval, Deputy's log, baselines and deleting tasks.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { roleUrl } from '../scripts/env';
import { Conn, DEMO, TEST_DB, U, prepareTestDatabase, type Query } from './harness';
import { OBSERVER, addObserver } from './registers-fixture';
import { DEFINITION_OF_DONE, TEAM_WORDS, WG, agileId, insertAgileFixture } from './agile-fixture';

let app: Conn;
let owner: pg.Client;

beforeAll(async () => {
  await prepareTestDatabase();
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  await addObserver(owner);
  await insertAgileFixture(owner);
  app = await Conn.open('app');
}, 60_000);

afterAll(async () => {
  await app?.close();
  await owner?.end();
});

const P = WG.people;
const I = WG.items;
const S = WG.sprints;
const TODAY = '2027-03-10';
const count = async (q: Query, text: string, params?: unknown[]) => Number((await q(text, params))[0]!.n);
const actAs = (q: Query, userId: string) => q("select set_config('app.user_id', $1, true)", [userId]);
const version = async (q: Query, table: string, id: string) => Number((await q(`select version from ${table} where id = $1`, [id]))[0]!.version);
const DENIED = /permission denied|row-level security/;
const date = (d: string) => new Date(`${d}T00:00:00.000Z`);

/** Runs each statement in a savepoint, so one refusal does not abort the rest of the test's transaction. */
const guarded =
  (q: Query): Query =>
  async (text, params) => {
    await q('savepoint attempt');
    try {
      const result = await q(text, params);
      await q('release savepoint attempt');
      return result;
    } catch (e) {
      await q('rollback to savepoint attempt');
      throw e;
    }
  };

/** Everyone the tests read as, with their part on Wadi Ghaim refill app. */
const EVERYONE = [
  ['Layla Haddad (project manager)', U.layla.id],
  ['Hana Aziz (co-manager)', U.hana.id],
  ['Yousef Karim (team lead)', U.yousef.id],
  ['Lina Farouk (team member)', U.lina.id],
  ['Omar Saleh (sponsor)', U.omar.id],
  ['Reem Khatib (client representative, product owner)', U.reem.id],
  ['Rami Aoun (vendor representative)', U.rami.id],
  ['Salma Rahman (client representative of another project)', U.salma.id],
  ['the observer', OBSERVER.id],
  ['Faris Nasser (owner, no project role)', U.faris.id],
  ['Maha Qasim (admin, no project role)', U.maha.id],
  ['Noura Al-Faisal (portfolio lead, no project role)', U.noura.id],
] as const;
type Who = (typeof EVERYONE)[number][0];

const PLAN_READERS: Who[] = ['Layla Haddad (project manager)', 'Hana Aziz (co-manager)', 'Yousef Karim (team lead)', 'Lina Farouk (team member)', 'Omar Saleh (sponsor)'];
const TEAM: Who[] = ['Layla Haddad (project manager)', 'Hana Aziz (co-manager)', 'Yousef Karim (team lead)', 'Lina Farouk (team member)'];

describe('creating a project (section 4.1, decision E43)', () => {
  const create = (q: Query, code: string, approach: string | null = 'predictive', manager: string | null = null, template: string | null = 'blank') =>
    q("select app.create_project('A new project', $1, 'A client', null, '2027-01-03', '2027-07-29', $2::delivery_approach, $3, $4) as id", [code, approach, template, manager]);

  it('every member, owner and admin may create a project by default, and never a guest', async () => {
    const guests: string[] = [U.reem.id, U.rami.id, U.salma.id];
    for (const [who, id] of EVERYONE) {
      const may = await app.as(id, DEMO.org, async (q) => (await q('select app.can_create_project() as r'))[0]!.r);
      expect([who, may]).toEqual([who, !guests.includes(id)]);
    }
    for (const id of guests) {
      await expect(app.as(id, DEMO.org, (q) => create(q, 'GST'))).rejects.toThrow(/notAllowed/);
    }
  });

  it('with only the members listed, the unlisted are refused, owners and admins still may, and guests never', async () => {
    await app.as(U.maha.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const org = (await q('select version from organisation where id = $1', [DEMO.org]))[0]!.version;
      await q("select app.set_organisation_settings('Sarab Systems', 'listed', $1)", [org]);
      await q('select app.set_may_create($1, true)', [U.layla.id]);
      const may = async (id: string) => {
        await actAs(q, id);
        return (await q('select app.can_create_project() as r'))[0]!.r;
      };
      expect([await may(U.yousef.id), await may(U.layla.id), await may(U.faris.id), await may(U.maha.id), await may(U.noura.id), await may(U.salma.id)]).toEqual([
        false, true, true, true, false, false,
      ]);
      await actAs(q, U.yousef.id);
      await expect(create(q, 'YKP')).rejects.toThrow(/notAllowed/);
      await actAs(q, U.layla.id);
      expect((await create(q, 'LHP'))[0]!.id).toBeTruthy();
      await actAs(q, U.salma.id);
      await expect(create(q, 'SRP')).rejects.toThrow(/notAllowed/);
    });
  });

  it('an admin creates a project for Layla Haddad and holds no role on it; nobody else may name another project manager', async () => {
    await app.as(U.maha.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const id = (await create(q, 'MQP', 'hybrid', U.layla.id))[0]!.id as string;
      expect(await q('select user_id, role from project_member where project_id = $1', [id])).toEqual([{ user_id: U.layla.id, role: 'manager' }]);
      expect((await q('select app.project_role($1) as r', [id]))[0]!.r).toBeNull();
      expect((await q('select approach, created_by, created_from, approach_chosen_by from project where id = $1', [id]))[0]).toEqual({
        approach: 'hybrid', created_by: U.maha.id, created_from: 'blank', approach_chosen_by: U.maha.id,
      });
      expect(await count(q, 'select count(*) as n from party where project_id = $1', [id])).toBe(2);
      // The admin reads the project's row and team list, as for every project, and none of its plan.
      expect(await count(q, 'select count(*) as n from agile_setup where project_id = $1', [id])).toBe(0);
      await actAs(q, U.layla.id);
      expect(await count(q, 'select count(*) as n from board_column where project_id = $1', [id])).toBe(4);
      expect((await q('select app.is_project_manager($1) as r', [id]))[0]!.r).toBe(true);
      // A guest is never named project manager; a member names only themselves.
      await actAs(q, U.maha.id);
      await expect(create(q, 'GMP', 'predictive', U.reem.id)).rejects.toThrow(/managerNotMember/);
      await actAs(q, U.yousef.id);
      await expect(create(q, 'YMP', 'predictive', U.layla.id)).rejects.toThrow(/only an owner or admin/);
    });
  });

  it('the short code is unique in the organisation and two to five capital letters; how the work runs can be left to choose', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await expect(create(q, 'QPP')).rejects.toThrow(/codeTaken/);
      await expect(create(q, 'qp')).rejects.toThrow(/invalid project details/);
      const later = (await create(q, 'LTR', null))[0]!.id as string;
      expect((await q('select approach, approach_chosen_at, created_by from project where id = $1', [later]))[0]).toEqual({
        approach: 'predictive', approach_chosen_at: null, created_by: U.layla.id,
      });
      expect(await count(q, 'select count(*) as n from agile_setup where project_id = $1', [later])).toBe(0);
      await actAs(q, U.maha.id);
      expect(await q("select actor_user_id, details from audit_event where action = 'project.create' and subject_id = $1", [later])).toEqual([
        { actor_user_id: U.layla.id, details: { template: 'blank', manager: U.layla.id } },
      ]);
    });
  });
});

describe('the organisation’s members and settings (section 4.7)', () => {
  it('only owners and admins change the organisation’s settings, members’ roles and who may create', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await expect(q("select app.set_organisation_settings('Renamed', 'listed', 1)")).rejects.toThrow(/owners and admins/);
      await expect(q("select app.set_member_role($1, 'admin')", [U.yousef.id])).rejects.toThrow(/owners and admins/);
      await expect(q('select app.remove_member($1)', [U.yousef.id])).rejects.toThrow(/owners and admins/);
      await expect(q('select app.set_may_create($1, true)', [U.yousef.id])).rejects.toThrow(/owners and admins/);
      await expect(q("update organisation set project_creation = 'listed'")).rejects.toThrow(DENIED);
      await expect(q('update membership set may_create_projects = true')).rejects.toThrow(DENIED);
    });
  });

  it('an admin changes a member’s role, never an owner’s and never to or from a guest; the organisation keeps an owner', async () => {
    await app.as(U.maha.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await q("select app.set_member_role($1, 'admin')", [U.yousef.id]);
      expect((await q('select role from membership where user_id = $1', [U.yousef.id]))[0]!.role).toBe('admin');
      await expect(q("select app.set_member_role($1, 'owner')", [U.yousef.id])).rejects.toThrow(/only an owner makes/);
      await expect(q("select app.set_member_role($1, 'member')", [U.faris.id])).rejects.toThrow(/only an owner changes another owner/);
      await expect(q("select app.set_member_role($1, 'guest')", [U.lina.id])).rejects.toThrow(/guestRole/);
      await expect(q("select app.set_member_role($1, 'member')", [U.reem.id])).rejects.toThrow(/guestRole/);
      await expect(q('select app.set_may_create($1, true)', [U.reem.id])).rejects.toThrow(/notListable/);
      await actAs(q, U.faris.id);
      await expect(q("select app.set_member_role($1, 'admin')", [U.faris.id])).rejects.toThrow(/lastOwner/);
      await expect(q('select app.remove_member($1)', [U.faris.id])).rejects.toThrow(/lastOwner/);
    });
  });

  it('removing a member ends their project roles and keeps what they wrote under their name', async () => {
    await app.as(U.maha.id, DEMO.org, async (q) => {
      await q('select app.remove_member($1)', [U.lina.id]);
      expect(await count(q, 'select count(*) as n from membership where user_id = $1', [U.lina.id])).toBe(0);
      expect(await count(q, 'select count(*) as n from project_member where user_id = $1', [U.lina.id])).toBe(0);
      expect((await q('select name from person where id = $1', [P.lina]))[0]!.name).toBe('Lina Farouk');
      expect((await q('select name from plan_task where id = $1', [I.bug]))[0]).toBeUndefined();
    });
    expect((await owner.query('select count(*)::int as n from retro_note where author_id = $1', [U.lina.id])).rows[0].n).toBe(1);
  });
});

describe('project templates hold structure, never facts (section 4.3, decision E44)', () => {
  it('a project’s managers save its outline as a template; an owner or admin with no role on it, and a team member, may not', async () => {
    const save = (q: Query, project: string) => q("select app.save_project_template($1, 'Outline', null) as id", [project]);
    await app.as(U.maha.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      // Maha Qasim, an admin, and Faris Nasser, the owner, hold no role on either project.
      await expect(save(q, DEMO.project)).rejects.toThrow(/only the project’s managers save its outline/);
      await actAs(q, U.faris.id);
      await expect(save(q, WG.project)).rejects.toThrow(/only the project’s managers save its outline/);
      // Lina Farouk is on Wadi Ghaim's team; Omar Saleh is its sponsor.
      await actAs(q, U.lina.id);
      await expect(save(q, WG.project)).rejects.toThrow(/only the project’s managers save its outline/);
      await actAs(q, U.omar.id);
      await expect(save(q, WG.project)).rejects.toThrow(/only the project’s managers save its outline/);
      // Layla Haddad manages both; Hana Aziz is Wadi Ghaim's co-manager.
      await actAs(q, U.layla.id);
      expect((await save(q, DEMO.project))[0]!.id).toBeTruthy();
      await actAs(q, U.hana.id);
      expect((await save(q, WG.project))[0]!.id).toBeTruthy();
      // Maha then reads both under Organisation → Templates.
      await actAs(q, U.maha.id);
      expect(await count(q, 'select count(*) as n from project_template')).toBe(2);
    });
  });

  it('the project manager saves the Qamar patient portal as a template: names, levels, kinds, durations and links, and no person, date, progress, note, entry or contract text', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const id = (await q("select app.save_project_template($1, 'Contract delivery, phases', 'For a plan-driven contract.') as id", [DEMO.project]))[0]!.id as string;
      // Maha Qasim, an admin, reads what was saved under Organisation → Templates.
      await actAs(q, U.maha.id);
      const [t] = await q('select approach, setup, outline, links from project_template where id = $1', [id]);
      expect(t!.approach).toBe('predictive');
      expect(t!.setup).toBeNull();
      const outline = t!.outline as { name: string; level: number; kind: string; duration: number }[];
      const qamarRows = (await owner.query('select count(*)::int as n from plan_task where project_id = $1', [DEMO.project])).rows[0].n;
      expect(outline).toHaveLength(qamarRows);
      for (const r of outline) expect(Object.keys(r).sort()).toEqual(['duration', 'kind', 'level', 'name']);
      expect((t!.links as unknown[]).length).toBeGreaterThan(0);
      const text = JSON.stringify(t);
      expect(text).not.toMatch(/\d{4}-\d{2}-\d{2}/);
      expect(text).not.toContain('@');
      const forbidden = (
        await owner.query(
          `select id::text as v from person where project_id = $1 union all select name from person where project_id = $1
           union all select notes from plan_task where project_id = $1 and notes is not null
           union all select body from task_comment where project_id = $1 union all select title from register_entry where project_id = $1
           union all select left(text, 40) from passage where document_id = $2`,
          [DEMO.project, DEMO.docContract],
        )
      ).rows.map((r) => r.v as string);
      expect(forbidden.length).toBeGreaterThan(20);
      for (const v of forbidden) expect(text).not.toContain(v);
    });
  });

  it('a template of Wadi Ghaim refill app keeps how its work runs, its phases in sprints and its epics, and no story, bug or other item', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const id = (await q("select app.save_project_template($1, 'Releases in sprints', null) as id", [WG.project]))[0]!.id as string;
      await actAs(q, U.faris.id);
      const [t] = await q('select approach, setup, outline from project_template where id = $1', [id]);
      expect(t!.approach).toBe('hybrid');
      expect(t!.setup).toEqual({
        cadence: 'sprints', sprintWeeks: 2, estimates: 'points', definitionOfDone: DEFINITION_OF_DONE,
        columns: [
          { preset: 'to_do', category: 'not_started' }, { preset: 'in_progress', category: 'in_progress' },
          { preset: 'in_review', category: 'in_progress', limit: 3 }, { preset: 'done', category: 'done' },
        ],
      });
      const names = (t!.outline as { name: string; kind: string; sprints?: number }[]).map((r) => [r.name, r.kind, r.sprints ?? null]);
      expect(names).toContainEqual(['Build', 'task', 10]);
      expect(names).toContainEqual(['Refill ordering', 'epic', null]);
      expect(names).toContainEqual(['Rollout complete', 'task', null]);
      const all = JSON.stringify(t);
      for (const name of ['Set up the build pipeline', 'Search the prescription history', 'The refill list shows expired prescriptions']) expect(all).not.toContain(name);
    });
  });

  it('those who may create list the active templates by name and line; only owners and admins read them whole and retire them; a template never changes', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const id = (await q("select app.save_project_template($1, 'Releases in sprints', 'Mixed.') as id", [WG.project]))[0]!.id as string;
      await actAs(q, U.hana.id);
      expect(await q('select id, name, line, approach, cadence from app.project_templates()')).toEqual([{ id, name: 'Releases in sprints', line: 'Mixed.', approach: 'hybrid', cadence: 'sprints' }]);
      expect(await count(q, 'select count(*) as n from project_template')).toBe(0);
      await actAs(q, U.layla.id);
      expect(await count(q, 'select count(*) as n from project_template')).toBe(0);
      await expect(q('select app.retire_project_template($1)', [id])).rejects.toThrow(/owners and admins retire/);
      await actAs(q, U.reem.id);
      expect(await q('select id from app.project_templates()')).toEqual([]);
      await actAs(q, U.maha.id);
      await expect(q("update project_template set name = 'Renamed' where id = $1", [id])).rejects.toThrow(DENIED);
      await q('select app.retire_project_template($1)', [id]);
      await actAs(q, U.layla.id);
      expect(await q('select id from app.project_templates()')).toEqual([]);
      await expect(q("select app.create_project('From retired', 'FRT', null, null, '2027-01-03', null, 'hybrid', $1, null)", [id])).rejects.toThrow(/template not found/);
    });
    await owner.query('begin');
    try {
      await owner.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [U.layla.id, DEMO.org]);
      const id = (await owner.query("select app.save_project_template($1, 'Kept', null) as id", [DEMO.project])).rows[0].id;
      await expect(owner.query("update project_template set outline = '[]' where id = $1", [id])).rejects.toThrow(/stays as it was saved/);
    } finally {
      await owner.query('rollback');
    }
  });

  it('a project made from a template opens with its outline under its own start, its links and how its work runs, with no deadline, and each row’s history names the template', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const template = (await q("select app.save_project_template($1, 'Releases in sprints', null) as id", [WG.project]))[0]!.id as string;
      await actAs(q, U.hana.id);
      await expect(q("select app.create_project('Wrong approach', 'WRA', null, null, '2027-01-03', null, 'predictive', $1, null)", [template])).rejects.toThrow(/templateApproach/);
      const id = (await q("select app.create_project('Second refill app', 'SRA', 'Another pharmacy', null, '2027-05-02', null, 'hybrid', $1, null) as id", [template]))[0]!.id as string;
      const rows = await q('select name, kind, duration, in_sprints, planned_sprints, deadline, percent_complete, notes from plan_task where project_id = $1', [id]);
      expect(rows.map((r) => r.name)).toEqual(expect.arrayContaining(['Discovery', 'Build', 'Rollout complete', 'Refill ordering']));
      expect(rows.every((r) => r.deadline === null && r.percent_complete === 0 && r.notes === null)).toBe(true);
      expect(rows.find((r) => r.name === 'Build')).toMatchObject({ in_sprints: true, planned_sprints: 10 });
      expect(await count(q, 'select count(*) as n from task_link where project_id = $1', [id])).toBe(5);
      expect((await q("select item_limit from board_column where project_id = $1 and preset = 'in_review'", [id]))[0]!.item_limit).toBe(3);
      expect((await q('select definition_of_done from agile_setup where project_id = $1', [id]))[0]!.definition_of_done).toEqual(DEFINITION_OF_DONE);
      await actAs(q, U.maha.id);
      expect(await q("select distinct details->>'template' as t from audit_event where project_id = $1 and action = 'plan_task.insert'", [id])).toEqual([{ t: template }]);
    });
  });
});

describe('how the work runs (sections 4.4 and 5)', () => {
  it('the project manager chooses it, recorded with who and when; work in one approach makes another a conversion', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      // The Qamar patient portal reads as Step by step: no approach was ever chosen for it.
      expect((await q('select approach_chosen_at from project where id = $1', [DEMO.project]))[0]!.approach_chosen_at).toBeNull();
      await actAs(q, U.hana.id);
      await expect(q("select app.choose_approach($1, 'hybrid', null, $2)", [DEMO.project, await version(q, 'project', DEMO.project)])).rejects.toThrow(/only the project manager/);
      await actAs(q, U.layla.id);
      await q("select app.choose_approach($1, 'hybrid', null, $2)", [DEMO.project, await version(q, 'project', DEMO.project)]);
      expect((await q('select approach_chosen_by from project where id = $1', [DEMO.project]))[0]!.approach_chosen_by).toBe(U.layla.id);
      expect(await count(q, 'select count(*) as n from board_column where project_id = $1', [DEMO.project])).toBe(4);
      await q("select app.choose_approach($1, 'predictive', null, $2)", [DEMO.project, await version(q, 'project', DEMO.project)]);
      expect(await count(q, 'select count(*) as n from agile_setup where project_id = $1', [DEMO.project])).toBe(0);
      expect(await count(q, 'select count(*) as n from board_column where project_id = $1', [DEMO.project])).toBe(0);
      // Wadi Ghaim refill app holds work in sprints, and phases that do not run in sprints.
      for (const approach of ['predictive', 'agile']) {
        await expect(q('select app.choose_approach($1, $2, null, $3)', [WG.project, approach, await version(q, 'project', WG.project)])).rejects.toThrow(/conversionNeeded/);
      }
      await expect(
        q("select app.update_project_details($1, 'Wadi Ghaim refill app', 'Wadi Ghaim Pharmacies', '2027-01-03', '2027-07-29', 'predictive', $2)", [
          WG.project, await version(q, 'project', WG.project),
        ]),
      ).rejects.toThrow(/conversionNeeded/);
      // Over the Qamar patient portal's Schedule, continuous flow is a conversion too, as Sprints is.
      await expect(q("select app.choose_approach($1, 'agile', 'flow', $2)", [DEMO.project, await version(q, 'project', DEMO.project)])).rejects.toThrow(/conversionNeeded/);
      // Continuous flow (3f-b) is chosen as any approach is while no work exists, and its board starts with a limit of 3 on In progress.
      const empty = (await q("select app.create_project('Flow later', 'FLW', 'Some client', null, '2027-01-03', null, null, 'blank', null) as id"))[0]!.id as string;
      await q("select app.choose_approach($1, 'agile', 'flow', $2)", [empty, await version(q, 'project', empty)]);
      expect((await q('select cadence from agile_setup where project_id = $1', [empty]))[0]!.cadence).toBe('flow');
      expect((await q("select item_limit from board_column where project_id = $1 and preset = 'in_progress'", [empty]))[0]!.item_limit).toBe(3);
      await expect(q("select app.choose_approach($1, 'hybrid', 'flow', $2)", [empty, await version(q, 'project', empty)])).rejects.toThrow(/badCadence/);
      await q("select app.choose_approach($1, 'predictive', null, $2)", [empty, await version(q, 'project', empty)]);
      // Once work runs in sprints, moving it to continuous flow is a conversion too.
      await expect(q("select app.choose_approach($1, 'agile', 'flow', $2)", [WG.project, await version(q, 'project', WG.project)])).rejects.toThrow(/conversionNeeded/);
    });
  });

  it('Sprints is refused while the Schedule holds step-by-step work at its top, which converting moves (section 15); Mixed keeps it as it is', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const p = (await q("select app.create_project('Choose later', 'CLT', 'Some client', null, '2027-01-03', null, null, 'blank', null) as id"))[0]!.id as string;
      // Work added to the Schedule while the approach waits (section 4.4): a phase with a task in it, and a task at the top.
      const [phase, inPhase, top] = [agileId('choose-later:phase'), agileId('choose-later:in-phase'), agileId('choose-later:top')];
      await q('insert into plan_task (id, org_id, project_id, parent_id, position, name, duration, created_by) values ($1, $2, $3, null, 0, $4, 1, $5)', [phase, DEMO.org, p, 'Phase A', U.layla.id]);
      await q('insert into plan_task (id, org_id, project_id, parent_id, position, name, duration, created_by) values ($1, $2, $3, $4, 0, $5, 5, $6)', [inPhase, DEMO.org, p, phase, 'Task in phase', U.layla.id]);
      await q('insert into plan_task (id, org_id, project_id, parent_id, position, name, duration, created_by) values ($1, $2, $3, null, 1024, $4, 5, $5)', [top, DEMO.org, p, 'Top task', U.layla.id]);
      await expect(q("select app.choose_approach($1, 'agile', 'sprints', $2)", [p, await version(q, 'project', p)])).rejects.toThrow(/conversionNeeded/);
      await expect(
        q("select app.update_project_details($1, 'Choose later', 'Some client', '2027-01-03', null, 'agile', $2)", [p, await version(q, 'project', p)]),
      ).rejects.toThrow(/conversionNeeded/);
      expect((await q('select approach from project where id = $1', [p]))[0]!.approach).toBe('predictive');
      // Mixed keeps the Schedule's rows as they are: no row becomes an item, before or after an edit.
      await q("select app.choose_approach($1, 'hybrid', null, $2)", [p, await version(q, 'project', p)]);
      await q('update plan_task set duration = duration + 1 where project_id = $1 and parent_id is null', [p]);
      expect(await q('select name, kind, backlog_rank from plan_task where project_id = $1 order by position, name', [p])).toEqual([
        { name: 'Phase A', kind: 'task', backlog_rank: null },
        { name: 'Task in phase', kind: 'task', backlog_rank: null },
        { name: 'Top task', kind: 'task', backlog_rank: null },
      ]);
      // With only milestones at the top, Sprints may be chosen.
      const q2 = (await q("select app.create_project('Milestones only', 'MLO', 'Some client', null, '2027-01-03', null, null, 'blank', null) as id"))[0]!.id as string;
      await q("insert into plan_task (id, org_id, project_id, position, name, duration, created_by) values (app.uuidv7(), $1, $2, 0, 'Handover', 0, $3)", [DEMO.org, q2, U.layla.id]);
      await q("select app.choose_approach($1, 'agile', 'sprints', $2)", [q2, await version(q, 'project', q2)]);
      expect((await q('select approach from project where id = $1', [q2]))[0]!.approach).toBe('agile');
    });
  });

  it('a row with rows under it is never made a backlog item by an edit, even on a project switched to Sprints before this rule', async () => {
    await owner.query('begin');
    try {
      await owner.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [U.layla.id, DEMO.org]);
      const p = (await owner.query("select app.create_project('Switched early', 'SWE', 'Some client', null, '2027-01-03', null, null, 'blank', null) as id")).rows[0].id as string;
      const [phase, top] = [agileId('switched:phase'), agileId('switched:top')];
      await owner.query("insert into plan_task (id, org_id, project_id, position, name, duration, created_by) values ($1, $2, $3, 0, 'Phase A', 1, $4)", [phase, DEMO.org, p, U.layla.id]);
      await owner.query("insert into plan_task (id, org_id, project_id, parent_id, position, name, duration, created_by) values (app.uuidv7(), $1, $2, $3, 0, 'Task in phase', 5, $4)", [DEMO.org, p, phase, U.layla.id]);
      await owner.query("insert into plan_task (id, org_id, project_id, position, name, duration, created_by) values ($1, $2, $3, 1024, 'Top task', 5, $4)", [top, DEMO.org, p, U.layla.id]);
      // As an earlier version let Sprints be chosen over them.
      await owner.query("insert into agile_setup (project_id, org_id, cadence) values ($1, $2, 'sprints')", [p, DEMO.org]);
      await owner.query(
        `insert into board_column (id, org_id, project_id, position, preset, category) values
           (app.uuidv7(), $1, $2, 0, 'to_do', 'not_started'), (app.uuidv7(), $1, $2, 1, 'in_progress', 'in_progress'), (app.uuidv7(), $1, $2, 2, 'done', 'done')`,
        [DEMO.org, p],
      );
      await owner.query("update project set approach = 'agile' where id = $1", [p]);
      await owner.query('update plan_task set duration = duration + 1 where project_id = $1 and parent_id is null', [p]);
      expect((await owner.query('select id, backlog_rank is not null as item from plan_task where project_id = $1 and parent_id is null order by position', [p])).rows).toEqual([
        { id: phase, item: false },
        { id: top, item: true },
      ]);
    } finally {
      await owner.query('rollback');
    }
  });

  it('a Mixed project whose every phase runs in sprints switches to Sprints, changing nothing else', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      await q('delete from plan_task where id in ($1, $2)', [WG.tasks.discovery, WG.tasks.rollout]);
      const before = await count(q, 'select count(*) as n from plan_task where project_id = $1', [WG.project]);
      await q("select app.choose_approach($1, 'agile', null, $2)", [WG.project, await version(q, 'project', WG.project)]);
      expect((await q('select approach from project where id = $1', [WG.project]))[0]!.approach).toBe('agile');
      expect(await count(q, 'select count(*) as n from plan_task where project_id = $1', [WG.project])).toBe(before);
    });
  });

  it('a choice is recorded against Deputy’s suggestion: approved when it matches, rejected when it does not; the suggestion is about the project itself', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const suggest = (project: string, approach: string, subject = project) =>
        q(
          "insert into assistant_action (id, org_id, project_id, task, subject_type, subject_id, requested_by, input_key, status, proposal) values (app.uuidv7(), $1, $2, 'suggest_approach', 'project', $3, app.user_id(), repeat('a', 64), 'succeeded', $4) returning id",
          [DEMO.org, project, subject, { approach, sentences: [] }],
        );
      const make = async (code: string) => (await q("select app.create_project('Suggested', $1, null, null, '2027-01-03', null, null, 'blank', null) as id", [code]))[0]!.id as string;
      const first = await make('SGA');
      const a = (await suggest(first, 'hybrid'))[0]!.id;
      await q("select app.choose_approach($1, 'hybrid', null, $2)", [first, await version(q, 'project', first)]);
      const second = await make('SGB');
      const b = (await suggest(second, 'agile'))[0]!.id;
      await q("select app.choose_approach($1, 'predictive', null, $2)", [second, await version(q, 'project', second)]);
      expect(await q('select action_id, event from assistant_action_event where action_id in ($1, $2) order by event', [a, b])).toEqual([
        { action_id: a, event: 'approved' },
        { action_id: b, event: 'rejected' },
      ]);
      await expect(suggest(first, 'agile', second)).rejects.toThrow(/assistant_action_3ga/);
    });
  });

  it('the project manager sets how the work runs; the product owner and the team lead must be people who can do it', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const setup = (po: string | null, lead: string | null, part = 'with_client') =>
        q("select app.set_agile_setup($1, (select version from agile_setup where project_id = $1), 2::smallint, 'points', $2, $3, $4)", [WG.project, part, po, lead]);
      await expect(setup(P.bilal, P.yousef)).rejects.toThrow(/productOwner/);
      await expect(setup(P.omar, P.yousef)).rejects.toThrow(/productOwner/);
      await expect(setup(P.reem, P.reem)).rejects.toThrow(/teamLead/);
      await expect(setup(P.reem, P.dana)).rejects.toThrow(/teamLead/);
      await expect(setup(P.reem, P.yousef, 'our_side')).rejects.toThrow(/productOwner/);
      await setup(P.hana, P.lina, 'our_side');
      await actAs(q, U.hana.id);
      await expect(setup(P.hana, P.yousef)).rejects.toThrow(/only the project manager/);
      await expect(q('update agile_setup set sprint_weeks = 3 where project_id = $1', [WG.project])).rejects.toThrow(DENIED);
    });
  });

  it('the managers and the team lead edit the definition of done; a team member does not', async () => {
    await app.as(U.yousef.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const dod = (lines: unknown) => q('select app.set_definition_of_done($1, (select version from agile_setup where project_id = $1), $2)', [WG.project, JSON.stringify(lines)]);
      await dod(['  Meets its acceptance criteria. ']);
      expect((await q('select definition_of_done from agile_setup where project_id = $1', [WG.project]))[0]!.definition_of_done).toEqual(['Meets its acceptance criteria.']);
      await expect(dod(Array.from({ length: 13 }, (_, i) => `Line ${i}`))).rejects.toThrow(/badLines/);
      await actAs(q, U.lina.id);
      await expect(dod(['Done.'])).rejects.toThrow(/only the managers and the team lead/);
    });
  });

  it('who runs the sprints and who is the product owner', async () => {
    const leads: Who[] = ['Layla Haddad (project manager)', 'Hana Aziz (co-manager)', 'Yousef Karim (team lead)'];
    for (const [who, id] of EVERYONE) {
      const [r] = await app.as(id, DEMO.org, (q) => q('select app.runs_sprints($1) as lead, app.is_product_owner($1) as po', [WG.project]));
      expect([who, r]).toEqual([who, { lead: leads.includes(who), po: who === 'Reem Khatib (client representative, product owner)' }]);
    }
  });
});

describe('who reads the new tables (section 19)', () => {
  it('each person reads exactly what their role allows of every table step 3f adds', async () => {
    const states = (await owner.query('select count(*)::int as n from item_state where project_id = $1', [WG.project])).rows[0].n as number;
    const of = (readers: Who[], value: number) => Object.fromEntries(readers.map((w) => [w, value])) as Partial<Record<Who, number>>;
    const reads: Record<string, Partial<Record<Who, number>>> = {
      agile_setup: of(PLAN_READERS, 1),
      board_column: of(PLAN_READERS, 4),
      sprint: of(PLAN_READERS, 3),
      release: of(PLAN_READERS, 2),
      item_state: of(PLAN_READERS, states),
      item_acceptance: of(PLAN_READERS, 1),
      backlog_share: of(PLAN_READERS, 2),
      standup_answer: of(TEAM, 3),
      sprint_review: of(PLAN_READERS, 1),
      review_feedback: of(PLAN_READERS, 1),
      retrospective: of(TEAM, 1),
      retro_note: of(TEAM, 3),
    };
    expect(states).toBeGreaterThan(20);
    for (const [who, id] of EVERYONE) {
      await app.as(id, DEMO.org, async (q) => {
        for (const [table, expected] of Object.entries(reads)) {
          expect([who, table, await count(q, `select count(*) as n from ${table} where project_id = $1`, [WG.project])]).toEqual([who, table, expected[who] ?? 0]);
        }
      });
    }
  });

  it('client and vendor representatives, observers and the organisation’s leaders read no backlog item, check-in, comment or plan row of the project', async () => {
    for (const id of [U.reem.id, U.rami.id, U.salma.id, OBSERVER.id, U.faris.id, U.maha.id, U.noura.id]) {
      await app.as(id, DEMO.org, async (q) => {
        for (const table of ['plan_task', 'task_comment', 'task_link', 'task_assignment', 'plan_baseline', 'commitment_checkin']) {
          expect([id, table, await count(q, `select count(*) as n from ${table} where project_id = $1`, [WG.project])]).toEqual([id, table, 0]);
        }
      });
    }
  });

  it('Salma Rahman sees nothing of Wadi Ghaim refill app', async () => {
    await app.as(U.salma.id, DEMO.org, async (q) => {
      expect((await q('select app.can_see_project($1) as r', [WG.project]))[0]!.r).toBe(false);
      expect(await q('select * from app.shared_backlog($1)', [WG.project])).toEqual([]);
      expect(await q('select * from app.shared_releases($1)', [WG.project])).toEqual([]);
      expect(await q('select * from app.changes_since($1, null)', [WG.project])).toEqual([]);
    });
  });

  it('a retrospective note’s author is never read through the app role, by anyone', async () => {
    for (const [, id] of EVERYONE) {
      await expect(app.as(id, DEMO.org, (q) => q('select author_id from retro_note'))).rejects.toThrow(/permission denied/);
    }
  });
});

describe('writes by responsibility (section 19, decision E49), each refused by a direct call', () => {
  it('only the managers and the team lead set columns, plan sprints and keep the team’s records; a team member, the sponsor and the client do not', async () => {
    for (const id of [U.lina.id, U.omar.id, U.reem.id]) {
      await app.as(id, DEMO.org, async (raw) => {
        const q = guarded(raw);
        await expect(q("insert into board_column (id, org_id, project_id, position, name, category) values (app.uuidv7(), $1, $2, 9, 'Testing', 'in_progress')", [DEMO.org, WG.project])).rejects.toThrow(DENIED);
        await expect(q("insert into sprint (id, org_id, project_id, starts_on, ends_on) values (app.uuidv7(), $1, $2, '2027-03-28', '2027-04-08')", [DEMO.org, WG.project])).rejects.toThrow(DENIED);
        expect(await q('update board_column set item_limit = 9 where project_id = $1 returning id', [WG.project])).toEqual([]);
        expect(await q("update sprint set goal = 'Ours' where project_id = $1 returning id", [WG.project])).toEqual([]);
        await expect(q('insert into release (id, org_id, project_id, number, created_by) values (app.uuidv7(), $1, $2, 9, app.user_id())', [DEMO.org, WG.project])).rejects.toThrow(DENIED);
        await expect(q("insert into sprint_review (id, org_id, project_id, sprint_id, held_on) values (app.uuidv7(), $1, $2, $3, '2027-03-11')", [DEMO.org, WG.project, S.s4])).rejects.toThrow(DENIED);
        await expect(q("insert into retrospective (id, org_id, project_id, sprint_id, held_on) values (app.uuidv7(), $1, $2, $3, '2027-03-11')", [DEMO.org, WG.project, S.s4])).rejects.toThrow(DENIED);
        await expect(q("insert into review_feedback (id, org_id, project_id, review_id, line) values (app.uuidv7(), $1, $2, $3, 'A line')", [DEMO.org, WG.project, WG.review])).rejects.toThrow(DENIED);
      });
    }
    for (const id of [U.omar.id, U.reem.id, OBSERVER.id]) {
      await expect(
        app.as(id, DEMO.org, (q) => q("insert into retro_note (id, org_id, project_id, retrospective_id, list, body) values (app.uuidv7(), $1, $2, $3, 'helped', 'A note')", [DEMO.org, WG.project, WG.retrospective])),
      ).rejects.toThrow(DENIED);
    }
    await app.as(U.yousef.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const [sprint] = await q("insert into sprint (id, org_id, project_id, starts_on, ends_on) values (app.uuidv7(), $1, $2, '2027-03-28', '2027-04-08') returning number, state, created_by", [DEMO.org, WG.project]);
      expect(sprint).toEqual({ number: 6, state: 'planned', created_by: U.yousef.id });
      // A team lead who is a team member keeps releases to the managers, and changes no plan row directly.
      await expect(q('insert into release (id, org_id, project_id, number, created_by) values (app.uuidv7(), $1, $2, 9, app.user_id())', [DEMO.org, WG.project])).rejects.toThrow(DENIED);
      expect(await q('update plan_task set estimate = 8 where id = $1 returning id', [I.reorder])).toEqual([]);
    });
  });

  it('a sprint starts, closes and is cancelled only through its own steps, and a release is delivered only through its own', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await expect(q("update sprint set state = 'closed' where id = $1", [S.s4])).rejects.toThrow(DENIED);
      await expect(q('update sprint set planned_points = 99 where id = $1', [S.s4])).rejects.toThrow(DENIED);
      await expect(q("update release set delivered_on = '2027-04-08' where id = $1", [WG.releases.r1])).rejects.toThrow(DENIED);
      await expect(
        q("insert into release (id, org_id, project_id, number, delivered_on, delivered_by, delivered_at, created_by) values (app.uuidv7(), $1, $2, 9, '2027-04-08', app.user_id(), now(), app.user_id())", [DEMO.org, WG.project]),
      ).rejects.toThrow(/delivered through its own step/);
      await expect(
        q(
          "insert into sprint (id, org_id, project_id, starts_on, ends_on, state, started_by, started_at, started_on, planned_items, planned_points, planned_unestimated) values (app.uuidv7(), $1, $2, '2027-03-28', '2027-04-08', 'active', app.user_id(), now(), '2027-03-28', 0, 0, 0)",
          [DEMO.org, WG.project],
        ),
      ).rejects.toThrow(/starts planned/);
    });
  });

  it('item history, answers, shares and stand-up answers are written only by the database; a backlog item’s place only by ordering', async () => {
    for (const [, id] of EVERYONE) {
      await app.as(id, DEMO.org, async (raw) => {
        const q = guarded(raw);
        await expect(q("insert into item_state (id, org_id, project_id, task_id, on_day, in_backlog, kind, status) values (app.uuidv7(), $1, $2, $3, $4, true, 'story', 'done')", [DEMO.org, WG.project, I.pay, TODAY])).rejects.toThrow(DENIED);
        await expect(
          q("insert into item_acceptance (id, org_id, project_id, task_id, outcome, product_owner_id, recorded_by, evidence, on_day) values (app.uuidv7(), $1, $2, $3, 'accepted', $4, app.user_id(), 'in_app', $5)", [DEMO.org, WG.project, I.pay, P.reem, TODAY]),
        ).rejects.toThrow(DENIED);
        await expect(q("insert into backlog_share (id, org_id, project_id, party_id, subject, task_id, shared_by) values (app.uuidv7(), $1, $2, $3, 'item', $4, app.user_id())", [DEMO.org, WG.project, WG.partyClient, I.hours])).rejects.toThrow(DENIED);
        await expect(q('insert into standup_answer (id, org_id, project_id, sprint_id, person_id, on_day, recorded_by, as_told) values (app.uuidv7(), $1, $2, $3, $4, $5, app.user_id(), false)', [DEMO.org, WG.project, S.s4, P.dana, TODAY])).rejects.toThrow(DENIED);
        await expect(q("update plan_task set backlog_rank = '0' where id = $1", [I.pay])).rejects.toThrow(DENIED);
        await expect(q("update item_state set status = 'done' where task_id = $1", [I.pay])).rejects.toThrow(DENIED);
        await expect(q('delete from item_acceptance')).rejects.toThrow(DENIED);
        await expect(q("update standup_answer set today_line = 'Changed.'")).rejects.toThrow(DENIED);
      });
    }
  });

  it('item history and the product owner’s answers are only added to, even by the table’s owner', async () => {
    for (const sql of ["update item_state set status = 'done' where task_id = $1", 'delete from item_acceptance where task_id = $1']) {
      await owner.query('begin');
      try {
        await expect(owner.query(sql, [sql.startsWith('update') ? I.hours : I.search])).rejects.toThrow(/only added/);
      } finally {
        await owner.query('rollback');
      }
    }
  });

  it('feedback and notes become something only through their own steps; a note is added as its author’s, whoever claims otherwise', async () => {
    await app.as(U.yousef.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await expect(
        q("insert into review_feedback (id, org_id, project_id, review_id, line, became, became_task_id) values (app.uuidv7(), $1, $2, $3, 'A line', 'item', $4)", [DEMO.org, WG.project, WG.review, I.pay]),
      ).rejects.toThrow(/through its own step/);
      const [note] = await q("insert into retro_note (id, org_id, project_id, retrospective_id, list, body) values (app.uuidv7(), $1, $2, $3, 'helped', 'Short stand-ups.') returning id", [DEMO.org, WG.project, WG.retrospective]);
      expect((await q('select app.my_retro_notes($1) as id', [WG.retrospective])).map((r) => r.id)).toContain(note!.id);
      await expect(q('update retro_note set became_task_id = $2 where id = $1', [note!.id, I.pay])).rejects.toThrow(DENIED);
    });
  });
});

describe('the backlog (section 6)', () => {
  const save = (q: Query, kind: string, name: string, parent: string | null, task: string | null = null, v: number | null = null) =>
    q("select task_id, version from app.save_backlog_item($1, $2, $3, $4, $5, $6, '[]', $7)", [WG.project, task, v, kind, name, parent, TODAY]);
  const rank = async (q: Query, id: string) => (await q('select backlog_rank from plan_task where id = $1', [id]))[0]!.backlog_rank as string;

  it('a team member adds a bug at the foot of the backlog, and nothing else; the team lead adds a story at the top of what is not in a sprint', async () => {
    await app.as(U.lina.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const bug = (await save(q, 'bug', 'The search forgets the last query', WG.epics.ordering))[0]!.task_id as string;
      expect(await rank(q, bug)).toBe((await q('select max(backlog_rank) as r from plan_task where project_id = $1', [WG.project]))[0]!.r);
      await expect(save(q, 'story', 'A story of Lina’s', WG.epics.ordering)).rejects.toThrow(/a team member adds a bug/);
      await expect(save(q, 'bug', 'Renamed', WG.epics.ordering, I.bug, await version(q, 'plan_task', I.bug))).rejects.toThrow(/change items/);
      await actAs(q, U.yousef.id);
      const story = (await save(q, 'story', 'Remind the patient when a refill is due', WG.epics.ordering))[0]!.task_id as string;
      const first = (await q('select min(backlog_rank) as r from plan_task where project_id = $1 and sprint_id is null and id <> $2', [WG.project, story]))[0]!.r as string;
      const below = (await q('select max(backlog_rank) as r from plan_task where project_id = $1 and backlog_rank < $2 and id <> $3', [WG.project, first, story]))[0]!.r as string;
      const mine = await rank(q, story);
      expect(mine < first && mine > below).toBe(true);
      await actAs(q, U.reem.id);
      await expect(save(q, 'story', 'Ours', WG.epics.ordering)).rejects.toThrow(/project not found/);
    });
  });

  it('only the managers and the team lead estimate and plan sprints; estimates are points from 0 to 100 with one decimal', async () => {
    await app.as(U.yousef.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const estimate = async (task: string, points: number | null) => q('select app.estimate_item($1, $2, $3)', [task, await version(q, 'plan_task', task), points]);
      await expect(estimate(I.pipeline, 2.25)).rejects.toThrow(/badEstimate/);
      await expect(estimate(I.pipeline, 101)).rejects.toThrow(/badEstimate/);
      await estimate(I.pipeline, 0.5);
      await expect(estimate(WG.epics.ordering, 3)).rejects.toThrow(/notAnItem/);
      const plan = async (task: string, sprint: string | null) => q('select app.plan_item($1, $2, $3)', [task, await version(q, 'plan_task', task), sprint]);
      await expect(plan(I.pipeline, S.s3)).rejects.toThrow(/sprintNotOpen/);
      await expect(plan(I.search, S.s5)).rejects.toThrow(/sprintNotOpen/);
      await plan(I.pipeline, S.s5);
      await actAs(q, U.lina.id);
      await expect(estimate(I.bug, 3)).rejects.toThrow(/only the managers and the team lead estimate/);
      await expect(plan(I.bug, null)).rejects.toThrow(/only the managers and the team lead plan/);
    });
  });

  it('the team lead and the project manager order the backlog; a team member, the sponsor and the client may not', async () => {
    await app.as(U.yousef.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const before = Object.fromEntries((await q('select id, backlog_rank from plan_task where project_id = $1 and backlog_rank is not null', [WG.project])).map((r) => [r.id, r.backlog_rank]));
      await q('select app.order_backlog($1, $2)', [WG.project, [I.pay, I.hours]]);
      expect([await rank(q, I.pay), await rank(q, I.hours)]).toEqual([before[I.hours], before[I.pay]].sort());
      for (const id of Object.keys(before).filter((x) => x !== I.pay && x !== I.hours)) expect(await rank(q, id)).toBe(before[id]);
      await expect(q('select app.order_backlog($1, $2)', [WG.project, [I.pay, I.pay]])).rejects.toThrow(/each item once/);
      await expect(q('select app.order_backlog($1, $2)', [WG.project, [I.pay, WG.epics.ordering]])).rejects.toThrow(/item not found/);
      await actAs(q, U.layla.id);
      await q('select app.order_backlog($1, $2)', [WG.project, [I.hours, I.pay]]);
      for (const id of [U.lina.id, U.omar.id]) {
        await actAs(q, id);
        await expect(q('select app.order_backlog($1, $2)', [WG.project, [I.pay, I.hours]])).rejects.toThrow(/only the managers, the team lead and the product owner/);
      }
      await actAs(q, U.reem.id);
      await expect(q('select app.order_backlog($1, $2)', [WG.project, [I.pay, I.reorder]])).rejects.toThrow(/project not found/);
    });
  });

  it('epics, stories and bugs exist only where the work runs in sprints (plan_task_kind_3f)', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const insert = (project: string, kind: string, parent: string | null, duration = 1) =>
        q('insert into plan_task (id, org_id, project_id, parent_id, position, name, duration, kind, created_by) values (app.uuidv7(), $1, $2, $3, 99999, $4, $5, $6, app.user_id())', [
          DEMO.org, project, parent, `A ${kind}`, duration, kind,
        ]);
      await expect(insert(DEMO.project, 'story', null)).rejects.toThrow(/plan_task_kind_3f/);
      await expect(insert(WG.project, 'story', WG.tasks.discovery)).rejects.toThrow(/plan_task_kind_3f/);
      await expect(insert(WG.project, 'story', null)).rejects.toThrow(/plan_task_kind_3f/);
      await expect(insert(WG.project, 'epic', null)).rejects.toThrow(/plan_task_kind_3f/);
      await expect(insert(WG.project, 'epic', WG.tasks.rollout)).rejects.toThrow(/plan_task_kind_3f/);
      await expect(insert(WG.project, 'story', WG.epics.ordering, 0)).rejects.toThrow(/plan_task_kind_3f/);
      await insert(WG.project, 'story', WG.epics.ordering);
      await expect(q('update plan_task set in_sprints = true, planned_sprints = 2 where id = $1', [WG.tasks.discovery])).rejects.toThrow(/phaseNotEmpty/);
      await expect(q('update plan_task set estimate = 3 where id = $1', [WG.tasks.agree])).rejects.toThrow(/notAnItem/);
      await expect(q('update plan_task set sprint_id = $2 where id = $1', [WG.tasks.train, S.s5])).rejects.toThrow(/notAnItem/);
      await expect(q('update plan_task set duration = 1 where id = $1', [WG.tasks.firstRelease])).rejects.toThrow(/releaseMilestone/);
      // A manager’s direct edit of an item keeps its sprint rule: nothing joins or leaves a closed sprint.
      await expect(q('update plan_task set sprint_id = null where id = $1', [I.search])).rejects.toThrow(/sprintNotOpen/);
      await expect(q('update plan_task set sprint_id = $2 where id = $1', [I.pipeline, S.s3])).rejects.toThrow(/sprintNotOpen/);
    });
  });
});

describe('sprints and the board (sections 7 and 9)', () => {
  const choices = (map: Record<string, string>) => JSON.stringify(map);

  it('one sprint is active at a time, sprints never overlap, and a sprint keeps its days once started', async () => {
    await app.as(U.yousef.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await expect(q("select app.start_sprint($1, $2, '2027-03-14')", [S.s5, await version(q, 'sprint', S.s5)])).rejects.toThrow(/anotherActive/);
      await expect(q("insert into sprint (id, org_id, project_id, starts_on, ends_on) values (app.uuidv7(), $1, $2, '2027-03-21', '2027-04-01')", [DEMO.org, WG.project])).rejects.toThrow(/sprintsOverlap/);
      await expect(q("update sprint set ends_on = '2027-03-15' where id = $1", [S.s4])).rejects.toThrow(/sprintDatesFixed/);
      await q("update sprint set ends_on = '2027-03-24' where id = $1", [S.s5]);
      expect(await q('delete from sprint where id = $1 returning id', [S.s4])).toEqual([]);
      expect(await q('delete from sprint where id = $1 returning id', [S.s5])).toEqual([{ id: S.s5 }]);
    });
  });

  it('the team lead closes the sprint on or after its last day: each unfinished item goes on as chosen, and what was done is recorded', async () => {
    await app.as(U.yousef.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const close = async (map: Record<string, string>, on = '2027-03-11') => q('select app.close_sprint($1, $2, $3, $4, $5)', [S.s4, await version(q, 'sprint', S.s4), choices(map), S.s5, on]);
      const all = { [I.branch]: 'next', [I.approve]: 'next', [I.hours]: 'backlog' };
      await expect(close(all, TODAY)).rejects.toThrow(/notEnded/);
      await expect(close({ [I.branch]: 'next' })).rejects.toThrow(/choicesDontMatch/);
      await expect(close({ ...all, [I.approve]: 'later' })).rejects.toThrow(/choicesDontMatch/);
      await actAs(q, U.lina.id);
      await expect(close(all)).rejects.toThrow(/only the managers and the team lead close/);
      await actAs(q, U.yousef.id);
      await close(all);
      expect((await q('select state, done_items, done_points, done_unestimated, closed_on from sprint where id = $1', [S.s4]))[0]).toEqual({
        state: 'closed', done_items: 4, done_points: '12.0', done_unestimated: 0, closed_on: date('2027-03-11'),
      });
      const where = async (id: string) => (await q('select sprint_id from plan_task where id = $1', [id]))[0]!.sprint_id;
      expect([await where(I.branch), await where(I.approve), await where(I.hours), await where(I.pay)]).toEqual([S.s5, S.s5, null, S.s4]);
      expect(await q('select cause, sprint_id, on_day from item_state where task_id = $1 order by at desc limit 1', [I.branch])).toEqual([{ cause: 'close', sprint_id: S.s5, on_day: date('2027-03-11') }]);
      await expect(q('select app.plan_item($1, $2, null)', [I.pay, await version(q, 'plan_task', I.pay)])).rejects.toThrow(/sprintNotOpen/);
    });
  });

  it('an item returned after its sprint closed leaves that sprint for the backlog in the same change, marked as returned in its history; the sprint keeps what its close recorded', async () => {
    await app.as(U.yousef.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      // An item returned while its sprint runs stays in it, back in progress.
      await actAs(q, U.reem.id);
      await q("select app.accept_item($1, 'returned', 'Still slow on the old phones.', '2027-03-10')", [I.ready]);
      await actAs(q, U.yousef.id);
      expect((await q('select sprint_id, status from plan_task where id = $1', [I.ready]))[0]).toEqual({ sprint_id: S.s4, status: 'in_progress' });
      await q("select app.close_sprint($1, $2, $3, $4, '2027-03-11')", [
        S.s4, await version(q, 'sprint', S.s4), choices({ [I.branch]: 'next', [I.approve]: 'next', [I.hours]: 'next', [I.ready]: 'next' }), S.s5,
      ]);
      const recorded = (await q('select state, done_items, done_points from sprint where id = $1', [S.s4]))[0];
      // Reem Khatib returns the payment, done in Sprint 4, after the close: the review and the close sheet invite it.
      await actAs(q, U.reem.id);
      await q("select app.accept_item($1, 'returned', 'Does not show the dose.', '2027-03-11')", [I.pay]);
      await actAs(q, U.yousef.id);
      expect((await q('select sprint_id, status, backlog_rank is not null as in_backlog, c.preset from plan_task t join board_column c on c.id = t.board_column_id where t.id = $1', [I.pay]))[0]).toEqual({
        sprint_id: null, status: 'in_progress', in_backlog: true, preset: 'in_progress',
      });
      // One change of its history: out of the sprint and back in progress together, with its own cause.
      expect(await q('select cause, sprint_id, status, on_day from item_state where task_id = $1 order by at desc, id desc limit 2', [I.pay])).toEqual([
        { cause: 'return', sprint_id: null, status: 'in_progress', on_day: date('2027-03-11') },
        { cause: 'change', sprint_id: S.s4, status: 'done', on_day: date('2027-03-08') },
      ]);
      expect((await q('select state, done_items, done_points from sprint where id = $1', [S.s4]))[0]).toEqual(recorded);
      // The team lead plans it into Sprint 5 like any item of the backlog.
      await q('select app.plan_item($1, $2, $3)', [I.pay, await version(q, 'plan_task', I.pay), S.s5]);
      expect((await q('select sprint_id from plan_task where id = $1', [I.pay]))[0]!.sprint_id).toBe(S.s5);
    });
  });

  it('an item moved out of Done in a closed sprint leaves it for the backlog, and the team lead plans an unfinished item out of a closed sprint', async () => {
    await app.as(U.yousef.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const col = async (preset: string) => (await q('select id from board_column where project_id = $1 and preset = $2', [WG.project, preset]))[0]!.id as string;
      // The search, done in closed Sprint 3, is moved back to In progress.
      await q('select * from app.move_item($1, $2, $3)', [I.search, await col('in_progress'), await version(q, 'plan_task', I.search)]);
      expect((await q('select sprint_id, status from plan_task where id = $1', [I.search]))[0]).toEqual({ sprint_id: null, status: 'in_progress' });
      expect((await q('select done_items from sprint where id = $1', [S.s3]))[0]!.done_items).toBe(1);
    });
    // An unfinished item left in a closed sprint before this rule (written here with the item's trigger
    // set aside) is planned out of it by the team lead; a done item of a closed sprint is not.
    await owner.query('begin');
    try {
      await owner.query('alter table plan_task disable trigger plan_task_backlog');
      await owner.query("update plan_task set status = 'in_progress', percent_complete = 50, board_column_id = (select id from board_column where project_id = $2 and preset = 'in_progress') where id = $1", [I.search, WG.project]);
      await owner.query('alter table plan_task enable trigger plan_task_backlog');
      await owner.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true), set_config('app.today', '2027-03-10', true)", [U.yousef.id, DEMO.org]);
      const v = async (id: string) => Number((await owner.query('select version from plan_task where id = $1', [id])).rows[0].version);
      expect((await owner.query('select sprint_id from plan_task where id = $1', [I.search])).rows[0].sprint_id).toBe(S.s3);
      await owner.query('select app.plan_item($1, $2, $3)', [I.search, await v(I.search), S.s5]);
      expect((await owner.query('select sprint_id from plan_task where id = $1', [I.search])).rows[0].sprint_id).toBe(S.s5);
    } finally {
      await owner.query('rollback');
    }
  });

  it('a sprint with nothing after it sends its unfinished items back to the backlog only', async () => {
    await app.as(U.yousef.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await q('delete from sprint where id = $1', [S.s5]);
      await expect(
        q("select app.close_sprint($1, $2, $3, null, '2027-03-11')", [S.s4, await version(q, 'sprint', S.s4), choices({ [I.branch]: 'next', [I.approve]: 'backlog', [I.hours]: 'backlog' })]),
      ).rejects.toThrow(/noNextSprint/);
    });
  });

  it('unfinished items go to the sprint the person was shown and to no other: once it is cancelled, the close is refused and nothing moves', async () => {
    await app.as(U.yousef.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const s6 = (await q("insert into sprint (id, org_id, project_id, starts_on, ends_on) values (app.uuidv7(), $1, $2, '2027-03-28', '2027-04-08') returning id", [DEMO.org, WG.project]))[0]!.id;
      const close = async (next: unknown) =>
        q("select app.close_sprint($1, $2, $3, $4, '2027-03-11')", [S.s4, await version(q, 'sprint', S.s4), choices({ [I.branch]: 'next', [I.approve]: 'backlog', [I.hours]: 'backlog' }), next]);
      await actAs(q, U.layla.id);
      await q("select app.cancel_sprint($1, $2, 'The branches are closed that fortnight.', '2027-03-10')", [S.s5, await version(q, 'sprint', S.s5)]);
      await actAs(q, U.yousef.id);
      await expect(close(S.s5)).rejects.toThrow(/version_conflict/);
      // Nor is a sprint that is over, or running, somewhere for work to go next.
      await expect(close(S.s3)).rejects.toThrow(/version_conflict/);
      await expect(close(S.s4)).rejects.toThrow(/version_conflict/);
      expect((await q('select sprint_id from plan_task where id = $1', [I.branch]))[0]!.sprint_id).toBe(S.s4);
      await close(s6);
      expect((await q('select sprint_id from plan_task where id = $1', [I.branch]))[0]!.sprint_id).toBe(s6);
    });
  });

  it('only the project manager cancels a sprint, with a reason; its items go back to the backlog', async () => {
    await app.as(U.yousef.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await expect(q("select app.cancel_sprint($1, $2, 'The goal no longer makes sense.', $3)", [S.s4, await version(q, 'sprint', S.s4), TODAY])).rejects.toThrow(/only the project manager cancels/);
      await actAs(q, U.layla.id);
      await expect(q("select app.cancel_sprint($1, $2, ' ', $3)", [S.s4, await version(q, 'sprint', S.s4), TODAY])).rejects.toThrow(/with its reason/);
      await q("select app.cancel_sprint($1, $2, 'The goal no longer makes sense.', $3)", [S.s4, await version(q, 'sprint', S.s4), TODAY]);
      expect(await count(q, 'select count(*) as n from plan_task where sprint_id = $1', [S.s4])).toBe(0);
      expect((await q('select state from sprint where id = $1', [S.s4]))[0]!.state).toBe('cancelled');
      // A cancelled sprint takes no days (decision E50), so another may have them.
      expect(await q('insert into sprint (id, org_id, project_id, starts_on, ends_on) select app.uuidv7(), org_id, project_id, starts_on, ends_on from sprint where id = $1 returning state', [S.s4])).toEqual([{ state: 'planned' }]);
    });
  });

  it('a team member moves their own items, the team lead any; a limit is never refused, and the column says how many it holds', async () => {
    await app.as(U.lina.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const col = async (preset: string) => (await q('select id from board_column where project_id = $1 and preset = $2', [WG.project, preset]))[0]!.id as string;
      const move = async (task: string, preset: string) => (await q('select * from app.move_item($1, $2, $3)', [task, await col(preset), await version(q, 'plan_task', task)]))[0]!;
      expect(await move(I.bug, 'in_review')).toMatchObject({ in_column: 2, item_limit: 3 });
      // It went to done in one step, so nothing of it was ever said to be done before.
      expect((await q('select status, percent_complete from plan_task where id = $1', [I.bug]))[0]).toEqual({ status: 'in_progress', percent_complete: 1 });
      await expect(move(I.branch, 'in_review')).rejects.toThrow(/their own items/);
      await actAs(q, U.yousef.id);
      expect(await move(I.branch, 'in_review')).toMatchObject({ in_column: 3, item_limit: 3 });
      expect(await move(I.hours, 'in_review')).toMatchObject({ in_column: 4, item_limit: 3 });
      expect((await move(I.hours, 'done')).in_column).toBe(5);
      expect((await q('select status, percent_complete from plan_task where id = $1', [I.hours]))[0]).toEqual({ status: 'done', percent_complete: 100 });
      // A change of progress moves the item on the board.
      await actAs(q, U.layla.id);
      await q("select app.update_task_progress($1, $2, 'not_started', null)", [I.hours, await version(q, 'plan_task', I.hours)]);
      expect((await q('select c.preset from plan_task t join board_column c on c.id = t.board_column_id where t.id = $1', [I.hours]))[0]!.preset).toBe('to_do');
      await actAs(q, U.omar.id);
      await expect(move(I.reorder, 'to_do')).rejects.toThrow(/their own items/);
    });
  });

  it('the board keeps its shape: 2 to 8 columns, the first not started and the last done; a column holding items keeps its category', async () => {
    await app.as(U.yousef.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await expect(q("update board_column set category = 'done' where project_id = $1 and preset = 'in_review'", [WG.project])).rejects.toThrow(/columnHoldsItems/);
      await expect(q("delete from board_column where project_id = $1 and preset = 'to_do'", [WG.project])).rejects.toThrow(/foreign key/);
      await q("insert into board_column (id, org_id, project_id, position, name, category) values (app.uuidv7(), $1, $2, 10, 'Shipped', 'in_progress')", [DEMO.org, WG.project]);
      await expect(q('set constraints all immediate')).rejects.toThrow(/boardShape/);
    });
  });
});

describe('releases tied to milestones (section 8)', () => {
  it('only the project manager marks a release delivered, which is step 3a’s delivery of its milestone; the client accepts it there', async () => {
    await app.as(U.hana.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const deliver = async (release: string) =>
        (await q("select * from app.mark_release_delivered($1, $2, '2027-04-08', null, '2027-04-22')", [release, await version(q, 'release', release)]))[0]!;
      await expect(deliver(WG.releases.r1)).rejects.toThrow(/only the project manager delivers/);
      await actAs(q, U.layla.id);
      const acceptance = (await deliver(WG.releases.r1)).acceptance_id as string;
      expect((await q('select task_id, party_id, status, delivered_on, review_due from acceptance where id = $1', [acceptance]))[0]).toEqual({
        task_id: WG.tasks.firstRelease, party_id: WG.partyClient, status: 'delivered', delivered_on: date('2027-04-08'), review_due: date('2027-04-22'),
      });
      await expect(deliver(WG.releases.r1)).rejects.toThrow(/alreadyDelivered/);
      await q('select app.share_acceptance($1, 1)', [acceptance]);
      await actAs(q, U.reem.id);
      expect((await q('select id from app.my_party_acceptances($1)', [WG.project])).map((r) => r.id)).toEqual([acceptance]);
      await q("select app.answer_acceptance($1, 2, true, null, '2027-04-12')", [acceptance]);
      await actAs(q, U.layla.id);
      expect((await q('select status, evidence from acceptance where id = $1', [acceptance]))[0]).toEqual({ status: 'accepted', evidence: 'in_app' });
      // The status evidence counts the milestone accepted at once.
      const evidence = (await q("select evidence from app.status_evidence($1, '2027-04-12')", [WG.project]))[0]!.evidence as { acceptances: { taskId: string; status: string }[] };
      expect(evidence.acceptances).toContainEqual(expect.objectContaining({ taskId: WG.tasks.firstRelease, status: 'accepted' }));
      // A milestone delivered on its own is not delivered again by its release.
      await q("insert into acceptance (id, org_id, project_id, task_id, party_id, delivered_on, recorded_by) values (app.uuidv7(), $1, $2, $3, $4, '2027-06-03', app.user_id())", [
        DEMO.org, WG.project, WG.tasks.fullRelease, WG.partyClient,
      ]);
      await expect(deliver(WG.releases.r2)).rejects.toThrow(/milestoneDelivered/);
    });
  });

  it('a baseline keeps each release’s planned date as the releases give it', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const [b] = await q(`insert into plan_baseline (id, org_id, project_id, saved_by, tasks, releases) values (app.uuidv7(), $1, $2, app.user_id(), '{}', '{"x": "2030-01-01"}') returning releases`, [
        DEMO.org, WG.project,
      ]);
      expect(b!.releases).toEqual({ [WG.releases.r1]: '2027-04-08', [WG.releases.r2]: '2027-06-03' });
    });
  });
});

describe('the client in agile work (section 13, decision D11)', () => {
  const sharedNames = (q: Query) => q('select name from app.shared_backlog($1) order by place', [WG.project]).then((r) => r.map((x) => x.name as string));

  it('Reem Khatib, the client’s product owner, reads Release 1’s items, in order, with their estimates, and nothing else', async () => {
    await app.as(U.reem.id, DEMO.org, async (q) => {
      const rows = await q('select * from app.shared_backlog($1) order by place', [WG.project]);
      expect(rows.map((r) => r.name).sort()).toEqual(
        ['Choose a branch for pick-up', 'Pay on pick-up or online', 'Pharmacist approves or queries a refill', 'Reorder a refill from the prescription history',
          'Search the prescription history', 'See when a refill is ready', 'The refill list shows expired prescriptions'].sort(),
      );
      expect(rows.map((r) => r.place)).toEqual([1, 2, 3, 4, 5, 6, 7]);
      const search = rows.find((r) => r.name === 'Search the prescription history')!;
      expect(search).toMatchObject({ kind: 'story', category: 'done', sprint_number: 3, release_number: 1, answer: 'accepted', estimate: '5.0', owners: ['Tariq Habib'] });
      expect(rows.find((r) => r.name === 'Pharmacist approves or queries a refill')).toMatchObject({ sprint_number: 4, sprint_goal: 'Patients find and reorder their refills.' });
      expect(Object.keys(search).sort()).toEqual([
        'answer', 'answer_reason', 'answered_at', 'category', 'criteria', 'estimate', 'id', 'kind', 'name', 'owners', 'place', 'release_name', 'release_number',
        'sprint_ends_on', 'sprint_goal', 'sprint_name', 'sprint_number', 'sprint_starts_on',
      ]);
      expect(await q('select number, items, items_done, points, points_done, unestimated, milestone_due from app.shared_releases($1)', [WG.project])).toEqual([
        { number: 1, items: 7, items_done: 5, points: '25.0', points_done: '17.0', unestimated: 0, milestone_due: date('2027-04-29') },
      ]);
      expect(await q('select definition_of_done, estimates from app.shared_setup($1)', [WG.project])).toEqual([{ definition_of_done: DEFINITION_OF_DONE, estimates: 'points' }]);
      // A direct read of anything else of the team's gives nothing.
      for (const table of ['plan_task', 'sprint', 'release', 'board_column', 'item_state', 'standup_answer', 'sprint_review', 'review_feedback', 'retrospective', 'retro_note', 'task_comment', 'change_request']) {
        expect([table, await count(q, `select count(*) as n from ${table} where project_id = $1`, [WG.project])]).toEqual([table, 0]);
      }
      expect(await q('select * from app.standup_summary($1, $2)', [S.s4, TODAY])).toEqual([]);
    });
  });

  it('a vendor’s representative reads only the items shared with their party, without estimates; the team reads no shared view', async () => {
    await app.as(U.rami.id, DEMO.org, async (q) => {
      expect(await q('select name, estimate from app.shared_backlog($1)', [WG.project])).toEqual([{ name: 'Set up the build pipeline', estimate: null }]);
      expect(await q('select * from app.shared_releases($1)', [WG.project])).toEqual([]);
      expect(await q('select * from app.shared_setup($1)', [WG.project])).toEqual([]);
    });
    for (const id of [U.layla.id, U.yousef.id, U.omar.id, OBSERVER.id, U.faris.id]) {
      await app.as(id, DEMO.org, async (q) => expect(await q('select * from app.shared_backlog($1)', [WG.project])).toEqual([]));
    }
  });

  it('the client’s product owner orders the shared items among their own places, and an item not shared never moves', async () => {
    await app.as(U.reem.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const before = await sharedNames(q);
      const ids = (await q('select id from app.shared_backlog($1) order by place', [WG.project])).map((r) => r.id as string);
      await q('select app.order_shared($1, $2)', [WG.project, [...ids].reverse()]);
      expect(await sharedNames(q)).toEqual([...before].reverse());
      await expect(q('select app.order_shared($1, $2)', [WG.project, [I.pipeline, I.pay]])).rejects.toThrow(/item not found/);
      await expect(q('select app.order_shared($1, $2)', [WG.project, [I.hours, I.pay]])).rejects.toThrow(/item not found/);
      // The items not shared keep their places in the project manager's backlog.
      const stored = Object.fromEntries((await owner.query('select id, backlog_rank from plan_task where id = any($1)', [[I.pipeline, I.hours]])).rows.map((r) => [r.id, r.backlog_rank]));
      await actAs(q, U.layla.id);
      const after = Object.fromEntries((await q('select id, backlog_rank from plan_task where id = any($1)', [[I.pipeline, I.hours]])).map((r) => [r.id, r.backlog_rank]));
      expect(after).toEqual(stored);
      await actAs(q, U.maha.id);
      expect(await q("select actor_user_id, details from audit_event where action = 'backlog.order_shared' and project_id = $1", [WG.project])).toEqual([
        { actor_user_id: U.reem.id, details: { count: 7 } },
      ]);
      await actAs(q, U.rami.id);
      await expect(q('select app.order_shared($1, $2)', [WG.project, [I.pipeline]])).rejects.toThrow(/product owner orders/);
    });
  });

  it('the product owner accepts a done item and returns one with a reason, which moves it back in progress; nobody else answers while a product owner is named', async () => {
    await app.as(U.reem.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const answer = (task: string, outcome: string, reason: string | null = null) => q('select app.accept_item($1, $2, $3, $4) as id', [task, outcome, reason, '2027-03-11']);
      await answer(I.ready, 'accepted');
      await expect(answer(I.ready, 'accepted')).rejects.toThrow(/alreadyAccepted/);
      await expect(answer(I.approve, 'accepted')).rejects.toThrow(/notDone/);
      await expect(answer(I.pay, 'returned')).rejects.toThrow(/with its reason/);
      await answer(I.pay, 'returned', 'The card payment step is missing.');
      await expect(answer(I.hours, 'accepted')).rejects.toThrow(/item not found/);
      await actAs(q, U.layla.id);
      expect((await q('select t.status, c.preset from plan_task t join board_column c on c.id = t.board_column_id where t.id = $1', [I.pay]))[0]).toEqual({ status: 'in_progress', preset: 'in_progress' });
      expect(await q('select outcome, reason, evidence, recorded_by, product_owner_id from item_acceptance where task_id = $1', [I.pay])).toEqual([
        { outcome: 'returned', reason: 'The card payment step is missing.', evidence: 'in_app', recorded_by: U.reem.id, product_owner_id: P.reem },
      ]);
      for (const id of [U.layla.id, U.yousef.id, U.lina.id, U.omar.id]) {
        await actAs(q, id);
        await expect(answer(I.reorder, 'accepted')).rejects.toThrow(/only the product owner/);
      }
    });
  });

  it('whoever accepted an item takes that back within the hour, while it is the last answer; nobody else does, and it stays in the record of changes', async () => {
    await app.as(U.reem.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const accept = async (task: string) => (await q("select app.accept_item($1, 'accepted', null, $2) as id", [task, TODAY]))[0]!.id as string;
      const takeBack = (id: string) => q('select app.take_back_acceptance($1)', [id]);
      const id = await accept(I.ready);
      for (const other of [U.layla.id, U.yousef.id, U.omar.id]) {
        await actAs(q, other);
        await expect(takeBack(id)).rejects.toThrow(/answer not found/);
      }
      await actAs(q, U.reem.id);
      await expect(q('delete from item_acceptance where id = $1', [id])).rejects.toThrow();
      await takeBack(id);
      await expect(takeBack(id)).rejects.toThrow(/answer not found/);
      // It waits for an answer as before, and can be given one again.
      await accept(I.ready);
      const returned = (await q("select app.accept_item($1, 'returned', 'The card payment step is missing.', $2) as id", [I.pay, TODAY]))[0]!.id as string;
      await expect(takeBack(returned)).rejects.toThrow(/noLongerValid/);
      await actAs(q, U.maha.id);
      expect((await q("select subject_id, details->>'task' as task from audit_event where action = 'item_acceptance.taken_back'")).map((e) => [e.subject_id, e.task])).toEqual([[id, I.ready]]);
    });
  });

  it('a manager records the client’s product owner’s answer given aloud, with its evidence and the recorder’s name, never as the client’s tap', async () => {
    await app.as(U.hana.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const record = (evidence: string) => q('select app.record_item_acceptance($1, $2, null, $3, $4, $5, $6) as id', [I.reorder, 'accepted', evidence, 'Said while showing the reorder.', WG.review, '2027-03-11']);
      await expect(record('in_app')).rejects.toThrow(/unknownEvidence/);
      await record('said_in_review');
      expect(await q('select evidence, recorded_by, product_owner_id, review_id, note from item_acceptance where task_id = $1', [I.reorder])).toEqual([
        { evidence: 'said_in_review', recorded_by: U.hana.id, product_owner_id: P.reem, review_id: WG.review, note: 'Said while showing the reorder.' },
      ]);
      await actAs(q, U.yousef.id);
      await expect(record('email')).rejects.toThrow(/item not found/);
    });
  });

  it('when the client stays out of the sprints, the product owner is ours and the client reads no item and answers none', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await q("select app.set_agile_setup($1, (select version from agile_setup where project_id = $1), 2::smallint, 'points', 'our_side', $2, $3)", [WG.project, P.hana, P.yousef]);
      await expect(q("select app.share_backlog($1, $2, 'item', $3)", [WG.project, WG.partyClient, I.hours])).rejects.toThrow(/clientNotInSprints/);
      await actAs(q, U.reem.id);
      expect(await q('select * from app.shared_backlog($1)', [WG.project])).toEqual([]);
      await expect(q("select app.accept_item($1, 'accepted', null, $2)", [I.reorder, TODAY])).rejects.toThrow(/item not found/);
      await actAs(q, U.hana.id);
      await q("select app.accept_item($1, 'accepted', null, $2)", [I.reorder, TODAY]);
    });
  });

  it('only the project manager shares and stops sharing, with a client or vendor party', async () => {
    await app.as(U.hana.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await expect(q("select app.share_backlog($1, $2, 'item', $3)", [WG.project, WG.partyClient, I.hours])).rejects.toThrow(/only the project manager shares/);
      await expect(q('select app.unshare_backlog($1)', [WG.shares.release1])).rejects.toThrow(/only the project manager stops/);
      await actAs(q, U.layla.id);
      await expect(q("select app.share_backlog($1, $2, 'item', $3)", [WG.project, WG.partyUs, I.hours])).rejects.toThrow(/party not found/);
      await expect(q("select app.share_backlog($1, $2, 'epic', $3)", [WG.project, WG.partyClient, I.hours])).rejects.toThrow(/epic not found/);
      expect((await q("select app.share_backlog($1, $2, 'release', $3) as id", [WG.project, WG.partyClient, WG.releases.r1]))[0]!.id).toBe(WG.shares.release1);
      await q("select app.share_backlog($1, $2, 'epic', $3)", [WG.project, WG.partyClient, WG.epics.branchTools]);
      await q('select app.unshare_backlog($1)', [WG.shares.release1]);
      await actAs(q, U.reem.id);
      expect(await sharedNames(q)).toEqual(['Show each branch’s opening hours']);
    });
  });

  it('the client’s product owner asks for something new as a client request, sees its state, and the project manager adds it to the backlog, shared', async () => {
    await app.as(U.reem.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const ask = 'Show the pharmacist’s name on the refill.';
      const request = (await q('select app.client_request($1, $2, $3, null, null) as id', [WG.project, ask, TODAY]))[0]!.id as string;
      expect(await q('select number, request, state from app.my_requests($1)', [WG.project])).toEqual([{ number: 1, request: ask, state: 'looking' }]);
      expect(await count(q, 'select count(*) as n from change_request')).toBe(0);
      for (const id of [U.rami.id, U.lina.id, U.layla.id]) {
        await actAs(q, id);
        await expect(q("select app.client_request($1, 'More.', $2, null, null)", [WG.project, TODAY])).rejects.toThrow(/product owner asks/);
      }
      await actAs(q, U.layla.id);
      expect((await q('select origin, from_person_id, created_by from change_request where id = $1', [request]))[0]).toEqual({ origin: 'client', from_person_id: P.reem, created_by: U.reem.id });
      await expect(q('select app.request_to_backlog($1, $2)', [request, TODAY])).rejects.toThrow(/notInScope/);
      const [decision] = await q(
        `insert into decision (id, org_id, project_id, kind, question, change_request_id, options, raised_on, created_by)
         values (app.uuidv7(), $1, $2, 'request', 'Is it in scope?', $3, '[{"id": "in_scope", "label": "in_scope", "origin": "code", "consequence": null}]', $4, app.user_id()) returning id`,
        [DEMO.org, WG.project, request, TODAY],
      );
      await q("select app.decide_decision($1, 1, 'in_scope', 'Clause 3.1 covers it.', '{}', null, null, '{}', $2)", [decision!.id, TODAY]);
      // That it is part of the contract is told at once, with its day, and never why: the reason is in our own log.
      await actAs(q, U.reem.id);
      expect(await q('select number, request, received_on::text, state, answered_on::text, answered_at from app.my_requests($1)', [WG.project])).toEqual([
        { number: 1, request: ask, received_on: TODAY, state: 'in_scope', answered_on: TODAY, answered_at: expect.any(Date) },
      ]);
      await actAs(q, U.hana.id);
      await expect(q('select app.request_to_backlog($1, $2)', [request, TODAY])).rejects.toThrow(/only the project manager adds/);
      await actAs(q, U.layla.id);
      const item = (await q('select app.request_to_backlog($1, $2) as id', [request, TODAY]))[0]!.id as string;
      expect((await q('select kind, name from plan_task where id = $1', [item]))[0]).toEqual({ kind: 'story', name: ask });
      await expect(q('select app.request_to_backlog($1, $2)', [request, TODAY])).rejects.toThrow(/alreadyAdded/);
      await actAs(q, U.reem.id);
      expect(await q('select state from app.my_requests($1)', [WG.project])).toEqual([{ state: 'added' }]);
      expect(await sharedNames(q)).toContain(ask);
    });
  });
});

describe('the stand-up (section 10.1, decision D6)', () => {
  const answer = (q: Query, person: string, line: string | null, stuck: unknown[] = [], on = TODAY, over: number | null = null) =>
    q('select answer_id, version from app.answer_standup($1, $2, $3, $4, $5, $6)', [S.s4, person, line, JSON.stringify(stuck), on, over]);

  it('the summary counts the answers still to come and never names who has not answered, for anyone who reads it', async () => {
    const summary = await app.as(U.yousef.id, DEMO.org, async (q) => (await q('select * from app.standup_summary($1, $2)', [S.s4, TODAY]))[0]!);
    expect({ answered: summary.answered, expected: summary.expected, still_to_come: summary.still_to_come, stuck_items: summary.stuck_items }).toEqual({
      answered: 3, expected: 4, still_to_come: 1, stuck_items: 1,
    });
    const answers = summary.answers as { name: string; asTold: boolean; recordedBy: string }[];
    expect(answers[0]).toMatchObject({ name: 'Sami Odeh', asTold: true, recordedBy: 'Yousef Karim' });
    expect(answers.map((a) => a.name).sort()).toEqual(['Lina Farouk', 'Sami Odeh', 'Tariq Habib']);
    for (const [who, id] of EVERYONE) {
      const rows = await app.as(id, DEMO.org, (q) => q('select * from app.standup_summary($1, $2)', [S.s4, TODAY]));
      expect([who, rows.length]).toEqual([who, TEAM.includes(who) ? 1 : 0]);
      expect(JSON.stringify(rows)).not.toContain(P.dana);
      expect(JSON.stringify(rows)).not.toContain('Dana');
    }
    await app.as(U.yousef.id, DEMO.org, async (q) => {
      const counted = async () => (await q('select answered, expected, still_to_come from app.standup_summary($1, $2)', [S.s4, TODAY]))[0];
      // One that says nothing is no answer. That there is nothing today is one.
      const [first] = await answer(q, P.dana, null);
      expect(await counted()).toEqual({ answered: 3, expected: 4, still_to_come: 1 });
      await q('savepoint empty');
      await answer(q, P.dana, 'Nothing today', [], TODAY, first!.version as number);
      expect(await counted()).toEqual({ answered: 4, expected: 4, still_to_come: 0 });
      await q('rollback to savepoint empty');
      // So is how sure they are of something they hold.
      await q("select app.check_in($1, $2, 'likely', null, null, null, $3)", [I.ready, P.dana, TODAY]);
      expect(await counted()).toEqual({ answered: 4, expected: 4, still_to_come: 0 });
      expect(((await q('select answers from app.standup_summary($1, $2)', [S.s4, TODAY]))[0]!.answers as { version: number }[]).map((a) => a.version)).toEqual([1, 1, 1, 1]);
    });
  });

  it('a person answers their own, until the day ends; the team lead records one "as told" for someone, never over their own', async () => {
    await app.as(U.lina.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      expect((await answer(q, P.lina, 'The fix is on the old phones too.', [], TODAY, 1))[0]).toEqual({ answer_id: WG.answers.lina, version: 2 });
      // Over the answer as it was before, or as though there were none: somebody else's change would be lost unseen.
      for (const over of [1, null]) await expect(answer(q, P.lina, 'Old words.', [], TODAY, over)).rejects.toThrow(/version_conflict/);
      await expect(answer(q, P.dana, 'Dana’s day.')).rejects.toThrow(/answers their own stand-up/);
      await expect(answer(q, P.lina, null, [{ taskId: I.hours, line: 'Not mine.' }])).rejects.toThrow(/stuckNotTheirs/);
      await expect(answer(q, P.lina, null, [], '2027-03-12')).rejects.toThrow(/notASprintDay/);
      await actAs(q, U.yousef.id);
      await expect(answer(q, P.lina, 'Told.')).rejects.toThrow(/answeredByThem/);
      await expect(answer(q, P.hana, 'Told.')).rejects.toThrow(/notInSprint/);
      // The confidence of each item is a check-in, recorded for someone without an account, never for someone with one, and only
      // on a backlog item: the step-by-step work stays the managers' to record for others.
      await q("select app.check_in($1, $2, 'likely', null, null, null, $3)", [I.ready, P.dana, TODAY]);
      await expect(q("select app.check_in($1, $2, 'likely', null, null, null, $3)", [I.bug, P.lina, TODAY])).rejects.toThrow(/only the owner checks in/);
      await expect(q("select app.check_in($1, $2, 'likely', null, null, null, $3)", [WG.tasks.agree, P.dana, TODAY])).rejects.toThrow(/only the owner checks in/);
      await actAs(q, U.omar.id);
      await expect(answer(q, P.dana, 'Told.')).rejects.toThrow(/answers their own stand-up/);
    });
  });

  it('a vendor’s person on the team reads their own party’s answers and no one else’s', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      await q('insert into task_assignment (id, org_id, project_id, task_id, person_id) values (app.uuidv7(), $1, $2, $3, $4)', [DEMO.org, WG.project, I.pipeline, P.rami]);
      await q('select app.plan_item($1, $2, $3)', [I.pipeline, await version(q, 'plan_task', I.pipeline), S.s4]);
      await actAs(q, U.rami.id);
      const [mine] = await answer(q, P.rami, 'Pipeline images today.');
      expect((await q('select id from standup_answer')).map((r) => r.id)).toEqual([mine!.answer_id]);
      expect(await q('select * from app.standup_summary($1, $2)', [S.s4, TODAY])).toEqual([]);
    });
  });

  it('a stuck item becomes an issue owned by the team lead: a draft from the team lead, confirmed from a manager; the stuck line is not copied', async () => {
    await app.as(U.yousef.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const make = (task: string, of: string = WG.answers.sami!) => q("select app.stuck_to_issue($1, $2, 'Show each branch’s opening hours is held up', $3) as id", [of, task, TODAY]);
      await expect(make(I.approve)).rejects.toThrow(/notStuck/);
      const draft = (await make(I.hours))[0]!.id as string;
      const dana = (await answer(q, P.dana, null, [{ taskId: I.ready, line: 'The scanner is late.' }]))[0]!.answer_id as string;
      await actAs(q, U.layla.id);
      expect((await q('select state, origin, owner_person_id, kind, title from register_entry where id = $1', [draft]))[0]).toEqual({
        state: 'draft', origin: 'team', owner_person_id: P.yousef, kind: 'issue', title: 'Show each branch’s opening hours is held up',
      });
      // Once: which stuck item became which entry is kept, for those who can make one, and nobody writes it themselves.
      await expect(make(I.hours)).rejects.toThrow(/alreadyBecame/);
      const kept = [{ answer_id: WG.answers.sami, task_id: I.hours, entry_id: draft }];
      expect(await q('select answer_id, task_id, entry_id from standup_issue')).toEqual(kept);
      await expect(q('delete from standup_issue')).rejects.toThrow(/permission denied/);
      const confirmed = (await make(I.ready, dana))[0]!.id as string;
      expect((await q('select state, origin from register_entry where id = $1', [confirmed]))[0]).toEqual({ state: 'confirmed', origin: 'manager' });
      expect(await q('select relation from record_link where from_id = $1 and to_id = $2', [confirmed, I.ready])).toEqual([{ relation: 'affects' }]);
      expect(JSON.stringify(await q('select title, description, note, fields from register_entry where id in ($1, $2)', [draft, confirmed]))).not.toContain(TEAM_WORDS.samiStuck);
      await actAs(q, U.yousef.id);
      expect(await count(q, 'select count(*) as n from standup_issue')).toBe(2);
      for (const id of [U.lina.id, U.omar.id, U.reem.id, U.rami.id]) {
        await actAs(q, id);
        expect(await q('select * from standup_issue')).toEqual([]);
      }
      await actAs(q, U.lina.id);
      await expect(make(I.hours)).rejects.toThrow(/only the managers and the team lead/);
    });
  });

  it('an item that two of its owners call stuck on one day becomes one issue, and one more on a day after', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const make = (of: string, on: string) => q("select app.stuck_to_issue($1, $2, 'The opening hours are held up', $3) as id", [of, I.hours, on]);
      await q('insert into task_assignment (id, org_id, project_id, task_id, person_id) values (app.uuidv7(), $1, $2, $3, $4)', [DEMO.org, WG.project, I.hours, P.dana]);
      const said = async (on: string) => (await answer(q, P.dana, null, [{ taskId: I.hours, line: 'No hours yet.' }], on))[0]!.answer_id as string;
      const second = await said(TODAY);
      const first = (await make(WG.answers.sami!, TODAY))[0]!.id as string;
      await expect(guarded(q)("select app.stuck_to_issue($1, $2, 'Held up again', $3) as id", [second, I.hours, TODAY])).rejects.toThrow(/alreadyBecame/);
      const next = await said('2027-03-11');
      expect((await make(next, '2027-03-11'))[0]!.id).not.toBe(first);
    });
  });
});

describe('reviews and retrospectives (sections 10.2 and 10.3, decision E55)', () => {
  it('a note carries no name for anyone but its author, who alone changes or removes it', async () => {
    const mine = async (id: string) => app.as(id, DEMO.org, async (q) => (await q('select app.my_retro_notes($1) as id', [WG.retrospective])).map((r) => r.id as string).sort());
    expect(await mine(U.lina.id)).toEqual([WG.notes.heldBack]);
    expect(await mine(U.yousef.id)).toEqual([WG.notes.helped, WG.notes.tryNext].sort());
    for (const id of [U.layla.id, U.omar.id, U.reem.id, U.faris.id]) expect(await mine(id)).toEqual([]);
    await app.as(U.lina.id, DEMO.org, async (q) => {
      expect(await q("update retro_note set body = 'Waiting for test prescriptions.' where id = $1 returning id", [WG.notes.heldBack])).toEqual([{ id: WG.notes.heldBack }]);
      expect(await q("update retro_note set body = 'Changed.' where id = $1 returning id", [WG.notes.helped])).toEqual([]);
      expect(await q('delete from retro_note where id = $1 returning id', [WG.notes.helped])).toEqual([]);
      expect(await q('delete from retro_note where id = $1 returning id', [WG.notes.heldBack])).toEqual([{ id: WG.notes.heldBack }]);
    });
    // The audit trail, which owners and admins read, records no note.
    expect((await owner.query("select count(*)::int as n from audit_event where subject_type = 'retro_note'")).rows[0].n).toBe(0);
  });

  it('a "What we will try" note becomes a task in a sprint, and a note becomes a draft lesson, through the managers and the team lead', async () => {
    await app.as(U.yousef.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await expect(q('select app.note_to_task($1, $2, $3, $4)', [WG.notes.helped, S.s5, P.tariq, TODAY])).rejects.toThrow(/notATry/);
      await expect(q('select app.note_to_task($1, $2, $3, $4)', [WG.notes.tryNext, S.s3, P.tariq, TODAY])).rejects.toThrow(/sprintNotOpen/);
      const task = (await q('select app.note_to_task($1, $2, $3, $4) as id', [WG.notes.tryNext, S.s5, P.tariq, TODAY]))[0]!.id as string;
      expect((await q('select name, kind, sprint_id, parent_id from plan_task where id = $1', [task]))[0]).toEqual({ name: TEAM_WORDS.tryNext, kind: 'task', sprint_id: S.s5, parent_id: WG.tasks.build });
      expect((await q('select became_task_id from retro_note where id = $1', [WG.notes.tryNext]))[0]!.became_task_id).toBe(task);
      await expect(q('select app.note_to_lesson($1, $2)', [WG.notes.tryNext, TODAY])).rejects.toThrow(/alreadyBecame/);
      const lesson = (await q('select app.note_to_lesson($1, $2) as id', [WG.notes.heldBack, TODAY]))[0]!.id as string;
      await actAs(q, U.layla.id);
      expect((await q('select kind, state, origin, title from register_entry where id = $1', [lesson]))[0]).toEqual({ kind: 'lesson', state: 'draft', origin: 'team', title: TEAM_WORDS.heldBack });
      await actAs(q, U.lina.id);
      await expect(q('select app.note_to_lesson($1, $2)', [WG.notes.helped, TODAY])).rejects.toThrow(/only the managers and the team lead/);
    });
  });

  it('a review is read by the sponsor and recorded by the team lead; its feedback becomes a backlog item, or a request from the client through a manager', async () => {
    await app.as(U.omar.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      expect((await q('select line from review_feedback where review_id = $1', [WG.review])).map((r) => r.line)).toEqual(['Show the pharmacist’s name on the refill.']);
      expect(await q("select held_on from sprint_review where id = $1 and next_line = 'Payment next.'", [WG.review])).toHaveLength(1);
      await expect(q('select app.feedback_to_backlog($1, $2)', [WG.feedback, TODAY])).rejects.toThrow(/only the managers and the team lead/);
      await actAs(q, U.yousef.id);
      await expect(q('select app.feedback_to_request($1, $2)', [WG.feedback, WG.partyClient])).rejects.toThrow(/feedback not found/);
      await expect(q("insert into sprint_review (id, org_id, project_id, sprint_id, held_on) values (app.uuidv7(), $1, $2, $3, '2027-03-25')", [DEMO.org, WG.project, S.s5])).rejects.toThrow(/sprintNotHeld/);
      await expect(q("insert into sprint_review (id, org_id, project_id, sprint_id, held_on, people) values (app.uuidv7(), $1, $2, $3, '2027-03-11', $4)", [DEMO.org, WG.project, S.s4, [DEMO.people.salma]])).rejects.toThrow(/people of the project/);
      const [review] = await q("insert into sprint_review (id, org_id, project_id, sprint_id, held_on, people) values (app.uuidv7(), $1, $2, $3, '2027-03-11', $4) returning recorded_by", [DEMO.org, WG.project, S.s4, [P.reem]]);
      expect(review!.recorded_by).toBe(U.yousef.id);
      await actAs(q, U.layla.id);
      // The request itself is recorded as every request is (apps/server/src/decisions/requests.ts); the line keeps which it became, once.
      const record = async (origin = 'client', project: string = WG.project) =>
        (await q("insert into change_request (id, org_id, project_id, number, origin, request, received_on, created_by) values (app.uuidv7(), $1, $2, 1, $3, 'Show the pharmacist’s name.', '2027-02-25', app.user_id()) returning id", [DEMO.org, project, origin]))[0]!.id as string;
      const became = async () => (await q('select became, became_change_id from review_feedback where id = $1', [WG.feedback]))[0]!;
      // Never one of our own, one of another project Layla manages, or what is no request.
      for (const other of [await record('our_side'), await record('client', DEMO.project), WG.partyClient]) {
        await expect(q('select app.feedback_to_request($1, $2)', [WG.feedback, other])).rejects.toThrow(/request not found/);
      }
      expect(await became()).toEqual({ became: 'noted', became_change_id: null });
      const request = await record();
      await q('select app.feedback_to_request($1, $2)', [WG.feedback, request]);
      expect(await became()).toEqual({ became: 'request', became_change_id: request });
      await expect(q('select app.feedback_to_request($1, $2)', [WG.feedback, await record()])).rejects.toThrow(/alreadyBecame/);
      await expect(q('select app.feedback_to_backlog($1, $2)', [WG.feedback, TODAY])).rejects.toThrow(/alreadyBecame/);
    });
    await app.as(U.yousef.id, DEMO.org, async (q) => {
      const item = (await q('select app.feedback_to_backlog($1, $2) as id', [WG.feedback, TODAY]))[0]!.id as string;
      expect((await q('select kind, parent_id, sprint_id from plan_task where id = $1', [item]))[0]).toEqual({ kind: 'story', parent_id: WG.tasks.build, sprint_id: null });
    });
  });
});

describe('how agile work joins the rest (section 17)', () => {
  it('the status evidence gains the agile part for a project whose work runs in sprints, with no name and no person; a Step by step project’s is unchanged', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const [wg] = await q('select evidence from app.status_evidence($1, $2)', [WG.project, TODAY]);
      const agile = (wg!.evidence as { agile: Record<string, unknown> }).agile;
      expect(Object.keys(agile).sort()).toEqual(['baselineReleases', 'cadence', 'estimates', 'items', 'phases', 'releases', 'sprintWeeks', 'sprints']);
      expect((agile.sprints as { number: number; state: string; donePoints: number | null }[]).map((s) => [s.number, s.state, s.donePoints])).toEqual([
        [3, 'closed', 5], [4, 'active', null], [5, 'planned', null],
      ]);
      expect(agile.phases).toEqual([{ id: WG.tasks.build, plannedSprints: 10 }]);
      const text = JSON.stringify(agile);
      for (const person of Object.values(P)) expect(text).not.toContain(person);
      for (const word of ['Tariq', 'Reem', 'Search the prescription history', 'Patients find']) expect(text).not.toContain(word);
      const [qamar] = await q('select evidence from app.status_evidence($1, $2)', [DEMO.project, TODAY]);
      expect(qamar!.evidence).not.toHaveProperty('agile');
    });
    // The Qamar patient portal's evidence is what it was before this step, fingerprint and all.
    await owner.query('begin');
    try {
      await owner.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [U.layla.id, DEMO.org]);
      const [base] = (await owner.query('select fingerprint from app.status_evidence_base($1, $2)', [DEMO.project, TODAY])).rows;
      const [now] = (await owner.query('select fingerprint from app.status_evidence($1, $2)', [DEMO.project, TODAY])).rows;
      expect(now.fingerprint).toBe(base.fingerprint);
    } finally {
      await owner.query('rollback');
    }
    for (const id of [U.yousef.id, U.lina.id, U.omar.id, U.reem.id, U.faris.id]) {
      await app.as(id, DEMO.org, async (q) => expect(await q('select * from app.status_evidence($1, $2)', [WG.project, TODAY])).toEqual([]));
    }
  });

  it('readiness gains four counts on a project whose work runs in sprints, and nothing on a Step by step project', async () => {
    await app.as(U.omar.id, DEMO.org, async (q) => {
      const [wg] = await q('select app.readiness_evidence($1) as e', [WG.project]);
      expect((wg!.e as { agile: unknown }).agile).toEqual({
        productOwnerNamed: true, definitionOfDoneLines: 2, countsItems: false, releases: 2, firstReleaseItems: 7, firstReleaseUnestimated: 0,
        closedSprints: 1, closedSprintsUnrecorded: 0,
      });
      const [qamar] = await q('select app.readiness_evidence($1) as e', [DEMO.project]);
      expect(qamar!.e).not.toHaveProperty('agile');
    });
    await app.as(U.reem.id, DEMO.org, async (q) => expect((await q('select app.readiness_evidence($1) as e', [WG.project]))[0]!.e).toBeNull());
  });

  it('"Since you last looked" gives each reader the step’s lines their role may read', async () => {
    const lines = (id: string) => app.as(id, DEMO.org, (q) => q('select subject_type, subject_id, action, actor_name, events from app.changes_since($1, null)', [WG.project]));
    await app.as(U.reem.id, DEMO.org, async (q) => {
      await q('select app.order_shared($1, $2)', [WG.project, [I.pay, I.ready]]);
      await q("select app.client_request($1, 'A loyalty card.', $2, null, null)", [WG.project, TODAY]);
      const mine = await q('select subject_type, action from app.changes_since($1, null)', [WG.project]);
      expect(mine).toEqual(expect.arrayContaining([
        { subject_type: 'backlog_share', action: 'backlog_share.share' },
        { subject_type: 'plan_task', action: 'item_acceptance.accepted' },
        { subject_type: 'sprint', action: 'sprint.start' },
      ]));
      expect(mine.filter((l) => ['standup_answer', 'backlog', 'change_request', 'release'].includes(l.subject_type as string))).toEqual([]);
      await actAs(q, U.layla.id);
      const layla = await q('select subject_type, action, actor_name, events from app.changes_since($1, null)', [WG.project]);
      expect(layla).toEqual(expect.arrayContaining([
        { subject_type: 'backlog', action: 'backlog.order_shared', actor_name: 'Reem Khatib', events: 2 },
        { subject_type: 'change_request', action: 'backlog.client_request', actor_name: 'Reem Khatib', events: 1 },
        expect.objectContaining({ subject_type: 'sprint', action: 'sprint.start' }),
        expect.objectContaining({ subject_type: 'standup_answer', action: 'standup_answer.stuck', events: 1 }),
      ]));
      expect(layla.filter((l) => l.subject_type === 'backlog_share')).toEqual([]);
    });
    const omar = await lines(U.omar.id);
    expect(omar).toEqual(expect.arrayContaining([expect.objectContaining({ subject_type: 'sprint', action: 'sprint.close' })]));
    expect(omar.filter((l) => ['standup_answer', 'backlog', 'change_request', 'backlog_share'].includes(l.subject_type as string) || String(l.action).startsWith('item_acceptance'))).toEqual([]);
    const yousef = await lines(U.yousef.id);
    expect(yousef).toEqual(expect.arrayContaining([expect.objectContaining({ subject_type: 'standup_answer', subject_id: WG.answers.sami })]));
    const lina = await lines(U.lina.id);
    expect(lina.filter((l) => l.subject_type === 'standup_answer')).toEqual([]);
    expect(JSON.stringify([...omar, ...yousef, ...lina])).not.toContain(TEAM_WORDS.samiStuck);
  });

  it('the status’s changes name the rule’s version', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const evidence = (await q('select fingerprint from app.status_evidence($1, $2)', [WG.project, TODAY]))[0]!.fingerprint;
      await q("select * from app.record_status($1, $2, $3, 'on_track', '2027-01-03', '2027-07-15', '2027-07-15', null, '[]', 2)", [WG.project, TODAY, evidence]);
      expect((await q('select status, rule_version from app.status_changes($1, null)', [WG.project]))[0]).toEqual({ status: 'on_track', rule_version: 2 });
    });
  });

  it('a client report holds only items shared with its party and releases of its milestones, and its forecast, burndown and velocity only on purpose', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const approve = async (content: Record<string, unknown>, audience = 'client') => {
        const [o] = await q(
          `insert into outgoing (id, org_id, project_id, kind, title, language, to_party_id, content, created_by)
           values (app.uuidv7(), $1, $2, 'report', 'Progress', 'en', $3, $4, app.user_id()) returning id`,
          [DEMO.org, WG.project, audience === 'client' ? WG.partyClient : null, { kind: 'report', ...content }],
        );
        await q('insert into report (outgoing_id, org_id, project_id, kind, audience) values ($1, $2, $3, $4, $5)', [o!.id, DEMO.org, WG.project, audience === 'client' ? 'client_progress' : 'weekly_status', audience]);
        return q('select app.approve_outgoing($1, 1)', [o!.id]);
      };
      await approve({ blocks: [{ key: 'sprints' }], items: [I.search] });
      await expect(approve({ blocks: [{ key: 'sprints' }], items: [I.hours] })).rejects.toThrow(/notForAudience/);
      await approve({ blocks: [{ key: 'releases' }], releases: [WG.releases.r1] });
      await expect(approve({ blocks: [{ key: 'sprints' }], items: [WG.epics.ordering] })).rejects.toThrow(/unknownItem/);
      await expect(approve({ blocks: [{ key: 'velocity' }] })).rejects.toThrow(/flaggedNotIncluded/);
      await expect(approve({ blocks: [{ key: 'releases', forecast: { likely: '2027-04-22' } }], releases: [WG.releases.r1] })).rejects.toThrow(/flaggedNotIncluded/);
      await expect(approve({ blocks: [{ key: 'sprints', burndown: { left: 9 } }], items: [I.search] })).rejects.toThrow(/flaggedNotIncluded/);
      await approve({ blocks: [{ key: 'velocity' }, { key: 'releases', forecast: { likely: '2027-04-22' } }], releases: [WG.releases.r1], includedOnPurpose: ['velocity', 'releases'] });
      // The team reads every item.
      await approve({ blocks: [{ key: 'sprints', burndown: { left: 9 } }, { key: 'velocity' }], items: [I.hours, I.pipeline] }, 'team');
    });
    expect((await owner.query("select app.custom_measure_rule('points_done', 'client') as c, app.custom_measure_rule('items_done', 'sponsor') as s")).rows[0]).toEqual({ c: 'never', s: 'in' });
  });

  it('deleting a backlog item keeps its history, its answers and its shares, and putting it back restores them', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const states = await count(q, 'select count(*) as n from item_state where task_id = $1', [I.search]);
      const trash = (await q('select app.delete_tasks($1, $2) as id', [WG.project, JSON.stringify([{ id: I.search, version: await version(q, 'plan_task', I.search) }])]))[0]!.id;
      expect(await count(q, 'select count(*) as n from item_state where task_id = $1', [I.search])).toBe(0);
      expect(await count(q, 'select count(*) as n from item_acceptance where task_id = $1', [I.search])).toBe(0);
      await q('select * from app.restore_tasks($1)', [trash]);
      expect((await q('select sprint_id, backlog_rank is not null as ranked from plan_task where id = $1', [I.search]))[0]).toEqual({ sprint_id: S.s3, ranked: true });
      expect(await count(q, "select count(*) as n from item_state where task_id = $1 and cause <> 'restore'", [I.search])).toBe(states);
      expect(await q('select outcome from item_acceptance where task_id = $1', [I.search])).toEqual([{ outcome: 'accepted' }]);
      await actAs(q, U.reem.id);
      expect((await q('select name from app.shared_backlog($1)', [WG.project])).map((r) => r.name)).toContain('Search the prescription history');
    });
  });
});

describe('writes that meet (sections 6.2 and 7.3)', () => {
  it('planning takes the sprint before checking it, so a sprint cancelled at the same moment is never planned into', async () => {
    const s6 = agileId('sprint:6-cancelled-while-planned');
    await app.commitAs(U.yousef.id, DEMO.org, (q) =>
      q("insert into sprint (id, org_id, project_id, starts_on, ends_on, phase_id) values ($1, $2, $3, '2027-03-28', '2027-04-08', $4)", [s6, DEMO.org, WG.project, WG.tasks.build]),
    );
    const other = await Conn.open('app');
    try {
      let release!: () => void;
      const held = new Promise<void>((r) => (release = r));
      let cancelled!: () => void;
      const didCancel = new Promise<void>((r) => (cancelled = r));
      // Layla Haddad cancels Sprint 6 and has not finished yet...
      const first = other.commitAs(U.layla.id, DEMO.org, async (q) => {
        await q("select app.cancel_sprint($1, $2, 'Release 2 moved.', $3)", [s6, await version(q, 'sprint', s6), TODAY]);
        cancelled();
        await held;
      });
      await didCancel;
      // ...while Yousef Karim plans an item into it: the plan waits for the cancelling and is then refused.
      const second = app.as(U.yousef.id, DEMO.org, async (q) => q('select app.plan_item($1, $2, $3)', [I.hours, await version(q, 'plan_task', I.hours), s6]));
      const waited = await Promise.race([second.then(() => 'done', () => 'done'), new Promise((r) => setTimeout(() => r('waiting'), 300))]);
      release();
      await first;
      expect(waited).toBe('waiting');
      await expect(second).rejects.toThrow(/sprintNotOpen/);
      expect((await owner.query('select count(*)::int as n from plan_task where sprint_id = $1', [s6])).rows[0].n).toBe(0);
    } finally {
      await other.close();
      await owner.query('delete from sprint where id = $1', [s6]);
    }
  });

  it('a retrospective’s note takes the sprint before checking it, so it never becomes a task in one cancelled at the same moment', async () => {
    const s6 = agileId('sprint:6-cancelled-while-tried');
    await app.commitAs(U.yousef.id, DEMO.org, (q) =>
      q("insert into sprint (id, org_id, project_id, starts_on, ends_on, phase_id) values ($1, $2, $3, '2027-03-28', '2027-04-08', $4)", [s6, DEMO.org, WG.project, WG.tasks.build]),
    );
    const other = await Conn.open('app');
    try {
      let release!: () => void;
      const held = new Promise<void>((r) => (release = r));
      let cancelled!: () => void;
      const didCancel = new Promise<void>((r) => (cancelled = r));
      const first = other.commitAs(U.layla.id, DEMO.org, async (q) => {
        await q("select app.cancel_sprint($1, $2, 'Release 2 moved.', $3)", [s6, await version(q, 'sprint', s6), TODAY]);
        cancelled();
        await held;
      });
      await didCancel;
      const second = app.as(U.yousef.id, DEMO.org, (q) => q('select app.note_to_task($1, $2, $3, $4)', [WG.notes.tryNext, s6, P.tariq, TODAY]));
      const waited = await Promise.race([second.then(() => 'done', () => 'done'), new Promise((r) => setTimeout(() => r('waiting'), 300))]);
      release();
      await first;
      expect(waited).toBe('waiting');
      await expect(second).rejects.toThrow(/sprintNotOpen/);
    } finally {
      await other.close();
      await owner.query('delete from sprint where id = $1', [s6]);
    }
  });

  it('adding the same person twice at the same moment, as a double submit does, adds them once', async () => {
    const other = await Conn.open('app');
    const email = 'nadia.karam@wadi-ghaim.example';
    try {
      let release!: () => void;
      const held = new Promise<void>((r) => (release = r));
      let added!: () => void;
      const didAdd = new Promise<void>((r) => (added = r));
      const add = (q: Query) => q("select app.add_person($1, $2, 'Nadia Karam', null, $3) as id", [WG.project, WG.partyClient, email]);
      const first = other.commitAs(U.layla.id, DEMO.org, async (q) => {
        await add(q);
        added();
        await held;
      });
      await didAdd;
      // Heard from the start, since it can be refused before the first has said that it is in.
      const refused = expect(app.commitAs(U.layla.id, DEMO.org, add)).rejects.toThrow(/duplicate person/);
      await new Promise((r) => setTimeout(r, 300));
      release();
      await first;
      await refused;
      expect((await owner.query('select count(*)::int as n from person where project_id = $1 and email = $2', [WG.project, email])).rows[0].n).toBe(1);
    } finally {
      await other.close();
      await owner.query('delete from person where project_id = $1 and email = $2', [WG.project, email]);
    }
  });
});
