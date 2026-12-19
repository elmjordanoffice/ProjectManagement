/**
 * Converting between approaches at the data layer (migration 0060, docs/delivery-and-agile.md sections
 * 15, 19 and 21): only the project manager converts, through app.convert_approach; each conversion is
 * one row of `approach_change`, which the project manager and the co-manager read and nobody else, for
 * every role of both organisations, and which nobody changes or removes, the table's owner included;
 * and once the work no longer runs in sprints, a sprint's records are kept read-only for everyone.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { roleUrl } from '../scripts/env';
import { Conn, DEMO, OTHER, TEST_DB, U, prepareTestDatabase, type Query } from './harness';
import { OBSERVER, addObserver } from './registers-fixture';
import { WG, insertAgileFixture } from './agile-fixture';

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

const TODAY = '2027-03-10';
const DENIED = /permission denied|row-level security/;
const count = async (q: Query, text: string, params?: unknown[]) => Number((await q(text, params))[0]!.n);
const projectVersion = async () => Number((await owner.query('select version from project where id = $1', [WG.project])).rows[0].version);
const WORDS = { unscheduled: 'Not yet scheduled', ended: 'Ended when the work changed to Step by step.' };

/** Everyone the tests read as, with their part on Wadi Ghaim refill app. */
const EVERYONE = [
  ['Layla Haddad (project manager)', U.layla.id, DEMO.org],
  ['Hana Aziz (co-manager)', U.hana.id, DEMO.org],
  ['Yousef Karim (team lead)', U.yousef.id, DEMO.org],
  ['Lina Farouk (team member)', U.lina.id, DEMO.org],
  ['Omar Saleh (sponsor)', U.omar.id, DEMO.org],
  ['Reem Khatib (client representative, product owner)', U.reem.id, DEMO.org],
  ['Rami Aoun (vendor representative)', U.rami.id, DEMO.org],
  ['Salma Rahman (client representative of another project)', U.salma.id, DEMO.org],
  ['the observer', OBSERVER.id, DEMO.org],
  ['Faris Nasser (owner, no project role)', U.faris.id, DEMO.org],
  ['Maha Qasim (admin, no project role)', U.maha.id, DEMO.org],
  ['Noura Al-Faisal (portfolio lead, no project role)', U.noura.id, DEMO.org],
  ['the other organisation’s owner', OTHER.pm.id, OTHER.org],
] as const;

describe('epics become phases where they stand (section 15)', () => {
  it('from Mixed to Step by step, each epic of Wadi Ghaim refill app stays in its phase, at its place, as a phase of its own', async () => {
    const epics = (await owner.query("select id, name, parent_id, position from plan_task where project_id = $1 and kind = 'epic' order by id", [WG.project])).rows;
    expect(epics.length).toBeGreaterThan(0);
    expect(epics.every((e) => e.parent_id !== null)).toBe(true);
    const version = await projectVersion();
    // Rolled back afterwards: the tests below start from Mixed.
    await app.as(U.layla.id, DEMO.org, async (q) => {
      await q("select app.convert_approach($1, $2, 'step_by_step', $3, $4)", [WG.project, version, JSON.stringify({ words: WORDS }), TODAY]);
      const after = await q('select id, name, parent_id, position, kind, backlog_rank from plan_task where id = any($1::uuid[]) order by id', [epics.map((e) => e.id)]);
      expect(after.map((r) => [r.name, r.parent_id, r.position, r.kind, r.backlog_rank])).toEqual(epics.map((e) => [e.name, e.parent_id, e.position, 'task', null]));
    });
  });
});

describe('a board kept from sprints comes back to continuous flow with its limit (section 14.1)', () => {
  it('Wadi Ghaim refill app, from Mixed to Step by step and on to continuous flow, gets back its columns with a limit of 3 on In progress', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const kept = await q('select id, name, preset, item_limit from board_column where project_id = $1 order by position', [WG.project]);
      expect(kept.find((c) => c.preset === 'in_progress')!.item_limit).toBeNull();
      await q("select app.convert_approach($1, $2, 'step_by_step', $3, $4)", [WG.project, await projectVersion(), JSON.stringify({ words: WORDS }), TODAY]);
      const version = Number((await q('select version from project where id = $1', [WG.project]))[0]!.version);
      await q("select app.convert_approach($1, $2, 'flow', '{}', $3)", [WG.project, version, TODAY]);
      const back = await q('select id, name, preset, item_limit from board_column where project_id = $1 order by position', [WG.project]);
      expect(back.map((c) => [c.id, c.preset, c.item_limit])).toEqual(kept.map((c) => [c.id, c.preset, c.preset === 'in_progress' ? 3 : c.item_limit]));
    });
  });
});

describe('how the work runs, asked about directly (the review of step 3f-b)', () => {
  it('app.records_open says how a project’s work runs only to those who can see the project', async () => {
    for (const [who, id, org] of EVERYONE) {
      const open = await app.as(id, org, async (q) => (await q('select app.records_open($1, $2) as open', [WG.project, WG.sprints.s4]))[0]!.open);
      const sees = await app.as(id, org, async (q) => (await q('select app.can_see_project($1) as sees', [WG.project]))[0]!.sees);
      expect([who, open]).toEqual([who, sees === true]);
    }
    expect((await app.as(OTHER.pm.id, OTHER.org, async (q) => q('select app.records_open($1, $2) as open', [WG.project, WG.sprints.s4])))[0]!.open).toBe(false);
  });

  it('app.set_approach never guesses whether agile work runs in sprints or in continuous flow', async () => {
    await owner.query('begin');
    try {
      await expect(owner.query("select app.set_approach($1, 'agile', null, null)", [WG.project])).rejects.toThrow(/badCadence/);
    } finally {
      await owner.query('rollback');
    }
  });
});

describe('converting is the project manager’s alone (section 15, decision E59)', () => {
  it('refuses everyone else, by a direct call', async () => {
    const version = await projectVersion();
    for (const [who, id, org] of EVERYONE) {
      if (id === U.layla.id) continue;
      await expect(app.as(id, org, (q) => q("select app.convert_approach($1, $2, 'sprints', '{}', $3)", [WG.project, version, TODAY])), who).rejects.toThrow(
        /only the project manager|project not found/,
      );
    }
  });

  it('converts Wadi Ghaim refill app from Mixed to Sprints, its step-by-step phases becoming epics, and records it', async () => {
    const version = await projectVersion();
    const id = await app.commitAs(U.layla.id, DEMO.org, async (q) => (await q("select app.convert_approach($1, $2, 'sprints', '{}', $3) as id", [WG.project, version, TODAY]))[0]!.id as string);
    const row = (await owner.query('select from_approach, from_cadence, to_approach, to_cadence, rows_changed, converted_by, on_day::text from approach_change where id = $1', [id])).rows[0];
    expect(row).toMatchObject({ from_approach: 'hybrid', from_cadence: 'sprints', to_approach: 'agile', to_cadence: 'sprints', converted_by: U.layla.id, on_day: TODAY });
    expect(row.rows_changed).toBeGreaterThan(0);
    expect((await owner.query("select count(*)::int as n from plan_task where project_id = $1 and kind = 'epic' and parent_id is null", [WG.project])).rows[0].n).toBe(2);
  });
});

describe('who reads the conversions (section 19)', () => {
  it('the project manager and the co-manager read them; nobody else, in either organisation', async () => {
    for (const [who, id, org] of EVERYONE) {
      const n = await app.as(id, org, (q) => count(q, 'select count(*) as n from approach_change where project_id = $1', [WG.project]));
      expect([who, n]).toEqual([who, id === U.layla.id || id === U.hana.id ? 1 : 0]);
    }
  });

  it('nobody adds, changes or removes a conversion directly, and even the table’s owner only adds to them', async () => {
    for (const [, id, org] of EVERYONE) {
      await expect(
        app.as(id, org, (q) =>
          q("insert into approach_change (id, org_id, project_id, from_approach, to_approach, to_cadence, rows_changed, converted_by, on_day) values (app.uuidv7(), $1, $2, 'predictive', 'agile', 'flow', 0, app.user_id(), $3)", [DEMO.org, WG.project, TODAY]),
        ),
      ).rejects.toThrow(DENIED);
      await expect(app.as(id, org, (q) => q('update approach_change set rows_changed = 0 where project_id = $1', [WG.project]))).rejects.toThrow(DENIED);
      await expect(app.as(id, org, (q) => q('delete from approach_change where project_id = $1', [WG.project]))).rejects.toThrow(DENIED);
    }
    await expect(owner.query('update approach_change set rows_changed = 0 where project_id = $1', [WG.project])).rejects.toThrow(/only added/);
    await expect(owner.query('delete from approach_change where project_id = $1', [WG.project])).rejects.toThrow(/only added/);
  });
});

describe('sprint records kept read-only (section 15)', () => {
  it('back to Step by step, the sprints, reviews and retrospectives are kept, read as before, and changed by nobody', async () => {
    const version = await projectVersion();
    await app.commitAs(U.layla.id, DEMO.org, (q) => q("select app.convert_approach($1, $2, 'step_by_step', $3, $4)", [WG.project, version, JSON.stringify({ words: WORDS }), TODAY]));
    expect((await owner.query('select state, closed_on::text from sprint where id = $1', [WG.sprints.s4])).rows[0]).toEqual({ state: 'closed', closed_on: TODAY });
    expect((await owner.query('select state, cancel_reason from sprint where id = $1', [WG.sprints.s5])).rows[0]).toEqual({ state: 'cancelled', cancel_reason: WORDS.ended });
    expect((await owner.query('select count(*)::int as n from agile_setup where project_id = $1', [WG.project])).rows[0].n).toBe(0);
    // The plan's readers read the sprints and reviews as before; the team its retrospective.
    for (const [who, id] of [['Layla', U.layla.id], ['Lina', U.lina.id], ['Omar', U.omar.id]] as const) {
      expect([who, await app.as(id, DEMO.org, (q) => count(q, 'select count(*) as n from sprint where project_id = $1', [WG.project]))]).toEqual([who, 3]);
      expect([who, await app.as(id, DEMO.org, (q) => count(q, 'select count(*) as n from sprint_review where project_id = $1', [WG.project]))]).toEqual([who, 1]);
    }
    expect(await app.as(U.lina.id, DEMO.org, (q) => count(q, 'select count(*) as n from retro_note where project_id = $1', [WG.project]))).toBe(3);
    // Nobody changes them.
    await expect(app.as(U.layla.id, DEMO.org, (q) => q("update sprint set goal = 'Ours' where id = $1", [WG.sprints.s3]))).rejects.toThrow(/recordsReadOnly/);
    await expect(app.as(U.layla.id, DEMO.org, (q) => q('update sprint_review set held_on = held_on where id = $1', [WG.review]))).rejects.toThrow(/recordsReadOnly/);
    await expect(app.as(U.layla.id, DEMO.org, (q) => q("insert into review_feedback (id, org_id, project_id, review_id, line) values (app.uuidv7(), $1, $2, $3, 'More')", [DEMO.org, WG.project, WG.review]))).rejects.toThrow(/recordsReadOnly/);
    await expect(app.as(U.lina.id, DEMO.org, (q) => q("insert into retro_note (id, org_id, project_id, retrospective_id, list, body) values (app.uuidv7(), $1, $2, $3, 'helped', 'A note')", [DEMO.org, WG.project, WG.retrospective]))).rejects.toThrow(/recordsReadOnly/);
    await expect(app.as(U.lina.id, DEMO.org, (q) => q('delete from retro_note where id = $1', [WG.notes.heldBack]))).rejects.toThrow(/recordsReadOnly/);
  });
});
