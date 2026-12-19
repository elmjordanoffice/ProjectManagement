/**
 * Upgrading a database that already has step 3f-a (the demo as deployed, whose last migration is 0079)
 * to step 3f-b. The runner applies the files a database lacks by name, so there migrations 0055 and 0060
 * run after 0076 to 0079, not before them as on a database made afresh. A returned item (0076's `return`)
 * must not stop them, and the database must end exactly as one made afresh: every function of the app
 * schema and every constraint the same, the review's rules of 0076 and 0077 kept by both.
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
