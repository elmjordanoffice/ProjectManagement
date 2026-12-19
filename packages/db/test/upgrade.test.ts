/**
 * Upgrading a database that already has step 3f-a (the demo as deployed, whose last migration is 0079)
 * to step 3f-b. The runner applies the files a database lacks by name, so there migrations 0055 and 0060
 * run after 0076 to 0079, not before them as on a database made afresh. A returned item (0076's `return`)
 * must not stop them, and the database must end exactly as one made afresh: every function of the app
 * schema and every constraint the same, the review's rules of 0076 and 0077 kept by both.
 *
 * And upgrading a database at step 3h, which may hold an archived project, to Phase 4: migration 0100's
 * backfill writes the archived project's progress history under archiving's own grant, the project stays
 * read-only after it, and work already under way gets no actual start it never had.
 */
import { mkdtemp, readFile, readdir, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { migrate } from '../src/migrate';
import { env, roleUrl } from '../scripts/env';
import { TEST_DB } from './harness';

const MIGRATIONS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../migrations');
const UPGRADED = `${TEST_DB}_upgraded`;
const FRESH = `${TEST_DB}_fresh`;
/** A database at step 3h, as deployed before Phase 4: everything up to 0099. */
const STEP_3H = `${TEST_DB}_3h`;
const at3h = (file: string) => file < '0100';
/** The migrations of step 3f-a as deployed: everything up to 0079, without step 3f-b's 0055 and 0060. */
const deployed = (file: string) => file <= '0079' && !file.startsWith('0055_') && !file.startsWith('0060_');

async function admin<T>(fn: (c: pg.Client) => Promise<T>, database = 'postgres'): Promise<T> {
  const c = new pg.Client({ connectionString: env.superuserUrl.replace(/\/[^/]*$/, `/${database}`) });
  await c.connect();
  try {
    return await fn(c);
  } finally {
    await c.end();
  }
}

async function remake(name: string): Promise<void> {
  await admin(async (c) => {
    await c.query(`drop database if exists ${name} with (force)`);
    await c.query(`create database ${name} owner almodeer_owner`);
  });
}

/** Every function of the app schema and every constraint of the public tables, as the catalog states them. */
async function shape(database: string): Promise<{ functions: Record<string, string>; constraints: Record<string, string> }> {
  return admin(async (c) => {
    const functions = (
      await c.query<{ name: string; def: string }>(
        `select p.oid::regprocedure::text as name, pg_get_functiondef(p.oid) as def from pg_proc p where p.pronamespace = 'app'::regnamespace and p.prokind = 'f'`,
      )
    ).rows;
    const constraints = (
      await c.query<{ name: string; def: string }>(
        `select c.conrelid::regclass::text || '.' || c.conname as name, pg_get_constraintdef(c.oid) as def
         from pg_constraint c join pg_class t on t.oid = c.conrelid where t.relnamespace = 'public'::regnamespace`,
      )
    ).rows;
    return { functions: Object.fromEntries(functions.map((f) => [f.name, f.def])), constraints: Object.fromEntries(constraints.map((f) => [f.name, f.def])) };
  }, database);
}

beforeAll(async () => {
  // The roles exist once any test database has been made; make sure, as the setup script does.
  await admin(async (c) => {
    for (const role of ['owner', 'app', 'auth']) {
      if ((await c.query('select 1 from pg_roles where rolname = $1', [`almodeer_${role}`])).rowCount === 0) {
        await c.query(`create role almodeer_${role} login password 'almodeer_${role}' nobypassrls`);
      }
    }
  });
  await remake(UPGRADED);
  await remake(FRESH);
}, 60_000);

afterAll(async () => {
  await admin(async (c) => {
    await c.query(`drop database if exists ${UPGRADED} with (force)`);
    await c.query(`drop database if exists ${FRESH} with (force)`);
    await c.query(`drop database if exists ${STEP_3H} with (force)`);
  });
});

describe('upgrading a database at step 3f-a to step 3f-b', () => {
  it('applies 0055 and 0060 after 0079 over a returned item, and ends as a database made afresh', async () => {
    const files = (await readdir(MIGRATIONS)).filter((f) => f.endsWith('.sql'));
    const before = await mkdtemp(path.join(tmpdir(), 'almodeer-3fa-'));
    for (const f of files.filter(deployed)) await symlink(path.join(MIGRATIONS, f), path.join(before, f));
    await migrate(roleUrl('owner', UPGRADED), before);

    // An item returned by the product owner after its sprint closed, as the demo may hold (migration 0076).
    await admin(async (c) => {
      await c.query("set session_replication_role = 'replica'");
      await c.query(
        `insert into item_state (id, org_id, project_id, task_id, on_day, cause, in_backlog, kind, status)
         values (gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), '2027-03-10', 'return', true, 'story', 'not_started')`,
      );
    }, UPGRADED);

    const rest = await migrate(roleUrl('owner', UPGRADED));
    expect(rest).toEqual(files.filter((f) => !deployed(f)).sort());
    await migrate(roleUrl('owner', FRESH));

    const upgraded = await shape(UPGRADED);
    const fresh = await shape(FRESH);
    expect(upgraded.constraints['item_state.item_state_cause_check']).toBe("CHECK ((cause = ANY (ARRAY['change'::text, 'close'::text, 'cancel'::text, 'restore'::text, 'jira'::text, 'return'::text])))");
    expect(upgraded.constraints).toEqual(fresh.constraints);
    expect(Object.keys(upgraded.functions).sort()).toEqual(Object.keys(fresh.functions).sort());
    for (const name of Object.keys(fresh.functions)) expect([name, upgraded.functions[name]]).toEqual([name, fresh.functions[name]]);
  }, 180_000);

  it('never leaves the database without the review’s rules: 0060 states app.set_approach and app.shape_plan_item as 0080 does', async () => {
    const body = async (file: string, fn: string) => {
      const text = await readFile(path.join(MIGRATIONS, file), 'utf8');
      const start = text.indexOf(`create or replace function app.${fn}(`);
      return text.slice(start, text.indexOf('end $$;', start));
    };
    const [m60, m80] = [(await readdir(MIGRATIONS)).find((f) => f.startsWith('0060_'))!, (await readdir(MIGRATIONS)).find((f) => f.startsWith('0080_'))!];
    for (const fn of ['set_approach', 'shape_plan_item']) expect(await body(m60, fn)).toBe(await body(m80, fn));
    // Migration 0077's refusal over step-by-step work, and 0076's and 0077's rules for items and phases.
    expect(await body(m60, 'set_approach')).toContain('The Schedule holds step-by-step work');
    expect(await body(m60, 'shape_plan_item')).toContain('A closed or cancelled sprint keeps only what was done in it');
    expect(await body(m60, 'shape_plan_item')).toContain('a phase is never made an item by an edit');
  });
});

describe('upgrading a database at step 3h to Phase 4 (migrations 0100 to 0105)', () => {
  const ids = {
    org: '01a2309f-0000-7000-8000-0000000003a1',
    user: '01a2309f-0000-7000-8000-0000000003a2',
    party: '01a2309f-0000-7000-8000-0000000003a3',
    person: '01a2309f-0000-7000-8000-0000000003a4',
    // One project archived before the upgrade, and one still running.
    archived: '01a2309f-0000-7000-8000-0000000003b1',
    archivedTask: '01a2309f-0000-7000-8000-0000000003b2',
    running: '01a2309f-0000-7000-8000-0000000003c1',
    underWay: '01a2309f-0000-7000-8000-0000000003c2',
    notStarted: '01a2309f-0000-7000-8000-0000000003c3',
  };

  it('passes over an archived project, keeps it read-only, and invents no actual start for work already under way', async () => {
    await remake(STEP_3H);
    const files = (await readdir(MIGRATIONS)).filter((f) => f.endsWith('.sql'));
    const before = await mkdtemp(path.join(tmpdir(), 'almodeer-3h-'));
    for (const f of files.filter(at3h)) await symlink(path.join(MIGRATIONS, f), path.join(before, f));
    await migrate(roleUrl('owner', STEP_3H), before);

    // A project at step 3h, with a task under way and a check-in that carried its percent, then archived.
    await admin(async (c) => {
      await c.query("set session_replication_role = 'replica'");
      await c.query("insert into organisation (id, name, kind) values ($1, 'Upgrade Co', 'company')", [ids.org]);
      await c.query("insert into app_user (id, email, name) values ($1, 'pm@upgrade.example', 'Upgrade PM')", [ids.user]);
      for (const [project, code] of [[ids.archived, 'ARC'], [ids.running, 'RUN']] as const) {
        await c.query("insert into project (id, org_id, name, code, starts_on, finishes_on) values ($1, $2, $3, $3, '2027-01-03', '2027-12-30')", [project, ids.org, code]);
      }
      await c.query("insert into party (id, org_id, project_id, name, kind) values ($1, $2, $3, 'Us', 'internal')", [ids.party, ids.org, ids.archived]);
      await c.query("insert into person (id, org_id, project_id, party_id, name) values ($1, $2, $3, $4, 'Upgrade PM')", [ids.person, ids.org, ids.archived, ids.party]);
      for (const [task, project, percent] of [[ids.archivedTask, ids.archived, 60], [ids.underWay, ids.running, 60], [ids.notStarted, ids.running, 0]] as const) {
        await c.query(
          `insert into plan_task (id, org_id, project_id, position, name, duration, percent_complete, status, created_by)
           values ($1, $2, $3, 1, 'A task', 10, $4::smallint, (case when $4::smallint > 0 then 'in_progress' else 'not_started' end)::task_status, $5)`,
          [task, ids.org, project, percent, ids.user],
        );
      }
      await c.query(
        `insert into commitment_checkin (id, org_id, project_id, task_id, person_id, confidence, checked_on, percent_complete, created_by)
         values (gen_random_uuid(), $1, $2, $3, $4, 'likely', '2027-02-10', 40, $5)`,
        [ids.org, ids.archived, ids.archivedTask, ids.person, ids.user],
      );
      await c.query("set session_replication_role = 'origin'");
      await c.query("update project set archived_at = now(), archived_on = '2027-03-01', archived_by = $2 where id = $1", [ids.archived, ids.user]);
    }, STEP_3H);

    const applied = await migrate(roleUrl('owner', STEP_3H));
    expect(applied).toEqual(files.filter((f) => !at3h(f)).sort());

    await admin(async (c) => {
      // The archived project has its history, from the check-in and from the day of the upgrade.
      const kept = (await c.query('select progress_kept_from is not null as kept from project where id = $1', [ids.archived])).rows[0];
      expect(kept).toEqual({ kept: true });
      const events = (await c.query("select percent, source from task_progress_event where task_id = $1 order by percent", [ids.archivedTask])).rows;
      expect(events).toEqual([{ percent: 40, source: 'backfill' }, { percent: 60, source: 'backfill' }]);
      // The grant the backfill opened is closed again: the project is read-only, to the table's owner too.
      expect((await c.query('select count(*)::int as n from archive_write_grant')).rows[0].n).toBe(0);
      await expect(c.query("update plan_task set name = 'Changed' where id = $1", [ids.archivedTask])).rejects.toThrow(/projectArchived/);

      // Work under way at the upgrade has no actual start: a later change of its percent is not its start.
      await c.query('begin');
      await c.query("select set_config('app.today', '2027-06-01', true)");
      await c.query('update plan_task set percent_complete = 61 where id = $1', [ids.underWay]);
      await c.query("update plan_task set percent_complete = 10, status = 'in_progress' where id = $1", [ids.notStarted]);
      await c.query('commit');
      const dates = (await c.query('select id, actual_start_on::text as s from plan_task where id = any($1) order by id', [[ids.underWay, ids.notStarted]])).rows;
      expect(dates).toEqual([
        { id: ids.underWay, s: null },
        { id: ids.notStarted, s: '2027-06-01' },
      ]);
      // It still finishes on the day it reaches 100%, which the history sees.
      await c.query('begin');
      await c.query("select set_config('app.today', '2027-06-08', true)");
      await c.query("update plan_task set percent_complete = 100, status = 'done' where id = $1", [ids.underWay]);
      await c.query('commit');
      expect((await c.query('select actual_start_on::text as s, actual_finish_on::text as f from plan_task where id = $1', [ids.underWay])).rows[0]).toEqual({ s: null, f: '2027-06-08' });
    }, STEP_3H);
  }, 180_000);
});
