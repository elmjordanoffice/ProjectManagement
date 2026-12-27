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
 *
 * And upgrading a database at Phase 5, whose archived projects hold invitations: migrations 0141 and 0150 write
 * to them under that same grant, and pass over the guests invited without a party before every guest needed one.
 * Migration 0175 opens the decision that a request made from a sprint's review was left without, there too, and
 * migration 0179 names the papers of a draft closure pack by the number they carry now. Migration 0192 makes whoever
 * had joined a project one of its people.
 *
 * And migration 0193, on a database that has everything before it: the guests who stood on our own side of a project lose
 * that access, but for the last who runs one, and whoever deploys is told how many.
 *
 * And migration 0200, on a database whose managers have written how a co-manager stands: all of it is left, and she reads
 * none of it any more.
 */
import { mkdtemp, readFile, readdir, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { migrate, type MigrationNote } from '../src/migrate';
import { REQUEST_OPTIONS } from '@almodeer/domain';
import { messages, type Locale } from '../../i18n/src';
import { env, roleUrl } from '../scripts/env';
import { TEST_DB } from './harness';

const MIGRATIONS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../migrations');
const UPGRADED = `${TEST_DB}_upgraded`;
const FRESH = `${TEST_DB}_fresh`;
/** A database at step 3h, as deployed before Phase 4: everything up to 0099. */
const STEP_3H = `${TEST_DB}_3h`;
const at3h = (file: string) => file < '0100';
/** A database at Phase 5, as deployed before the new look: everything up to 0111. */
const PHASE_5 = `${TEST_DB}_p5`;
const atPhase5 = (file: string) => file < '0112';
/** A database that has everything before migration 0193. */
const BEFORE_0193 = `${TEST_DB}_0192`;
/** A database that has everything before migration 0200. */
const BEFORE_0200 = `${TEST_DB}_0199`;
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
    await c.query(`drop database if exists ${PHASE_5} with (force)`);
    await c.query(`drop database if exists ${BEFORE_0193} with (force)`);
    await c.query(`drop database if exists ${BEFORE_0200} with (force)`);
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

describe('upgrading a database at Phase 5 to the new look (migrations 0112 onwards)', () => {
  const ids = {
    org: '01a2309f-0000-7000-8000-0000000005a1',
    user: '01a2309f-0000-7000-8000-0000000005a2',
    archived: '01a2309f-0000-7000-8000-0000000005b1',
    running: '01a2309f-0000-7000-8000-0000000005c1',
  };
  /** A report template replaced twice, the ones that took its place, and one that was removed. */
  const templates = { old: '01a2309f-0000-7000-8000-0000000005d1', between: '01a2309f-0000-7000-8000-0000000005d2', now: '01a2309f-0000-7000-8000-0000000005d3', removed: '01a2309f-0000-7000-8000-0000000005d4' };

  it('passes over the invitations of an archived project and of guests without a party, opens the decision of each request left without one, and names a draft pack’s papers by their number now', async () => {
    await remake(PHASE_5);
    const files = (await readdir(MIGRATIONS)).filter((f) => f.endsWith('.sql'));
    const before = await mkdtemp(path.join(tmpdir(), 'almodeer-p5-'));
    for (const f of files.filter(atPhase5)) await symlink(path.join(MIGRATIONS, f), path.join(before, f));
    await migrate(roleUrl('owner', PHASE_5), before);

    // On each project: a colleague who accepted, a guest without a party who accepted, and one whose invitation is still open.
    const invited = ['colleague', 'accepted-guest', 'open-guest'] as const;
    await admin(async (c) => {
      await c.query("set session_replication_role = 'replica'");
      await c.query("insert into organisation (id, name, kind) values ($1, 'Upgrade Co', 'company')", [ids.org]);
      await c.query("insert into app_user (id, email, name) values ($1, 'pm@upgrade.example', 'Upgrade PM')", [ids.user]);
      // Replacing one retired it and stored the next in one transaction, whose moment both carry.
      for (const [id, status, uploaded, touched] of [
        [templates.old, 'retired', '2027-01-04 09:00:00.123456+00', '2027-02-04 09:00:00.234567+00'],
        [templates.between, 'retired', '2027-02-04 09:00:00.234567+00', '2027-02-08 09:00:00.345678+00'],
        [templates.now, 'active', '2027-02-08 09:00:00.345678+00', '2027-02-08 09:00:00.345678+00'],
        [templates.removed, 'retired', '2027-01-04 10:00:00+00', '2027-02-09 09:00:00+00'],
      ] as const) {
        await c.query(
          `insert into report_template (id, org_id, name, file_key, sha256, file_type, fields, language, status, uploaded_by, uploaded_at, updated_at)
           values ($1, $2, 'Report', 'templates/report', repeat('1', 64), 'docx', '{project.name}', 'en', $3, $4, $5, $6)`,
          [id, ids.org, status, ids.user, uploaded, touched],
        );
      }
      for (const [project, code] of [[ids.archived, 'ARC'], [ids.running, 'RUN']] as const) {
        await c.query("insert into project (id, org_id, name, code, starts_on, finishes_on, progress_kept_from) values ($1, $2, $3, $3, '2027-01-03', '2027-12-30', '2027-01-03')", [project, ids.org, code]);
        for (const who of invited) {
          await c.query(
            `insert into invitation (id, org_id, email, org_role, project_id, project_role, invited_by, expires_at, created_at, accepted_at, accepted_by)
             values (gen_random_uuid(), $1, $2, $3::org_role, $4, $5::project_role, $6, now() + interval '7 days', '2027-02-01', $7, $8)`,
            [ids.org, `${who}-${code.toLowerCase()}@upgrade.example`, who === 'colleague' ? 'member' : 'guest', project, who === 'colleague' ? 'team' : 'observer', ids.user, who === 'open-guest' ? null : '2027-02-02', who === 'open-guest' ? null : ids.user],
          );
        }
        // A request made from a sprint's review, and one that was answered. The running project's contract is in Arabic.
        for (const [number, request] of [[1, 'Left without one'], [2, 'Answered']] as const) {
          await c.query(
            `insert into change_request (id, org_id, project_id, number, origin, request, received_on, created_by) values (gen_random_uuid(), $1, $2, $3, 'client', $4, '2027-02-25', $5)`,
            [ids.org, project, number, request, ids.user],
          );
        }
        await c.query(
          `insert into decision (id, org_id, project_id, kind, question, change_request_id, options, raised_on, status, chosen_option, reason, evidence, decided_by, decided_on, decided_at, created_by)
           select gen_random_uuid(), org_id, project_id, 'request', request, id, '[]', received_on, 'decided', 'in_scope', 'It is.', '{}', created_by, received_on, now(), created_by
           from change_request where project_id = $1 and request = 'Answered'`,
          [project],
        );
        // Rows scheduled with a retired template, and reports made with one: drafts, and one approved with it.
        for (const [what, template, status] of [['Followed', templates.old, 'draft'], ['Left', templates.removed, 'draft'], ['Approved', templates.old, 'approved']] as const) {
          await c.query(
            `insert into communication_item (id, org_id, project_id, what, kind, report_kind, template_id, origin, created_by) values (gen_random_uuid(), $1, $2, $3, 'report', 'monthly', $4, 'manager', $5)`,
            [ids.org, project, what, status === 'draft' ? template : null, ids.user],
          );
          const report = crypto.randomUUID();
          await c.query(
            `insert into outgoing (id, org_id, project_id, kind, sequence, title, language, content, content_hash, status, approved_by, approved_at, created_by)
             values ($1, $2, $3, 'report', (select count(*) + 1 from outgoing where project_id = $3 and kind = 'report'), $4, 'en', '{"kind": "report"}', repeat('0', 64), $5::outgoing_status, case when $5 = 'approved' then $6::uuid end, case when $5 = 'approved' then now() end, $6)`,
            [report, ids.org, project, what, status, ids.user],
          );
          await c.query("insert into report (outgoing_id, org_id, project_id, kind, audience, template_id) values ($1, $2, $3, 'monthly', 'sponsor', $4)", [report, ids.org, project, template]);
        }
        // Who joined by an invitation where nobody was named yet, and who joined as somebody the project had named by their address.
        const ours = crypto.randomUUID();
        await c.query("insert into party (id, org_id, project_id, name, kind) values ($1, $2, $3, 'Upgrade Co', 'internal')", [ours, ids.org, project]);
        for (const joined of ['Newcomer', 'Named']) {
          const user = crypto.randomUUID();
          const email = `${joined}-${code}@upgrade.example`.toLowerCase();
          await c.query('insert into app_user (id, email, name) values ($1, $2, $3)', [user, email, joined]);
          await c.query("insert into project_member (id, org_id, project_id, user_id, role, party_id) values (gen_random_uuid(), $1, $2, $3, 'team', $4)", [ids.org, project, user, ours]);
          if (joined === 'Named') await c.query("insert into person (id, org_id, project_id, party_id, name, role_title, email) values (gen_random_uuid(), $1, $2, $3, 'Named before', 'Engineer', $4)", [ids.org, project, ours, email]);
        }
        // The paper of request 32, the 27th of its kind here, in a closure pack still a draft and in one approved, both composed when its count named it.
        const [paper, party] = [crypto.randomUUID(), crypto.randomUUID()];
        await c.query("insert into party (id, org_id, project_id, name, kind) values ($1, $2, $3, 'The client', 'client')", [party, ids.org, project]);
        const guide = { type: 'file', id: crypto.randomUUID(), kind: 'deliverable', label: null, file: 'User guide.pdf' };
        const kiosk = { type: 'outgoing', id: paper, kind: 'change_request', label: '27', file: 'CR-27 A kiosk.pdf' };
        // Request 41, the 32nd of its kind: the number that the first paper takes is the one this goes by until then.
        const later = crypto.randomUUID();
        const said = (origin: string, text: string) => ({ text, refs: [], origin, by: origin === 'edited' ? 'Upgrade PM' : null });
        const open = [{ type: 'commitment', id: crypto.randomUUID(), text: 'CR-27: a commitment’s own words', on: null }, { type: 'change', id: later, text: 'CR-32: A second kiosk', on: '2027-02-26' }];
        const letter = { en: { sentences: [said('deputy', 'CR-27 was signed and CR-32 is still open.'), said('edited', 'CR-27 was signed in February.')] }, ar: { sentences: [said('deputy', 'وُقّع CR-27، وما زال CR-32 مفتوحًا.')] } };
        for (const [id, kind, sequence, status, content] of [
          [paper, 'change_request', 27, 'draft', { request: { number: 32 } }],
          [later, 'change_request', 32, 'draft', { request: { number: 41 } }],
          [crypto.randomUUID(), 'closure_pack', 1, 'draft', { items: [guide, kiosk], open, letter }],
          [crypto.randomUUID(), 'closure_pack', 2, 'approved', { items: [kiosk], open, letter }],
        ] as const) {
          await c.query(
            `insert into outgoing (id, org_id, project_id, kind, sequence, title, language, content, content_hash, status, approved_by, approved_at, created_by, to_party_id, change_request_id, decision_id)
             values ($1, $2, $3, $4::outgoing_kind, $5, 'A paper', 'en', $6, repeat('0', 64), $7::outgoing_status, case when $7 = 'approved' then $8::uuid end, case when $7 = 'approved' then now() end, $8, $9,
               coalesce($10::uuid, (select r.id from change_request r where $4 = 'change_request' and r.project_id = $3 and r.request = 'Answered')),
               coalesce($10::uuid, (select d.id from decision d where $4 = 'change_request' and d.project_id = $3 and d.question = 'Answered')))`,
            // The second paper's request is of no matter here, so it names one that isn't.
            [id, ids.org, project, kind, sequence, JSON.stringify(content), status, ids.user, party, id === later ? crypto.randomUUID() : null],
          );
        }
      }
      await c.query(
        `insert into source_document (id, org_id, project_id, kind, title, language, status, uploaded_by) values (gen_random_uuid(), $1, $2, 'contract', 'العقد', 'ar', 'uploaded', $3)`,
        [ids.org, ids.running, ids.user],
      );
      await c.query("set session_replication_role = 'origin'");
      await c.query("update project set archived_at = now(), archived_on = '2027-03-01', archived_by = $2 where id = $1", [ids.archived, ids.user]);
    }, PHASE_5);

    expect(await migrate(roleUrl('owner', PHASE_5))).toEqual(files.filter((f) => !atPhase5(f)).sort());

    await admin(async (c) => {
      const rows = (await c.query('select email, handed_on is not null as sent, revoked_at is not null as withdrawn from invitation')).rows;
      // A colleague's invitation counts as sent; an open one of a guest without a party stops working; an accepted one stays as it was.
      const after = { 'accepted-guest': { sent: false, withdrawn: false }, colleague: { sent: true, withdrawn: false }, 'open-guest': { sent: false, withdrawn: true } };
      expect(Object.fromEntries(rows.map(({ email, ...rest }) => [email, rest]))).toEqual(
        Object.fromEntries(invited.flatMap((who) => ['arc', 'run'].map((code) => [`${who}-${code}@upgrade.example`, after[who]]))),
      );
      // The request left without a decision has one to be answered by, worded as code words it, with no date; the answered one keeps its own.
      const opened = (
        await c.query(
          `select p.code, r.request, d.status, d.question, d.options, d.decide_by, d.raised_on::text, d.created_by from change_request r join project p on p.id = r.project_id
           left join decision d on d.change_request_id = r.id order by p.code, r.number`,
        )
      ).rows;
      const options = (locale: Locale) => REQUEST_OPTIONS.map((id) => ({ id, ...messages(locale).money.options[id], origin: 'code' }));
      const left = { request: 'Left without one', status: 'open', question: 'Left without one', decide_by: null, raised_on: '2027-02-25', created_by: ids.user };
      const answered = expect.objectContaining({ request: 'Answered', status: 'decided' });
      expect(opened).toEqual([{ code: 'ARC', ...left, options: options('en') }, answered, { code: 'RUN', ...left, options: options('ar') }, answered]);
      // The draft names the paper of request 32 so, in the order it had; the approved one keeps the words it was approved with.
      const packs = (
        await c.query(
          `select p.code, o.version, jsonb_path_query_array(o.content, '$.items[*].label') as labels, jsonb_path_query_array(o.content, '$.items[*].file') as files,
             jsonb_path_query_array(o.content, '$.open[*].text') as open, jsonb_path_query_array(o.content, '$.letter.*.sentences[*].text') as letter
           from outgoing o join project p on p.id = o.project_id where o.kind = 'closure_pack' order by p.code, o.sequence`,
        )
      ).rows;
      const [mine, typed] = ['CR-27: a commitment’s own words', 'CR-27 was signed in February.'];
      const kept = { version: 1, labels: ['27'], files: ['CR-27 A kiosk.pdf'], open: [mine, 'CR-32: A second kiosk'], letter: ['وُقّع CR-27، وما زال CR-32 مفتوحًا.', 'CR-27 was signed and CR-32 is still open.', typed] };
      // Deputy's letter calls them so too, each once; the sentence that a manager wrote stays as it was written.
      const named = {
        version: 2, labels: [null, '32'], files: ['User guide.pdf', 'CR-32 A kiosk.pdf'], open: [mine, 'CR-41: A second kiosk'],
        letter: ['وُقّع CR-32، وما زال CR-41 مفتوحًا.', 'CR-32 was signed and CR-41 is still open.', typed],
      };
      expect(packs).toEqual([{ code: 'ARC', ...named }, { code: 'ARC', ...kept }, { code: 'RUN', ...named }, { code: 'RUN', ...kept }]);
      // The grant is closed again: the archived project is read-only.
      expect((await c.query('select count(*)::int as n from archive_write_grant')).rows[0].n).toBe(0);
      await expect(c.query('update invitation set revoked_at = now() where project_id = $1', [ids.archived])).rejects.toThrow(/projectArchived/);
    }, PHASE_5);
  }, 180_000);

  it('makes whoever had joined without being named one of the project’s people, once, on an archived project too', async () => {
    await admin(async (c) => {
      const people = (
        await c.query(
          `select p.code, pe.name, pe.role_title, pe.email, pe.user_id = pm.user_id as theirs, pe.party_id = pm.party_id as same_side
           from project_member pm join project p on p.id = pm.project_id left join person pe on pe.id = pm.person_id order by p.code, pe.name`,
        )
      ).rows;
      const each = (code: string) => [
        { code, name: 'Named before', role_title: 'Engineer', email: `named-${code.toLowerCase()}@upgrade.example`, theirs: true, same_side: true },
        { code, name: 'Newcomer', role_title: null, email: `newcomer-${code.toLowerCase()}@upgrade.example`, theirs: true, same_side: true },
      ];
      expect(people).toEqual(['ARC', 'RUN'].flatMap(each));
      expect((await c.query('select count(*)::int as n from person')).rows[0].n).toBe(4);
    }, PHASE_5);
  });

  it('gives the rows and the draft reports that still hold a retired report template the one that took its place, or none, and an approved one keeps its own', async () => {
    await admin(async (c) => {
      const held = (
        await c.query(
          `select p.code, i.what, i.template_id as item, r.template_id as report from project p join communication_item i on i.project_id = p.id
             join outgoing o on o.project_id = p.id and o.title = i.what join report r on r.outgoing_id = o.id
           order by p.code, i.what`,
        )
      ).rows;
      const each = [{ what: 'Approved', item: null, report: templates.old }, { what: 'Followed', item: templates.now, report: templates.now }, { what: 'Left', item: null, report: null }];
      expect(held).toEqual(['ARC', 'RUN'].flatMap((code) => each.map((x) => ({ code, ...x }))));
    }, PHASE_5);
  });
});

describe('upgrading a database that has guests on our own side of a project (migration 0193)', () => {
  const org = '01a2309f-0000-7000-8000-0000000006a1';
  const user = (n: number) => `01a2309f-0000-7000-8000-0000000006b${n}`;
  /** Who they are in the organisation, by the name they are called here. */
  const people = {
    owner: [user(0), 'owner'], manager: [user(1), 'member'], runs: [user(2), 'guest'], helps: [user(3), 'guest'], observes: [user(4), 'guest'], client: [user(5), 'guest'], colleague: [user(6), 'member'],
  } as const;
  type Who = keyof typeof people;
  const called = (id: string) => (Object.keys(people) as Who[]).find((who) => people[who][0] === id)!;
  /** Each project, and who is on it as what: on our side, but for the client's. */
  const projects: Record<string, Partial<Record<Who, string>>> = {
    // Somebody of ours runs it.
    LED: { manager: 'manager', runs: 'manager', helps: 'co_manager', observes: 'observer', client: 'client_rep', colleague: 'team' },
    // Only guests run it, and it is archived.
    ALONE: { runs: 'manager', helps: 'co_manager', observes: 'team', client: 'observer' },
    // One helps and nobody manages it.
    HELP: { helps: 'co_manager', observes: 'observer' },
  };
  const heard: MigrationNote[] = [];
  const ids: Record<string, string> = {};

  beforeAll(async () => {
    await remake(BEFORE_0193);
    const files = (await readdir(MIGRATIONS)).filter((f) => f.endsWith('.sql'));
    const before = await mkdtemp(path.join(tmpdir(), 'almodeer-0192-'));
    for (const f of files.filter((name) => name < '0193')) await symlink(path.join(MIGRATIONS, f), path.join(before, f));
    await migrate(roleUrl('owner', BEFORE_0193), before);
    await admin(async (c) => {
      await c.query("set session_replication_role = 'replica'");
      await c.query("insert into organisation (id, name, kind) values ($1, 'Guests Co', 'company')", [org]);
      for (const [who, [id, role]] of Object.entries(people)) {
        await c.query('insert into app_user (id, email, name) values ($1, $2, $3)', [id, `${who}@guests.example`, who]);
        await c.query('insert into membership (id, org_id, user_id, role) values (gen_random_uuid(), $1, $2, $3::org_role)', [org, id, role]);
      }
      for (const [code, on] of Object.entries(projects)) {
        const project = (ids[code] = crypto.randomUUID());
        const [ours, theirs] = [crypto.randomUUID(), crypto.randomUUID()];
        await c.query("insert into project (id, org_id, name, code, starts_on, finishes_on, progress_kept_from) values ($1, $2, $3, $3, '2027-01-03', '2027-12-30', '2027-01-03')", [project, org, code]);
        await c.query("insert into party (id, org_id, project_id, name, kind) values ($1, $3, $4, 'Guests Co', 'internal'), ($2, $3, $4, 'The client', 'client')", [ours, theirs, org, project]);
        for (const [who, role] of Object.entries(on)) {
          const party = who === 'client' ? theirs : ours;
          const person = crypto.randomUUID();
          await c.query('insert into person (id, org_id, project_id, party_id, name, email, user_id) values ($1, $2, $3, $4, $5, $6, $7)', [person, org, project, party, who, `${who}@guests.example`, people[who as Who][0]]);
          await c.query("insert into project_member (id, org_id, project_id, user_id, role, party_id, person_id) values (gen_random_uuid(), $1, $2, $3, $4::project_role, $5, $6)", [org, project, people[who as Who][0], role, party, person]);
        }
        if (code !== 'LED') continue;
        // Invitations that wait: a guest's to our side and to the client's, a colleague's, and two that name our side for a guest of the organisation: the manager's, and the owner's, which makes them a member.
        for (const [what, email, role, party, by] of [
          ['guest to ours', 'new@guests.example', 'guest', ours, 'manager'],
          ['guest to the client', 'other@guests.example', 'guest', theirs, 'manager'],
          ['colleague', 'colleague2@guests.example', 'member', null, 'manager'],
          ['client to ours by the manager', 'client@guests.example', 'member', ours, 'manager'],
          ['observer to ours by the owner', 'observes@guests.example', 'member', ours, 'owner'],
        ] as const) {
          const id = (ids[what] = crypto.randomUUID());
          await c.query(
            "insert into invitation (id, org_id, email, org_role, project_id, project_role, party_id, invited_by, expires_at) values ($1, $2, $3, $4::org_role, $5, 'observer', $6, $7, now() + interval '7 days')",
            [id, org, email, role, project, party, people[by][0]],
          );
        }
      }
      await c.query("set session_replication_role = 'origin'");
      await c.query("update project set archived_at = now(), archived_on = '2027-03-01', archived_by = $2 where id = $1", [ids.ALONE, user(2)]);
    }, BEFORE_0193);
    await migrate(roleUrl('owner', BEFORE_0193), MIGRATIONS, (note) => heard.push(note));
  }, 180_000);

  const asked = <T extends pg.QueryResultRow>(text: string, params: unknown[] = []) => admin(async (c) => (await c.query<T>(text, params)).rows, BEFORE_0193);
  /** Whose access has ended on each project. */
  const ended = async () => {
    const rows = await asked<{ code: string; user_id: string }>('select p.code, pm.user_id from project_member pm join project p on p.id = pm.project_id where pm.access_ended_at is not null');
    return Object.fromEntries(Object.keys(projects).map((code) => [code, rows.filter((r) => r.code === code).map((r) => called(r.user_id)).sort()]));
  };

  it('ends the access of each of them, on an archived project too, and leaves the last who runs one', async () => {
    expect(await ended()).toEqual({ LED: ['helps', 'observes', 'runs'], ALONE: ['helps', 'observes'], HELP: ['observes'] });
    // They stay who they are here, for the work they were given and all they wrote.
    expect(await asked('select count(*)::int as n from project_member pm join person pe on pe.id = pm.person_id and pe.user_id = pm.user_id and pe.party_id = pm.party_id')).toEqual([{ n: 12 }]);
    expect(await asked('select count(*)::int as n from archive_write_grant')).toEqual([{ n: 0 }]);
  });

  it('writes down for each why, in words that a manager reads', async () => {
    const lines = await asked<{ project_id: string; details: { user_id: string; role: string; why: string } }>("select project_id, details from audit_event where action = 'project_member.end_access'");
    expect(lines.map((l) => [Object.keys(projects).find((code) => ids[code] === l.project_id), called(l.details.user_id), l.details.role]).sort()).toEqual([
      ['ALONE', 'helps', 'co_manager'], ['ALONE', 'observes', 'team'], ['HELP', 'observes', 'observer'],
      ['LED', 'helps', 'co_manager'], ['LED', 'observes', 'observer'], ['LED', 'runs', 'manager'],
    ]);
    for (const { details } of lines) expect(details.why).toMatch(/^This person is a guest of the organisation and was put on our own side of the project.*Their work and everything they wrote stay, with their name\..*An owner or an administrator can invite them/);
  });

  it('withdraws the invitations that would put a guest there, and no other', async () => {
    const left = (await asked<{ id: string }>('select id from invitation where revoked_at is null')).map(({ id }) => Object.keys(ids).find((what) => ids[what] === id)).sort();
    expect(left).toEqual(['colleague', 'guest to the client', 'observer to ours by the owner']);
  });

  it('tells whoever deploys how many, and each project it left as it was', () => {
    const [last, ...left] = [...heard].reverse();
    expect(last).toMatchObject({ file: '0193_people_of_a_running_project.sql', facts: { ended: 6, withdrawn: 2, left: 2 } });
    expect(left.map((n) => n.facts).sort((a, b) => String(a.role).localeCompare(String(b.role)))).toEqual([{ project: ids.HELP, role: 'co_manager' }, { project: ids.ALONE, role: 'manager' }]);
  });

  it('says nothing, and writes nothing, where nobody stands there', async () => {
    const said: MigrationNote[] = [];
    await remake(FRESH);
    await migrate(roleUrl('owner', FRESH), MIGRATIONS, (note) => said.push(note));
    expect(said).toEqual([]);
    expect(await admin(async (c) => (await c.query('select count(*)::int as n from audit_event')).rows, FRESH)).toEqual([{ n: 0 }]);
  }, 180_000);
});

describe('what a project’s managers wrote of how a co-manager stands, before migration 0200', () => {
  const id = (n: number) => `01a2309f-0000-7000-8000-0000000007${String(n).padStart(2, '0')}`;
  const [org, project, ours, theirs, runs, helps] = [id(1), id(2), id(3), id(4), id(5), id(6)];
  /** The rows of the register: the co-manager under both of their names, and the client. */
  const rows = { helps: id(11), again: id(12), client: id(13) } as const;
  type Row = keyof typeof rows;

  beforeAll(async () => {
    await remake(BEFORE_0200);
    const files = (await readdir(MIGRATIONS)).filter((f) => f.endsWith('.sql'));
    const before = await mkdtemp(path.join(tmpdir(), 'almodeer-0199-'));
    for (const f of files.filter((name) => name < '0200')) await symlink(path.join(MIGRATIONS, f), path.join(before, f));
    await migrate(roleUrl('owner', BEFORE_0200), before);
    await admin(async (c) => {
      await c.query("set session_replication_role = 'replica'");
      await c.query("insert into organisation (id, name, kind) values ($1, 'Managers Co', 'company')", [org]);
      await c.query("insert into project (id, org_id, name, code, starts_on, finishes_on, progress_kept_from) values ($1, $2, 'Stands', 'STA', '2027-01-03', '2027-12-30', '2027-01-03')", [project, org]);
      await c.query("insert into party (id, org_id, project_id, name, kind) values ($1, $3, $4, 'Managers Co', 'internal'), ($2, $3, $4, 'The client', 'client')", [ours, theirs, org, project]);
      for (const [who, name, role] of [[runs, 'runs', 'manager'], [helps, 'helps', 'co_manager']] as const) {
        await c.query('insert into app_user (id, email, name) values ($1, $2, $3)', [who, `${name}@managers.example`, name]);
        await c.query("insert into membership (id, org_id, user_id, role) values (gen_random_uuid(), $1, $2, 'member')", [org, who]);
        await c.query('insert into project_member (id, org_id, project_id, user_id, role, party_id) values (gen_random_uuid(), $1, $2, $3, $4::project_role, $5)', [org, project, who, role, ours]);
      }
      for (const [name, row] of Object.entries(rows)) {
        const [person, client] = [crypto.randomUUID(), name === 'client'];
        await c.query('insert into person (id, org_id, project_id, party_id, name, user_id) values ($1, $2, $3, $4, $5, $6)', [person, org, project, client ? theirs : ours, name, client ? null : helps]);
        await c.query("insert into stakeholder (id, org_id, project_id, person_id, party_id, state, origin, confirmed_by, confirmed_at, created_by) values ($1, $2, $3, $4, $5, 'confirmed', 'team', $6, now(), $6)", [row, org, project, person, client ? theirs : ours, runs]);
      }
      // The manager wrote of each, and the co-manager of the client and of themself.
      for (const [row, by] of [['helps', runs], ['again', runs], ['client', runs], ['client', helps], ['helps', helps]] as const) {
        await c.query("insert into stakeholder_assessment (id, org_id, project_id, stakeholder_id, attitude, assessed_by) values (gen_random_uuid(), $1, $2, $3, 'neutral', $4)", [org, project, rows[row], by]);
      }
    }, BEFORE_0200);
  }, 180_000);

  /** The rows whose assessments somebody reads, one for each. */
  const read = async (who: string): Promise<Row[]> => {
    const c = new pg.Client({ connectionString: roleUrl('app', BEFORE_0200) });
    await c.connect();
    try {
      await c.query("select set_config('app.user_id', $1, false), set_config('app.org_id', $2, false)", [who, org]);
      const found = (await c.query<{ stakeholder_id: string }>('select stakeholder_id from stakeholder_assessment')).rows;
      return found.map((r) => (Object.keys(rows) as Row[]).find((name) => rows[name] === r.stakeholder_id)!).sort();
    } finally {
      await c.end();
    }
  };

  it('all stays, and the co-manager, who read it all before, reads nothing of themself after it', async () => {
    const all = ['again', 'client', 'client', 'helps', 'helps'];
    expect([await read(runs), await read(helps)]).toEqual([all, all]);
    await migrate(roleUrl('owner', BEFORE_0200));
    expect([await read(runs), await read(helps)]).toEqual([all, ['client', 'client']]);
    expect(await admin(async (c) => (await c.query('select count(*)::int as n from stakeholder_assessment')).rows, BEFORE_0200)).toEqual([{ n: 5 }]);
  }, 180_000);
});
