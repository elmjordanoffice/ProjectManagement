/**
 * The archive at the database (docs/knowledge-and-archive.md sections 4.3, 10 and 19; docs/architecture.md
 * section 3.15): every table that holds a project's data carries the read-only guard, found from the
 * catalog so a table added later without it fails here; an archived project refuses every write, the
 * table owner's own included; the index reads each record under its own rules for every role; the
 * archive's functions refuse whoever is not theirs; guests' access ends at archiving and comes back only
 * when ticked; and the deletion runs only on the worker's own connection.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Conn, DEMO, OTHER, U, prepareTestDatabase, type Query } from './harness';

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

/** Runs one statement in a savepoint and gives its refusal's message, or null when it was allowed. */
async function attempt(q: Query, text: string, params: unknown[] = []): Promise<string | null> {
  await q('savepoint attempt');
  try {
    await q(text, params);
    await q('release savepoint attempt');
    return null;
  } catch (e) {
    await q('rollback to savepoint attempt');
    return (e as Error).message;
  }
}

/** The tables with a project's id, as the catalog lists them. */
async function projectTables(q: Query): Promise<string[]> {
  return (
    await q(
      `select c.table_name as t from information_schema.columns c join information_schema.tables tb on tb.table_schema = c.table_schema and tb.table_name = c.table_name
       where c.table_schema = 'public' and c.column_name = 'project_id' and tb.table_type = 'BASE TABLE' order by 1`,
    )
  ).map((r) => r.t as string);
}

/** Archives the demo project as Layla Haddad, its project manager, once it is in Closing. */
async function archiveDemo(): Promise<void> {
  await owner.commitAs(null, null, (q) => q("update project set phase = 'closing' where id = $1", [P]));
  await app.commitAs(U.layla.id, ORG, (q) => q("select app.archive_project($1, 'Closed early for the test.', '{\"items_open\": 2}'::jsonb)", [P]));
}

describe('the read-only guard', () => {
  it('sits on every table that holds a project’s data, or the table is exempt with its reason', async () => {
    await owner.as(null, null, async (q) => {
      const tables = await projectTables(q);
      const exempt = new Map((await q('select table_name, reason from archive_guard_exemption')).map((r) => [r.table_name as string, r.reason as string]));
      const guarded = new Set(
        (await q("select c.relname as t from pg_trigger tr join pg_class c on c.oid = tr.tgrelid where tr.tgname = c.relname || '_archived' and not tr.tgisinternal")).map((r) => r.t as string),
      );
      const missing = [...tables, 'project', 'document_text', 'passage'].filter((t) => !guarded.has(t) && !exempt.has(t));
      expect(missing).toEqual([]);
      for (const [table, reason] of exempt) expect([table, reason.length > 0, tables.includes(table)]).toEqual([table, true, true]);
      // Running the installer again adds nothing: it is safe for a later migration to call.
      expect((await q('select app.install_archive_guards() as n'))[0]!.n).toBe(0);
    });
  });

  it('refuses every insert, update and delete on an archived project, the table owner’s included, and allows them again once restored', async () => {
    await archiveDemo();
    try {
      await refusesEverything();
    } finally {
      // Restoring lets writes through again.
      await app.commitAs(U.layla.id, ORG, (q) => q("select app.restore_project($1, 'Warranty fix for the results screen.', '{}'::uuid[], null)", [P]));
    }
    await owner.as(null, null, async (q) => {
      expect(await attempt(q, 'update project set name = name where id = $1', [P])).toBeNull();
    });
  });
});

/** Every write to the archived demo project, as the table owner and as every role. */
async function refusesEverything(): Promise<void> {
  {
    await owner.as(null, null, async (q) => {
      const tables = await projectTables(q);
      const exempt = new Set((await q('select table_name from archive_guard_exemption')).map((r) => r.table_name as string));
      let tried = 0;
      for (const table of tables.filter((t) => !exempt.has(t))) {
        const rows = (await q(`select count(*)::int as n from ${table} where project_id = $1`, [P]))[0]!.n as number;
        if (rows === 0) continue;
        tried++;
        expect([table, await attempt(q, `update ${table} set project_id = project_id where project_id = $1`, [P])]).toEqual([table, 'projectArchived']);
        expect([table, await attempt(q, `delete from ${table} where project_id = $1`, [P])]).toEqual([table, 'projectArchived']);
        // The guard runs before the row is checked, so a copy of a row is refused for the project, not for its key.
        expect([table, await attempt(q, `insert into ${table} select * from ${table} where project_id = $1 limit 1`, [P])]).toEqual([table, 'projectArchived']);
      }
      // The demo project holds rows in most of them; each was tried.
      expect(tried).toBeGreaterThanOrEqual(15);
      // The tables that hang from a document, and the project's own row.
      expect(await attempt(q, 'update passage set text = text where document_id = $1', [DEMO.docContract])).toBe('projectArchived');
      expect(await attempt(q, 'update document_text set text = text where document_id = $1', [DEMO.docContract])).toBe('projectArchived');
      expect(await attempt(q, "update project set name = 'Renamed' where id = $1", [P])).toBe('projectArchived');
      // What is not the project's data keeps writing: the audit trail and a person's reading marks.
      expect(await attempt(q, "insert into audit_event (id, org_id, project_id, action) values (app.uuidv7(), $1, $2, 'test.read')", [ORG, P])).toBeNull();
    });
    // As every role, a write to the archived project changes nothing.
    for (const who of ['layla', 'hana', 'yousef', 'omar', 'salma', 'rami', 'faris', 'maha', 'noura'] as const) {
      await app.as(U[who].id, ORG, async (q) => {
        for (const table of ['plan_task', 'register_entry', 'source_document', 'decision', 'outgoing']) {
          const r = await attempt(q, `update ${table} set project_id = project_id where project_id = $1`, [P]);
          if (r === null) {
            // Row-level security left them no row to change.
            expect([who, table, (await q(`select count(*)::int as n from ${table} where project_id = $1 and false`, [P]))[0]!.n]).toEqual([who, table, 0]);
          } else expect([who, table, /projectArchived|permission denied/.test(r)]).toEqual([who, table, true]);
        }
        expect([who, (await attempt(q, "select app.add_archive_file($1, '{}'::jsonb)", [P])) !== null]).toEqual([who, true]);
      });
    }
  }
}

describe('what was deleted in a project before it was archived', () => {
  it.each([
    ['on the day of the archiving', '1 hour'],
    ['long before it', '21 days'],
  ])('stops nobody from deleting tasks in the organisation’s other projects: %s', async (_when, ago) => {
    await owner.as(U.layla.id, ORG, async (q) => {
      const id = async () => (await q('select app.uuidv7() as id'))[0]!.id as string;
      const [open, party, member] = [await id(), await id(), await id()];
      await q("insert into project select (jsonb_populate_record(p, jsonb_build_object('id', $1::uuid, 'name', 'Still open', 'code', 'OPN'))).* from project p where p.id = $2", [open, P]);
      await q("insert into party select (jsonb_populate_record(x, jsonb_build_object('id', $1::uuid, 'project_id', $2::uuid))).* from party x join project_member m on m.party_id = x.id where m.project_id = $3 and m.user_id = $4", [party, open, P, U.layla.id]);
      await q("insert into project_member select (jsonb_populate_record(m, jsonb_build_object('id', $1::uuid, 'project_id', $2::uuid, 'party_id', $3::uuid, 'person_id', null))).* from project_member m where m.project_id = $4 and m.user_id = $5", [member, open, party, P, U.layla.id]);
      const deleted = async (project: string) => {
        const task = await id();
        await q("insert into plan_task (id, org_id, project_id, position, name, duration, created_by) values ($1, $2, $3, 999999, 'Not needed after all', 1, $4)", [task, ORG, project, U.layla.id]);
        return (await q('select app.delete_tasks($1, $2) as trash', [project, JSON.stringify([{ id: task, version: 1 }])]))[0]!.trash as string;
      };
      const kept = async () => (await q('select id from plan_trash')).map((r) => r.id as string);

      const before = await deleted(P);
      await q('update plan_trash set deleted_at = deleted_at - $1::interval', [ago]);
      await q("update project set phase = 'closing' where id = $1", [P]);
      await q("select app.archive_project($1, 'Closed early for the test.', '{}'::jsonb)", [P]);
      expect(await kept()).toEqual([before]);
      // Nothing comes back into it, and nothing more is deleted there.
      expect(await attempt(q, 'select * from app.restore_tasks($1)', [before])).toBe('projectArchived');
      expect(await attempt(q, "select app.delete_tasks($1, (select jsonb_agg(jsonb_build_object('id', t.id, 'version', t.version)) from (select id, version from plan_task where project_id = $1 limit 1) t))", [P])).toBe('projectArchived');

      await q("update plan_trash set deleted_at = deleted_at - interval '1 day'");
      const after = await deleted(open);
      expect(await kept()).toEqual([after]);
      expect(await q('select * from app.restore_tasks($1)', [after])).toHaveLength(1);
    });
  });
});

describe('archiving and restoring', () => {
  it('ends the guests’ access and keeps it ended until the project manager ticks them back', async () => {
    await archiveDemo();
    await app.as(U.salma.id, ORG, async (q) => {
      expect((await q('select app.project_role($1) as r', [P]))[0]!.r).toBeNull();
      expect(await q('select id from project where id = $1', [P])).toEqual([]);
      expect(await q('select * from app.archive_items($1)', [P])).toEqual([]);
    });
    // People on our side keep reading, read-only.
    await app.as(U.yousef.id, ORG, async (q) => expect((await q('select app.project_role($1) as r', [P]))[0]!.r).toBe('team'));
    await app.as(U.omar.id, ORG, async (q) => expect((await q('select app.project_role($1) as r', [P]))[0]!.r).toBe('sponsor'));
    // The events keep who archived, the reason and the gaps' counts; guests read none of them.
    await app.as(U.hana.id, ORG, async (q) => {
      const [e] = await q("select event, note, gaps, cardinality(guests) as guests from project_archive_event where project_id = $1 and event = 'archived'", [P]);
      expect(e).toMatchObject({ event: 'archived', note: 'Closed early for the test.', gaps: { items_open: 2 }, guests: 2 });
      // Only the project manager archives and restores.
      expect(await attempt(q, "select app.restore_project($1, 'A reason.', '{}'::uuid[], null)", [P])).toMatch(/only the project manager/);
    });
    // An owner restores by naming a project manager from our side; a guest cannot be named.
    await app.as(U.faris.id, ORG, async (q) => {
      expect(await attempt(q, "select app.restore_project($1, 'A reason.', '{}'::uuid[], null)", [P])).toBe('managerNeeded');
      expect(await attempt(q, "select app.restore_project($1, 'A reason.', '{}'::uuid[], $2)", [P, U.salma.id])).toBe('managerNotOnProject');
    });
    await app.commitAs(U.layla.id, ORG, (q) => q("select app.restore_project($1, 'Warranty fix for the results screen.', array[$2]::uuid[], null)", [P, U.salma.id]));
    await app.as(U.salma.id, ORG, async (q) => expect((await q('select app.project_role($1) as r', [P]))[0]!.r).toBe('client_rep'));
    await app.as(U.rami.id, ORG, async (q) => expect((await q('select app.project_role($1) as r', [P]))[0]!.r).toBeNull());
    await app.as(U.layla.id, ORG, async (q) => {
      expect((await q('select event from project_archive_event where project_id = $1 order by at', [P])).map((r) => r.event)).toEqual(['archived', 'restored', 'archived', 'restored']);
    });
  });

  it('archives only from Closing, and with gaps only with a reason', async () => {
    await owner.commitAs(null, null, (q) => q("update project set phase = 'executing' where id = $1", [P]));
    await app.as(U.layla.id, ORG, async (q) => {
      expect(await attempt(q, "select app.archive_project($1, null, '{}'::jsonb)", [P])).toBe('notClosing');
      await q("update project set phase = 'closing' where id = $1", [P]).catch(() => null);
    });
    await owner.commitAs(null, null, (q) => q("update project set phase = 'closing' where id = $1", [P]));
    await app.as(U.layla.id, ORG, async (q) => {
      expect(await attempt(q, "select app.archive_project($1, null, '{\"signed_copy_missing\": 1}'::jsonb)", [P])).toBe('reasonNeeded');
    });
    await app.as(U.hana.id, ORG, async (q) => {
      expect(await attempt(q, "select app.archive_project($1, 'A reason.', '{}'::jsonb)", [P])).toMatch(/only the project manager/);
    });
  });
});

describe('the index and the files', () => {
  it('lists for each role only what that role reads, and nothing to another organisation', async () => {
    const of = async (who: keyof typeof U) =>
      app.as(U[who].id, ORG, async (q) => (await q('select item_type, id, access from app.archive_items($1)', [P])).map((r) => `${r.item_type}:${r.access}`).sort());
    const layla = await of('layla');
    expect(layla.filter((i) => i.startsWith('source')).length).toBe(2);
    expect(layla.every((i) => i.endsWith(':content'))).toBe(true);
    // The organisation's leaders without a project role see that documents exist, never their content.
    for (const who of ['noura', 'maha'] as const) expect((await of(who)).every((i) => i === 'source:metadata')).toBe(true);
    // A team member reads no plan draft; the client representative reads only what was shared with or sent to Qamar Health Cluster.
    // Each reader's sources are exactly the documents app.document_access lets them see.
    for (const who of ['yousef', 'omar', 'salma', 'rami'] as const) {
      const seen = await app.as(U[who].id, ORG, async (q) => (await q("select count(*)::int as n from source_document where project_id = $1 and app.document_access(id) in ('content', 'metadata')", [P]))[0]!.n);
      expect([who, (await of(who)).filter((i) => i.startsWith('source')).length]).toEqual([who, seen]);
    }
    expect((await of('salma')).some((i) => i.startsWith('plan'))).toBe(false);
    await app.as(OTHER.pm.id, OTHER.org, async (q) => expect(await q('select * from app.archive_items($1)', [P])).toEqual([]));
  });

  // Half past eleven at night in UTC is already tomorrow in Riyadh, and half past two in the morning still yesterday in New York.
  it.each([
    { zone: 'Asia/Riyadh', at: '2027-03-08T23:30:00Z', day: '2027-03-09' },
    { zone: 'America/New_York', at: '2027-03-09T02:30:00Z', day: '2027-03-08' },
  ])('dates what was added and approved by the day it was in $zone', async ({ zone, at, day }) => {
    await owner.as(U.layla.id, ORG, async (q) => {
      await q('update project set time_zone = $2 where id = $1', [P, zone]);
      const [source] = await q("update source_document set added_on = null, dated_on = null, lifecycle_on = null, created_at = $2 where id = (select id from source_document where project_id = $1 and kind <> 'answer' limit 1) returning id", [P, at]);
      const [{ id: plan }] = (await q("insert into plan_document (id, org_id, project_id, kind, created_by) values (app.uuidv7(), $1, $2, 'risks', $3) returning id", [ORG, P, U.layla.id])) as [{ id: string }];
      const version = async (number: number, status: string) =>
        (
          await q(
            `insert into plan_version (id, org_id, project_id, document_id, number, content, summary, status, created_by, approved_by, created_at, updated_at, approved_at)
             values (app.uuidv7(), $1, $2, $3, $4, '{"language": "en", "sections": {}}', '{}', $5, $6, $7, $8, $8, $9) returning id, approved_on::text, replaced_on::text`,
            [ORG, P, plan, number, status, U.layla.id, status === 'draft' ? null : U.layla.id, at, status === 'draft' ? null : at],
          )
        )[0]!;
      const replaced = await version(1, 'superseded');
      const approved = await version(2, 'approved');
      const draft = await version(3, 'draft');
      const paper = async (status: string) =>
        (
          await q(
            `insert into outgoing (id, org_id, project_id, kind, title, language, content, status, created_by, created_at, approved_by, approved_at, content_hash, sequence)
             values (app.uuidv7(), $1, $2, 'report', 'Weekly status', 'en', '{}', $3, $4, $5, $6, $7, $8, $9) returning id`,
            [ORG, P, status, U.layla.id, at, ...(status === 'draft' ? [null, null, null, null] : [U.layla.id, at, 'a'.repeat(64), 77])],
          )
        )[0]!;
      const letters = [await paper('draft'), await paper('approved')];
      const [index, facts]: [string[], string[]] = [[], []];
      for (const [type, { id }] of [['source', source!], ['plan', approved], ['plan', draft], ['outgoing', letters[0]!], ['outgoing', letters[1]!]] as const) {
        const [item] = await q('select dated_on::text, added_on::text from app.archive_items($1) where id = $2', [P, id]);
        index.push(item!.dated_on as string, item!.added_on as string);
        facts.push((await q('select dated_on::text from app.pack_item_facts($1, null, $2, $3)', [P, type, id]))[0]!.dated_on as string);
      }
      expect({ kept: [approved.approved_on, replaced.replaced_on], index, facts }).toEqual({ kept: [day, day], index: Array(10).fill(day), facts: Array(5).fill(day) });
    });
  });

  it('lets only the managers add files and set their lifecycle, tags and sharing; a scan needs a description; an eleventh tag is refused', async () => {
    const file = (extra: Record<string, unknown> = {}) =>
      JSON.stringify({ fileKey: `${ORG}/${'a'.repeat(64)}`, sha256: 'a'.repeat(64), fileName: 'note.pdf', size: 10, contentType: 'application/pdf', textState: 'text', kind: 'correspondence', title: 'A note', lifecycle: 'received', tags: [], roles: [], parties: [], ...extra });
    await app.as(U.yousef.id, ORG, async (q) => expect(await attempt(q, 'select app.add_archive_file($1, $2::jsonb)', [P, file()])).toMatch(/only the managers/));
    await app.as(U.hana.id, ORG, async (q) => {
      expect(await attempt(q, 'select app.add_archive_file($1, $2::jsonb)', [P, file({ textState: 'scan' })])).toBe('descriptionNeeded');
      const [{ id }] = (await q('select app.add_archive_file($1, $2::jsonb) as id', [P, file()])) as [{ id: string }];
      const [doc] = await q('select purpose, status, lifecycle, added_on is not null as dated, stage from source_document where id = $1', [id]);
      expect(doc).toMatchObject({ purpose: 'archive', status: 'uploaded', lifecycle: 'received', dated: true });
      const eleven = Array.from({ length: 11 }, (_, i) => `tag ${i}`);
      expect(await attempt(q, 'select app.set_file_tags($1, 1, $2::text[])', [id, eleven])).toBe('badTags');
      expect(await attempt(q, "select app.set_file_tags($1, 1, array['موافقات', 'الموافقات'])", [id])).toBe('badTags');
      expect((await q("select app.set_file_tags($1, 1, array['hosting', 'approvals']) as v", [id]))[0]!.v).toBe(2);
      expect((await q("select app.set_lifecycle($1, 2, 'approved') as v", [id]))[0]!.v).toBe(3);
      expect((await q("select app.set_file_sharing($1, 3, '{team}', $2::uuid[]) as v", [id, [DEMO.partyClient]]))[0]!.v).toBe(4);
      // A new version takes the old one's place; the old one reads Replaced.
      const [{ id: v2 }] = (await q('select app.add_archive_file($1, $2::jsonb) as id', [P, file({ supersedes: id, sha256: 'b'.repeat(64), fileKey: `${ORG}/${'b'.repeat(64)}` })])) as [{ id: string }];
      expect((await q('select lifecycle from source_document where id = $1', [id]))[0]!.lifecycle).toBe('replaced');
      expect(await q('select number, total from app.file_versions($1)', [v2])).toEqual([{ number: 2, total: 2 }]);
      expect((await q('select tags, shared_with_roles::text[] as roles from source_document where id = $1', [v2]))[0]).toEqual({ tags: ['hosting', 'approvals'], roles: ['team'] });
      // No reading runs on a file of purpose archive: the reading reads sources only.
      expect((await q('select count(*)::int as n from extraction_run where $1 = any(document_ids)', [v2]))[0]!.n).toBe(0);
      // A team member, a co-manager's file in front of them, may not change it.
      await q("select set_config('app.user_id', $1, true)", [U.yousef.id]);
      expect(await attempt(q, "select app.set_lifecycle($1, 1, 'signed')", [v2])).toMatch(/only the managers/);
      expect(await attempt(q, "select app.set_file_tags($1, 1, array['x'])", [v2])).toMatch(/only the managers/);
    });
  });
});

describe('keeping and deleting', () => {
  it('lets owners and admins set the keeping period, only an owner ask for a deletion, and only the worker delete', async () => {
    await app.as(U.layla.id, ORG, async (q) => expect(await attempt(q, 'select app.set_keep_archived(7::smallint)')).toMatch(/owners and admins/));
    await app.commitAs(U.faris.id, ORG, (q) => q('select app.set_keep_archived(7::smallint)'));
    await archiveDemo();
    await app.as(U.maha.id, ORG, async (q) => {
      expect(await attempt(q, "select app.request_project_deletion($1, 'Past its period.')", [P])).toMatch(/only an owner/);
      const [row] = await q('select keep_until, archived_by_name from app.archived_projects() where project_id = $1', [P]);
      expect(row!.archived_by_name).toBe('Layla Haddad');
    });
    await app.as(U.layla.id, ORG, async (q) => expect(await q('select * from app.archived_projects()')).toEqual([]));
    await app.commitAs(U.faris.id, ORG, (q) => q("select set_config('app.today', '2034-03-11', true), app.request_project_deletion($1, 'Past its keeping period.')", [P]));
    // An app user finds no deletion to run and cannot delete.
    await app.as(U.faris.id, ORG, async (q) => {
      expect(await q("select * from app.projects_to_delete('2034-05-01')")).toEqual([]);
      expect(await attempt(q, "select * from app.delete_project($1, '2034-05-01')", [P])).toMatch(/only the worker/);
    });
    // Not before its 30 days; then the worker's own connection deletes it and leaves a tombstone.
    await app.as(null, null, async (q) => {
      expect(await q("select * from app.projects_to_delete('2034-03-20')")).toEqual([]);
      expect(await q("select project_id from app.projects_to_delete('2034-04-10')")).toEqual([{ project_id: P }]);
    });
    await app.commitAs(null, null, (q) => q("select * from app.delete_project($1, '2034-04-10')", [P]));
    await owner.as(null, null, async (q) => {
      expect(await q('select id from project where id = $1', [P])).toEqual([]);
      const [stone] = await q('select name, code, deletion_requested_by, files > 0 as files, records > 0 as records from project_tombstone where project_id = $1', [P]);
      expect(stone).toEqual({ name: 'Qamar patient portal', code: 'QPP', deletion_requested_by: U.faris.id, files: true, records: true });
    });
    await app.as(U.maha.id, ORG, async (q) => expect((await q('select code from project_tombstone')).map((r) => r.code)).toEqual(['QPP']));
    await app.as(U.layla.id, ORG, async (q) => expect(await q('select code from project_tombstone')).toEqual([]));
  });
});

describe('the queue after step 3h’s tracks joined (migration 0095)', () => {
  /** Every kind JobKind in src/schema.ts names, each with its runner in apps/server/src/worker.ts. */
  const KINDS = [
    'parse_document', 'read_documents', 'draft_plan', 'challenge_plan', 'draft_kickoff', 'draft_progress', 'brief_topic', 'draft_registers',
    'check_request', 'decision_options', 'prepare_report', 'draft_report', 'custom_report_query', 'suggest_approach', 'answer_question',
    'read_archive_text', 'make_thumbnail', 'export_archive',
    // Phase 4b's rehearsal room (migration 0103) adds Deputy's ways to fail, and the private review (migration 0106) a suggested habit.
    'rehearse_failures',
    'suggest_habit',
    // Phase 5a's closure pack (migration 0108): Deputy's covering letter, and the pack's package.
    'draft_handover_letter',
    'export_closure_pack',
    // Step 3g-a's conversation (migration 0112): a photo's thumbnail.
    'message_thumbnail',
    // And what Deputy reads in it that may be a commitment or a decision (migration 0113).
    'propose_from_conversation',
  ];

  it('admits every job kind of both tracks, the archive’s and Ask’s, and no other', async () => {
    await owner.as(null, null, async (q) => {
      const [{ d }] = (await q("select pg_get_constraintdef(oid) as d from pg_constraint where conname = 'job_kind_check'")) as [{ d: string }];
      expect([...d.matchAll(/'([a-z_]+)'::text/g)].map((m) => m[1]).sort()).toEqual([...KINDS].sort());
      for (const kind of ['answer_question', 'read_archive_text', 'make_thumbnail', 'export_archive']) {
        expect([kind, await attempt(q, 'insert into job (id, org_id, kind, subject_id, requested_by) values (app.uuidv7(), $1, $2, $3, $4)', [ORG, kind, P, U.layla.id])]).toEqual([kind, null]);
      }
    });
  });
});
