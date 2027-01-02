/**
 * What the database says of a change (migration 0226) and whom it says it to: every table that somebody's open page shows says
 * so, whoever may read a row of it hears of it, and what is said holds no more than ids.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb, createPool, DEMO, type Db } from '@almodeer/db';
import { Conn, prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { insertTeamBenefit } from '../../../packages/db/test/benefits-fixture';
import { addObserver, insertRegisterFixture, OBSERVER } from '../../../packages/db/test/registers-fixture';
import { roleUrl } from '../../../packages/db/scripts/env';
import { heardBy, hearsOf, type Audience } from '../src/live/hears';

const P = DEMO.project;
const ORG = DEMO.org;
const U = DEMO.users;

/** The tables whose changes say nothing, each with why no open page is the worse for it. */
const SAYS_NOTHING: Record<string, string> = {
  announcement_read: 'a person’s own "Got it", which changes nobody else’s page',
  archive_export: 'the page of its own export asks for it while it is made',
  archive_guard_exemption: 'the database’s own',
  archive_write_grant: 'the database’s own',
  ask_question: 'a person’s own question to Almodeer, which their page waits for',
  assistant_action_event: 'written with the assistant action it is of, which says so',
  audit_event: 'written with what it is a record of, which says so',
  benefit_measure_grant: 'the database’s own',
  channel_place: 'how far a person has read, which changes nobody else’s page',
  citation: 'written with the finding it is of, which says so',
  closure_pack_export: 'the page of its own export asks for it while it is made',
  conversation_channel: 'the conversation says it on its own channel',
  conversation_file_removed: 'the conversation says it on its own channel',
  deputy_day: 'what Deputy used in a day, which no page shows',
  document_text: 'written while a file is read, and the file says when that is done',
  extraction_rejection: 'kept of a reading for whoever looks into it',
  file_key_column: 'the database’s own',
  import_upload: 'a person’s own upload, before it is anything of the project’s',
  job: 'the work itself says what it made',
  job_subject_table: 'the database’s own',
  job_turn: 'the database’s own',
  knowledge_upload: 'a person’s own upload, before it is anything of the organisation’s',
  last_seen: 'when a person was here, which nobody else is shown',
  message: 'the conversation says it on its own channel',
  message_file: 'the conversation says it on its own channel',
  message_mention: 'written with the message it is in, which says so',
  message_proposal: 'the conversation says it on its own channel',
  message_ref: 'written with the message it is in, which says so',
  new_project_file: 'a person’s own, before there is a project',
  paper_file: 'the file of a paper as it was first taken along, which no page shows',
  passage: 'written while a file is read, and the file says when that is done',
  past_member: 'written as somebody leaves, which says so',
  people_prompt: 'a person’s own, and is said where it is answered',
  private_review: 'one person’s own, and nobody else is told that it is there',
  private_review_made: 'one person’s own, and nobody else is told that it is there',
  progress_restore_grant: 'the database’s own',
  project_tombstone: 'written as a project is deleted, which says so',
  removed_line: 'written with the line that was removed, which says so',
  report_question: 'a person’s own question of a report, which their page waits for',
  schema_migration: 'the database’s own',
  task_comment_mention: 'written with the comment it is in, which says so',
  task_move: 'written with the task that moved, which says so',
  task_progress_event: 'written with the task it is of, which says so',
};

let owner: pg.Client;
let listener: pg.Client;
let as: Conn;
let db: Db;
let pool: pg.Pool;
let said: Record<string, unknown>[] = [];

beforeAll(async () => {
  await prepareTestDatabase();
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  await insertRegisterFixture(owner);
  await insertTeamBenefit(owner);
  await addObserver(owner);
  listener = new pg.Client({ connectionString: roleUrl('app', TEST_DB) });
  await listener.connect();
  listener.on('notification', ({ payload }) => void said.push(JSON.parse(payload!) as Record<string, unknown>));
  await listener.query('listen almodeer_plan');
  as = await Conn.open('app');
  pool = createPool(roleUrl('app', TEST_DB));
  db = createDb(pool);
}, 60_000);

afterAll(async () => {
  await owner?.end();
  await listener?.end();
  await as?.close();
  await pool?.end();
});

/** The tables that say what changes, and for whom. */
async function audiences(): Promise<Map<string, Audience>> {
  const { rows } = await owner.query<{ at: string; args: string | null }>(
    `select t.tgrelid::regclass::text as at, split_part(encode(t.tgargs, 'escape'), '\\000', 1) as args from pg_trigger t
     where t.tgfoid in ('app.notify_plan()'::regprocedure, 'app.notify_project()'::regprocedure, 'app.notify_organisation()'::regprocedure, 'app.notify_name()'::regprocedure)`,
  );
  return new Map(rows.map(({ at, args }) => [at, (args || (at === 'project' ? 'all' : 'org')) as Audience]));
}

/** What is said of one committed step. Notifications come before the answer to a query sent after them. */
async function hears(step: () => Promise<unknown>): Promise<Record<string, unknown>[]> {
  said = [];
  await step();
  await listener.query('select 1');
  return [...new Map(said.map((s) => [JSON.stringify(s), s])).values()];
}

describe('a change', () => {
  it('is said of every table, but for those whose reason is written here', async () => {
    const tables = (await owner.query<{ name: string }>("select relname as name from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r', 'p') order by 1")).rows.map((r) => r.name);
    const says = await audiences();
    expect(tables.filter((t) => !says.has(t) && !(t in SAYS_NOTHING))).toEqual([]);
    expect(Object.keys(SAYS_NOTHING).filter((t) => says.has(t) || !tables.includes(t))).toEqual([]);
  });

  it('is heard by whoever may read a row of what changed', async () => {
    // The three whose own id is what the rest name, and whatever is read through its functions alone.
    const { rows: direct } = await owner.query<{ name: string }>("select relname as name from pg_class where relnamespace = 'public'::regnamespace and relname not in ('project', 'organisation', 'app_user') and has_table_privilege('almodeer_app', oid, 'select')");
    const says = [...(await audiences())].filter(([table]) => direct.some((t) => t.name === table));
    const read: string[] = [];
    const missed: string[] = [];
    for (const [name, { id }] of Object.entries({ ...U, observer: OBSERVER })) {
      const mine = (await hearsOf(db, { userId: id, orgId: ORG }))!;
      for (const [table, audience] of says) {
        // Their own membership is said to them as who they are.
        const others = table === 'membership' ? ' where user_id <> app.user_id()' : '';
        const rows = await as.as(id, ORG, (q) => q(`select distinct ${audience === 'org' ? 'null' : 'project_id'} as project from ${table}${others}`));
        for (const row of rows as { project: string | null }[]) {
          read.push(table);
          if (!heardBy(mine, { project: row.project, for: audience })) missed.push(`${name} reads ${table} and isn’t told`);
        }
      }
    }
    expect(missed).toEqual([]);
    // A table that nobody reads a row of here proves nothing, so of what only the managers are told, its own rule says that it is theirs.
    expect(new Set(read).size).toBeGreaterThan(20);
    const { rows: rules } = await owner.query<{ name: string; rule: string }>("select polrelid::regclass::text as name, string_agg(pg_get_expr(polqual, polrelid), ' ') as rule from pg_policy where polcmd in ('r', '*') group by 1");
    const theirs = says.filter(([, audience]) => audience === 'managers').map(([table]) => table);
    expect(theirs.filter((table) => !rules.find((r) => r.name === table)?.rule.includes('app.manages_project(project_id)'))).toEqual([]);
  });

  it('is said with ids and whom it is for, and nothing of what it is', async () => {
    const heard = await hears(() => owner.query("update plan_task set name = name || ' again' where project_id = $1", [P]));
    expect(heard).toEqual([{ org: ORG, for: 'all', project: P }]);
  });

  it('of a pack is heard by the client it is for, and while it is written it says that somebody is writing', async () => {
    let pack: unknown;
    const made = await hears(async () => {
      pack = (await as.commitAs(U.layla.id, ORG, (q) => q("select app.prepare_closure_pack($1, $2, 'Closure pack', 'en', null) as id", [P, DEMO.partyClient])))[0]!.id;
    });
    expect(made).toEqual([{ org: ORG, for: 'all', project: P, by: U.layla.id }]);
    expect(await hears(() => owner.query("update outgoing set title = 'The closure pack' where id = $1", [pack]))).toEqual([{ org: ORG, for: 'all', project: P, words: true }]);
  });

  it('of a place on the project is said to whoever has it too', async () => {
    const role = (to: string) => hears(() => owner.query('update project_member set role = $3 where project_id = $1 and user_id = $2', [P, U.yousef.id, to]));
    expect(await role('observer')).toEqual([{ org: ORG, for: 'all', project: P }, { org: ORG, who: U.yousef.id }]);
    await role('team');
  });

  it('of who somebody is is said to them, and of a name to everyone in their organisations', async () => {
    const auth = new pg.Client({ connectionString: roleUrl('auth', TEST_DB) });
    await auth.connect();
    const { rows } = await auth.query<{ id: string }>("insert into auth.session (id, user_id, token, expires_at, created_at, updated_at) values (gen_random_uuid(), $1, 'a-session-of-the-test', now() + interval '1 day', now(), now()) returning id", [U.yousef.id]);
    expect(await hears(() => auth.query('delete from auth.session where id = $1', [rows[0]!.id]))).toEqual([{ who: U.yousef.id }]);
    await auth.end();
    expect(await hears(() => owner.query('update app_user set email_verified = email_verified where id = $1', [U.yousef.id]))).toEqual([]);
    expect(await hears(() => owner.query("update app_user set name = name || '.' where id = $1", [U.yousef.id]))).toEqual([{ org: ORG, for: 'org' }]);
  });
});
