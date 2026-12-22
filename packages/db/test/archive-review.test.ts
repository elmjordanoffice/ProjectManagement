/**
 * The archive's fixes after its review (migrations 0098 and 0099; docs/architecture.md section 3.15):
 * - the deletion sweep locks the project before it checks the deletion is still due, so a restore or a
 *   cancel that commits while it waits is never followed by the deletion;
 * - a write in progress cannot commit into a project archived while it ran: the guard reads the project
 *   row under a lock archiving's own lock waits for;
 * - every column that holds a stored file's key is listed once, and both the deletion's collecting and its
 *   "no other row uses it" check read that list, so a file the Library, a report template, the logo or an
 *   import still uses stays, and a project's imports go with it;
 * - a question asked about an archived project is still answered; the check is the worker's alone;
 * - export ZIPs are removed after their seven days; a file shared with a party of another project is refused.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { roleUrl } from '../scripts/env';
import { Conn, DEMO, OTHER, TEST_DB, U, prepareTestDatabase, type Query } from './harness';

let owner: Conn;
let app: Conn;
beforeAll(async () => {
  await prepareTestDatabase();
  owner = await Conn.open('owner');
  app = await Conn.open('app');
}, 60_000);
afterAll(async () => {
  await owner?.close();
  await app?.close();
});

const P = DEMO.project;
const ORG = DEMO.org;
const key = (c: string) => `${ORG}/${c.repeat(64)}`;

/** A connection of its own, for a second session that runs alongside the first. */
async function session(role: 'app' | 'owner', userId: string | null, orgId: string | null): Promise<{ q: Query; end: () => Promise<void> }> {
  const client = new pg.Client({ connectionString: roleUrl(role, TEST_DB) });
  await client.connect();
  await client.query('begin');
  await client.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [userId ?? '', orgId ?? '']);
  return { q: async (text, params) => (await client.query(text, params as unknown[])).rows, end: () => client.end() };
}

/** Waits until some session of the test database waits on a row lock, so the order of the two sessions is known. */
async function someoneWaits(): Promise<void> {
  const until = Date.now() + 10_000;
  for (;;) {
    const [{ n }] = (await owner.as(null, null, (q) => q('select count(*)::int as n from pg_locks where not granted')))! as [{ n: number }];
    if (n > 0) return;
    if (Date.now() > until) throw new Error('no session waited on the lock');
    await new Promise((r) => setTimeout(r, 25));
  }
}

const settle = <T>(p: Promise<T>) => p.then((v) => ({ ok: true as const, v }), (e: Error) => ({ ok: false as const, e: e.message }));

async function archiveDemo(): Promise<void> {
  await owner.commitAs(null, null, (q) => q("update project set phase = 'closing' where id = $1", [P]));
  await app.commitAs(U.layla.id, ORG, (q) => q("select app.archive_project($1, 'Closed early for the test.', '{}'::jsonb)", [P]));
}
async function restoreDemo(): Promise<void> {
  await app.commitAs(U.layla.id, ORG, (q) => q("select app.restore_project($1, 'Back for the test.', '{}'::uuid[], null)", [P]));
}
async function requestDeletion(): Promise<void> {
  await app.commitAs(U.faris.id, ORG, (q) => q("select set_config('app.today', '2034-03-11', true), app.request_project_deletion($1, 'Past its keeping period.')", [P]));
}

describe('a write in progress while the project is archived', () => {
  it('waits for the archiving and is then refused, never committed into the archived project', async () => {
    await owner.commitAs(null, null, (q) => q("update project set phase = 'closing' where id = $1", [P]));
    const archiving = await session('app', U.layla.id, ORG);
    const writer = await session('owner', null, null);
    try {
      await archiving.q("select app.archive_project($1, 'Closed while a write ran.', '{}'::jsonb)", [P]);
      const write = settle(writer.q('update plan_task set name = name where project_id = $1', [P]));
      await Promise.race([someoneWaits(), write]);
      await archiving.q('commit');
      const result = await write;
      expect(result.ok ? 'written' : result.e).toBe('projectArchived');
      await writer.q('rollback');
    } finally {
      await archiving.end();
      await writer.end();
      await restoreDemo();
    }
  });
});

describe('the deletion sweep and a restore or a cancel committed while it ran', () => {
  it('deletes nothing once the project was restored while the sweep waited for it', async () => {
    await archiveDemo();
    await requestDeletion();
    const restoring = await session('app', U.layla.id, ORG);
    const sweep = await session('app', null, null);
    try {
      await restoring.q("select app.restore_project($1, 'Needed again.', '{}'::uuid[], null)", [P]);
      const deleting = settle(sweep.q("select * from app.delete_project($1, '2034-04-10')", [P]));
      await Promise.race([someoneWaits(), deleting]);
      await restoring.q('commit');
      const result = await deleting;
      expect(result.ok ? 'deleted' : result.e).toBe('notDue');
      await sweep.q('rollback');
    } finally {
      await restoring.end();
      await sweep.end();
    }
    await owner.as(null, null, async (q) => expect(await q('select archived_at from project where id = $1', [P])).toEqual([{ archived_at: null }]));
  });

  it('deletes nothing once the owner cancelled while the sweep waited for it', async () => {
    await archiveDemo();
    await requestDeletion();
    const cancelling = await session('app', U.faris.id, ORG);
    const sweep = await session('app', null, null);
    try {
      await cancelling.q('select app.cancel_project_deletion($1)', [P]);
      const deleting = settle(sweep.q("select * from app.delete_project($1, '2034-04-10')", [P]));
      await Promise.race([someoneWaits(), deleting]);
      await cancelling.q('commit');
      const result = await deleting;
      expect(result.ok ? 'deleted' : result.e).toBe('notDue');
      await sweep.q('rollback');
    } finally {
      await cancelling.end();
      await sweep.end();
    }
    await owner.as(null, null, async (q) => expect(await q('select count(*)::int as n from project where id = $1', [P])).toEqual([{ n: 1 }]));
    await restoreDemo();
  });
});

describe('the jobs of an archived project', () => {
  it('still answers a question asked about it, leaves its other jobs alone, and is the worker’s check alone', async () => {
    const question = await owner.commitAs(null, null, async (q) => {
      const [{ id }] = (await q(
        "insert into ask_question (id, org_id, project_id, asked_by, scope, question, language) values (app.uuidv7(), $1, $2, $3, 'project', 'When does warranty end?', 'en') returning id",
        [ORG, P, U.hana.id],
      )) as [{ id: string }];
      return id;
    });
    await archiveDemo();
    try {
      await app.as(null, null, async (q) => {
        expect((await q("select app.job_on_archived_project('answer_question', $1) as yes", [question]))[0]!.yes).toBe(false);
        expect((await q("select app.job_on_archived_project('parse_document', $1) as yes", [DEMO.docContract]))[0]!.yes).toBe(true);
        expect((await q("select app.job_on_archived_project('suggest_approach', $1) as yes", [P]))[0]!.yes).toBe(true);
        expect((await q("select app.job_on_archived_project('export_archive', $1) as yes", [P]))[0]!.yes).toBe(false);
      });
      // A person signed in learns nothing from it about any project, in any organisation.
      await app.as(U.hana.id, ORG, async (q) => expect(q("select app.job_on_archived_project('parse_document', $1)", [DEMO.docContract])).rejects.toThrow(/only the worker/));
      await app.as(OTHER.pm.id, OTHER.org, async (q) => expect(q("select app.job_on_archived_project('parse_document', $1)", [DEMO.docContract])).rejects.toThrow(/only the worker/));
    } finally {
      await restoreDemo();
    }
  });

  it('names the table of every job kind’s subject, so no job reads every table of the project', async () => {
    await owner.as(null, null, async (q) => {
      const [{ d }] = (await q("select pg_get_constraintdef(oid) as d from pg_constraint where conname = 'job_kind_check'")) as [{ d: string }];
      const kinds = [...d.matchAll(/'([a-z_]+)'::text/g)].map((m) => m[1]!);
      const named = new Map((await q('select kind, table_name from job_subject_table')).map((r) => [r.kind as string, r.table_name as string]));
      expect(kinds.filter((k) => !named.has(k))).toEqual([]);
      for (const [kind, table] of named) {
        const cols = (await q("select column_name from information_schema.columns where table_schema = 'public' and table_name = $1", [table])).map((r) => r.column_name as string);
        expect([kind, table, table === 'project' || cols.includes('project_id'), cols.includes('id')]).toEqual([kind, table, true, true]);
      }
    });
  });
});

describe('a file added to the archive', () => {
  it('is shared only with the project’s own parties, as changing its sharing is', async () => {
    const file = (parties: string[]) =>
      JSON.stringify({ fileKey: key('a'), sha256: 'a'.repeat(64), fileName: 'note.pdf', size: 10, contentType: 'application/pdf', textState: 'text', kind: 'correspondence', title: 'A note', lifecycle: 'received', tags: [], roles: [], parties });
    await app.as(U.hana.id, ORG, (q) => expect(q('select app.add_archive_file($1, $2::jsonb)', [P, file([OTHER.party])])).rejects.toThrow(/unknownParty/));
    await app.as(U.hana.id, ORG, async (q) => expect(await q('select app.add_archive_file($1, $2::jsonb) as id', [P, file([DEMO.partyClient])])).toHaveLength(1));
  });
});

describe('the archive export after its seven days', () => {
  it('is marked expired by the worker’s sweep alone, which hands back its file to remove', async () => {
    const id = await owner.commitAs(null, null, async (q) => {
      const [{ id }] = (await q(
        "insert into archive_export (id, org_id, project_id, requested_by, language, state, file_key, sha256, size_bytes, item_count, made_at, expires_at) values (app.uuidv7(), $1, $2, $3, 'en', 'ready', $4, $5, 10, 1, now() - interval '8 days', now() - interval '1 day') returning id",
        [ORG, P, U.hana.id, key('e'), 'e'.repeat(64)],
      )) as [{ id: string }];
      return id;
    });
    await app.as(U.hana.id, ORG, async (q) => expect(q('select * from app.expire_archive_exports(now())')).rejects.toThrow(/only the sweep/));
    const keys = await app.commitAs(null, null, async (q) => (await q('select file_key from app.expire_archive_exports(now())')).map((r) => r.file_key));
    expect(keys).toEqual([key('e')]);
    await owner.as(null, null, async (q) => expect(await q('select state, file_key from archive_export where id = $1', [id])).toEqual([{ state: 'expired', file_key: null }]));
    // Once expired, the sweep finds it no more.
    expect(await app.commitAs(null, null, async (q) => q('select file_key from app.expire_archive_exports(now())'))).toEqual([]);
  });
});

describe('the stored files a deletion removes', () => {
  /** Columns named like a key that hold no stored file: facts' keys, rows' own keys and hashes. */
  const NOT_FILES = new Set([
    'acceptance.deemed_fact_key', 'acceptance.pay_fact_key', 'assistant_action.input_key', 'communication_item.obligation_fact_key', 'contract_setup.pay_fact_key',
    'due_rule.anchor_fact_key', 'due_rule.fact_fact_key', 'due_rule.silence_fact_key', 'gap_check_answer.subject_key', 'outgoing.trigger_fact_key',
    'people_prompt.signal_key', 'plan_task.external_key', 'progress_draft.evidence_key', 'quality_check.criterion_fact_key', 'quality_check.deliverable_fact_key',
    'quality_check.subject_key', 'raci_assignment.deliverable_fact_key', 'raci_assignment.subject_key', 'readiness_mark.key', 'record_link.from_fact_key',
    'record_link.to_fact_key', 'register_entry.moment_key', 'rehearsal_sign.key', 'report_figure.key', 'status_snapshot.evidence_key',
    // The list itself.
    'file_key_column.json_key',
    // Phase 4b: a Not heard yet line's key (its kind and record), and the private review's habit from the fixed list.
    'not_heard_answer.line_key',
    'private_review.habit_key',
    // Phase 5c: the fingerprint of what a project's portfolio figures were worked out from.
    'portfolio_figures.evidence_key',
    // Step 3g-a: the fingerprint of the messages and words a proposal rests on.
    'message_proposal.words_key',
    // Step 3g-a: digests of the words of a title that gave way, to know the same promise by.
    'message_proposal.title_key',
  ]);

  it('lists every column that holds a stored file’s key, found from the catalog by its name', async () => {
    await owner.as(null, null, async (q) => {
      const keyish = (
        await q(
          `select c.table_name || '.' || c.column_name as c from information_schema.columns c join information_schema.tables t using (table_schema, table_name)
           where c.table_schema = 'public' and t.table_type = 'BASE TABLE' and c.column_name ~ '(^|_)keys?$' order by 1`,
        )
      ).map((r) => r.c as string);
      const listed = new Set((await q('select table_name || \'.\' || column_name as c from file_key_column')).map((r) => r.c as string));
      expect(keyish.filter((c) => !NOT_FILES.has(c) && !listed.has(c))).toEqual([]);
      // The Library's template file keeps its key inside its fields.
      expect((await q("select json_key from file_key_column where table_name = 'knowledge_item'")).map((r) => r.json_key)).toEqual(['fileKey']);
      for (const c of listed) expect([c, NOT_FILES.has(c)]).toEqual([c, false]);
    });
  });

  it('removes the project’s imports’ files and keeps those the Library, a report template or the logo still use', async () => {
    await owner.commitAs(null, null, async (q) => {
      for (const [c, title] of [['1', 'Logo source'], ['2', 'Template source'], ['3', 'Report template source'], ['6', 'Own file']] as const) {
        await q(
          "insert into source_document (id, org_id, project_id, kind, title, language, status, file_key, sha256, file_name, purpose, file_kind, lifecycle) values (app.uuidv7(), $1, $2, 'other', $3, 'en', 'stored', $4, $5, 'f.pdf', 'archive', 'other', 'received')",
          [ORG, P, title, key(c), c.repeat(64)],
        );
      }
      await q('update organisation set logo_key = $2, logo_sha256 = $3, logo_type = $4 where id = $1', [ORG, key('1'), '1'.repeat(64), 'image/png']);
      await q(
        "insert into knowledge_item (id, org_id, kind, title, body, fields, keeper_id, created_by, updated_by) values (app.uuidv7(), $1, 'template_file', 'Handover form', '', $2::jsonb, $3, $3, $3)",
        [ORG, JSON.stringify({ fileKey: key('2'), fileName: 'form.docx', contentType: 'application/octet-stream', sizeBytes: 10, sha256: '2'.repeat(64) }), U.hana.id],
      );
      await q("insert into report_template (id, org_id, name, file_key, sha256, file_type, fields, language, uploaded_by) values (app.uuidv7(), $1, 'Monthly', $2, $3, 'docx', '{project.name}', 'en', $4)", [
        ORG, key('3'), '3'.repeat(64), U.hana.id,
      ]);
      await q("insert into cost_import (id, org_id, project_id, file_key, sha256, file_name, mapping, rows_read, rows_kept, imported_by) values (app.uuidv7(), $1, $2, $3, $4, 'costs.xlsx', '{}', 0, 0, $5)", [
        ORG, P, key('4'), '4'.repeat(64), U.hana.id,
      ]);
      await q(
        "insert into jira_import (id, org_id, project_id, file_key, sha256, file_name, format, choices, issues_read, issues_imported, issues_here, left_out, tasks, imported_by) values (app.uuidv7(), $1, $2, $3, $4, 'jira.csv', 'csv', '{}', 1, 1, 0, '{}', '{}', $5)",
        [ORG, P, key('5'), '5'.repeat(64), U.hana.id],
      );
    });
    await archiveDemo();
    await requestDeletion();
    const removed = await app.commitAs(null, null, async (q) => (await q("select file_key from app.delete_project($1, '2034-04-10')", [P])).map((r) => r.file_key as string));
    expect(removed).toEqual(expect.arrayContaining([key('4'), key('5'), key('6')]));
    for (const still of [key('1'), key('2'), key('3')]) expect([still, removed.includes(still)]).toEqual([still, false]);
  });
});
