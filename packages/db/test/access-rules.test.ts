/**
 * The rules every row is asked, rewritten so a connection keeps their plan (migration 0142): who the reader
 * is, what of a project they read, and how a milestone stands. Each answers as the text it replaced, read here
 * from the migration that last wrote it and set up beside it: for everyone, in both organisations and in none,
 * on every project, party, person, document and task, with access that has ended, a member who has left the
 * organisation, and milestones delivered, sent back, accepted and done among them.
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { planId } from '../seed/plan';
import { Conn, DEMO, OTHER, prepareTestDatabase, U, type Query } from './harness';

const MIGRATIONS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../migrations');

/** Each rule, the migration that last wrote it before 0142, and what it is asked of. */
const RULES = [
  ['org_role', '0002_security.sql', null],
  ['project_role', '0082_3h_archive_functions.sql', 'project'],
  ['can_see_project', '0002_security.sql', 'project'],
  ['manages_project', '0003_reading.sql', 'project'],
  ['sees_plan', '0004_plan.sql', 'project'],
  ['guest_party', '0082_3h_archive_functions.sql', 'project'],
  ['party_visible', '0002_security.sql', 'party'],
  ['is_me', '0006_commitments.sql', 'person'],
  ['in_my_party', '0006_commitments.sql', 'person'],
  ['document_access', '0007_invitations.sql', 'source_document'],
  ['milestone_met', '0127_party_truth.sql', 'plan_task'],
  ['milestone_delivered_day', '0127_party_truth.sql', 'plan_task'],
  ['milestone_waiting_since', '0127_party_truth.sql', 'plan_task'],
  ['milestone_done_day', '0127_party_truth.sql', 'plan_task'],
  ['milestone_done_on', '0111_5_join.sql', 'plan_task'],
] as const;

/** The function as a migration wrote it, in a schema of its own, asking the others as they were written too. */
async function written(name: string, file: string): Promise<string> {
  const text = await readFile(path.join(MIGRATIONS, file), 'utf8');
  const from = text.search(new RegExp(`create (or replace )?function app\\.${name}\\(`));
  const body = text.indexOf('$$', text.indexOf('$$', from) + 2);
  let made = text.slice(from, body + 2).replace(/^create function/, 'create or replace function');
  for (const [other] of RULES) made = made.replaceAll(`app.${other}(`, `written.${other}(`);
  return made;
}

let owner: Conn;
beforeAll(async () => {
  await prepareTestDatabase();
  owner = await Conn.open('owner');
}, 60_000);
afterAll(async () => owner?.close());

const delivery = (n: number) => `01a2309e-9c00-7000-8000-0000000014${String(n).padStart(2, '0')}`;

/** What the demo lacks: access that has ended, someone no longer in the organisation, and milestones at each stage. */
async function moreCases(q: Query): Promise<void> {
  await q('update project_member set access_ended_at = now() where project_id = $1 and user_id = $2', [DEMO.project, U.rami.id]);
  await q('delete from membership where org_id = $1 and user_id = $2', [DEMO.org, U.salma.id]);
  const milestones = (await q('select id from plan_task where project_id = $1 and duration = 0 and owed_to_party_id is not null order by position', [DEMO.project])).map((r) => r.id as string);
  const stages = ["'delivered', null, null, null", "'defects', '2027-02-24', null, null", "'accepted', null, '2027-03-01', 'letter'"];
  expect(milestones.length).toBeGreaterThanOrEqual(stages.length);
  for (const [n, stage] of stages.entries()) {
    await q('delete from acceptance where task_id = $1', [milestones[n]!]);
    await q(
      `insert into acceptance (id, org_id, project_id, task_id, party_id, delivered_on, recorded_by, status, defects_on, accepted_on, evidence)
       select $1, org_id, project_id, id, owed_to_party_id, '2027-02-20', $3, ${stage} from plan_task where id = $2`,
      [delivery(n), milestones[n]!, U.layla.id],
    );
  }
  await q("update plan_task set percent_complete = 100, status = 'done', actual_finish_on = '2027-03-02' where id = $1", [planId('sdd')]);
}

describe('the access rules with a kept plan', () => {
  it('answer everyone as the text they replaced', () =>
    owner.as(null, null, async (q) => {
      await q('create schema written');
      // Two passes: a function in SQL is checked when it is made, so those it asks are there by the second.
      await q('set local check_function_bodies = off');
      for (const [name, file] of RULES) await q(await written(name, file));
      const people = [...(await q('select id from app_user')).map((r) => r.id as string), ''];
      expect(people.length).toBeGreaterThan(10);
      const seen = new Map<string, Set<string>>();
      // The demo as it stands, then with what it lacks.
      for (const more of [false, true]) {
        if (more) await moreCases(q);
        for (const org of [DEMO.org, OTHER.org, '']) {
          for (const user of people) {
            await q("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [user, org]);
            for (const [name, , table] of RULES) {
              const args = name === 'in_my_party' ? 't.id, t.project_id' : table ? 't.id' : '';
              const rows = await q(`select ${table ? 't.id' : 'null'} as id, app.${name}(${args})::text as now, written.${name}(${args})::text as was ${table ? `from ${table} t` : ''}`);
              expect([user, org, name, rows.filter((r) => r.now !== r.was)]).toEqual([user, org, name, []]);
              for (const r of rows) seen.set(name, (seen.get(name) ?? new Set()).add(String(r.now)));
            }
          }
        }
      }
      // Each rule was asked where it says yes and where it says no, or gives something and nothing.
      for (const [name] of RULES) expect([name, seen.get(name)!.size > 1]).toEqual([name, true]);
      expect([...seen.get('project_role')!].sort()).toEqual(['client_rep', 'co_manager', 'manager', 'null', 'sponsor', 'team', 'vendor_rep']);
      expect([...seen.get('document_access')!].sort()).toEqual(['content', 'metadata', 'none']);
    }));

  it('may be asked by the app where they could be before, and by no one else', () =>
    owner.as(null, null, async (q) => {
      const [asked] = await q("select has_function_privilege('almodeer_app', 'app.sees_plan(uuid)', 'execute') as rule, has_function_privilege('almodeer_app', 'app.milestone_met(uuid)', 'execute') as inner");
      expect(asked).toEqual({ rule: true, inner: false });
    }));
});
