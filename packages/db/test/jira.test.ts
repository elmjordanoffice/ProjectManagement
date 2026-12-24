/**
 * The Jira import (migration 0055, docs/delivery-and-agile.md sections 16 and 21, docs/architecture.md
 * section 4.1): `jira_import` is the managers' alone, for every role, by a direct call as well;
 * app.apply_jira_import and app.undo_jira_import run as the manager who calls them and admit no one
 * else; an imported item keeps its key, unique in the project, and its first history row is marked as
 * from Jira, a done one's dated the day Jira says it was done and in no sprint; app.jira_item gives
 * its Jira history to those who read the plan and to no one else; an import is undone once, and not
 * while anyone has worked on what it brought in.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { roleUrl } from '../scripts/env';
import { Conn, DEMO, TEST_DB, U, prepareTestDatabase, type Query } from './harness';
import { OBSERVER, addObserver } from './registers-fixture';
import { WG, insertAgileFixture } from './agile-fixture';

let app: Conn;
let owner: pg.Client;
/** The board's first and last columns, read once as the table's owner. */
const COLUMNS = { toDo: '', done: '' };

beforeAll(async () => {
  await prepareTestDatabase();
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  await addObserver(owner);
  await insertAgileFixture(owner);
  const columns = (await owner.query('select id, preset from board_column where project_id = $1', [WG.project])).rows as { id: string; preset: string }[];
  COLUMNS.toDo = columns.find((c) => c.preset === 'to_do')!.id;
  COLUMNS.done = columns.find((c) => c.preset === 'done')!.id;
  app = await Conn.open('app');
}, 60_000);

afterAll(async () => {
  await app?.close();
  await owner?.end();
});

const TODAY = '2027-03-10';
const DENIED = /permission denied|row-level security|notAllowed/;

const EVERYONE = [
  ['Layla Haddad (project manager)', U.layla.id],
  ['Hana Aziz (co-manager)', U.hana.id],
  ['Yousef Karim (team lead)', U.yousef.id],
  ['Lina Farouk (team member)', U.lina.id],
  ['Omar Saleh (sponsor)', U.omar.id],
  ['Reem Khatib (client representative)', U.reem.id],
  ['Rami Aoun (vendor representative)', U.rami.id],
  ['Salma Rahman (client representative of another project)', U.salma.id],
  ['the observer', OBSERVER.id],
  ['Faris Nasser (owner, no project role)', U.faris.id],
  ['Maha Qasim (admin, no project role)', U.maha.id],
  ['Noura Al-Faisal (portfolio lead, no project role)', U.noura.id],
] as const;
const MANAGERS: string[] = [U.layla.id, U.hana.id];
const PLAN_READERS: string[] = [U.layla.id, U.hana.id, U.yousef.id, U.lina.id, U.omar.id];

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

/** A small import of three issues: an epic, a done story under it with Jira's sprints, and an open bug that waits for the story, given to Dana Yassin. */
function payload(columns: { toDo: string; done: string }, keys = ['JRA-1', 'JRA-2', 'JRA-3']) {
  return {
    file: { key: `${DEMO.org}/${'c'.repeat(64)}`, sha256: 'c'.repeat(64), name: 'previous-supplier.csv', format: 'csv' },
    choices: { statuses: {}, versions: { '2.1': 'create' }, types: {}, dueDates: false },
    read: 4,
    here: 0,
    leftOut: { comments: 2, attachments: 0, labels: 5 },
    releases: [{ name: '2.1' }],
    rows: [
      { key: keys[0], kind: 'epic', name: 'Loyalty points', parentTask: WG.tasks.build, status: 'not_started', people: [], sprints: [] },
      {
        key: keys[1], kind: 'story', name: 'Earn points on every refill', parentRow: 0, notes: 'One point for every riyal.', estimate: 0.5, column: columns.done,
        status: 'done', madeRelease: 0, people: [], sprints: ['WGA Sprint 7', 'WGA Sprint 8'], doneOn: '2026-10-07',
      },
      { key: keys[2], kind: 'bug', name: 'Points counted twice', parentRow: 0, column: columns.toDo, status: 'not_started', people: [WG.people.dana], sprints: [] },
    ],
    links: [{ from: 1, to: 2 }],
  };
}

const apply = async (q: Query, keys?: string[]) =>
  (await q('select app.apply_jira_import($1, $2, $3) as id', [WG.project, JSON.stringify(payload(COLUMNS, keys)), TODAY]))[0]!.id as string;

describe('importing from Jira (section 16.3)', () => {
  it('writes the rows as one change, as the manager, at the foot of the backlog, outside any sprint, with their keys, links, people and a release made', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const foot = (await q('select max(backlog_rank) as r from plan_task where project_id = $1', [WG.project]))[0]!.r as string;
      const id = await apply(q);
      const rows = await q(
        `select t.id, t.external_key, t.kind, t.parent_id, t.sprint_id, t.status, t.estimate::text, t.backlog_rank, t.notes, r.name as release, t.created_by
         from plan_task t left join release r on r.id = t.release_id where t.project_id = $1 and t.external_key is not null order by t.external_key`,
        [WG.project],
      );
      expect(rows.map((r) => [r.external_key, r.kind, r.sprint_id, r.status, r.estimate, r.release])).toEqual([
        ['JRA-1', 'epic', null, 'not_started', null, null],
        ['JRA-2', 'story', null, 'done', '0.5', '2.1'],
        ['JRA-3', 'bug', null, 'not_started', null, null],
      ]);
      expect(rows[0]!.parent_id).toBe(WG.tasks.build);
      expect(rows[1]!.parent_id).toBe(rows[0]!.id);
      expect(rows.every((r) => r.created_by === U.layla.id)).toBe(true);
      expect((rows[1]!.backlog_rank as string) > foot && (rows[2]!.backlog_rank as string) > (rows[1]!.backlog_rank as string)).toBe(true);
      expect(await q('select count(*)::int as n from task_link where predecessor_id = $1 and successor_id = $2', [rows[1]!.id, rows[2]!.id])).toEqual([{ n: 1 }]);
      expect(await q('select person_id from task_assignment where task_id = $1', [rows[2]!.id])).toEqual([{ person_id: WG.people.dana }]);
      const made = (await q('select r.number, r.name, r.version from jira_import i, release r where i.id = $1 and r.id = any(i.releases)', [id]))[0]!;
      expect(made).toMatchObject({ number: 3, name: '2.1', version: 1 });
      expect((await q('select issues_read, issues_imported, issues_here, imported_by, file_name, format from jira_import where id = $1', [id]))[0]).toEqual({
        issues_read: 4, issues_imported: 3, issues_here: 0, imported_by: U.layla.id, file_name: 'previous-supplier.csv', format: 'csv',
      });
    });
  });

  it('marks each item’s first history row as from Jira: a done one on the day Jira says it was done, the others today, none in a sprint', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      await apply(q);
      const states = await q(
        `select t.external_key, s.cause, s.on_day::text, s.status, s.sprint_id from item_state s join plan_task t on t.id = s.task_id
         where t.project_id = $1 and t.external_key is not null order by t.external_key`,
        [WG.project],
      );
      expect(states).toEqual([
        { external_key: 'JRA-2', cause: 'jira', on_day: '2026-10-07', status: 'done', sprint_id: null },
        { external_key: 'JRA-3', cause: 'jira', on_day: TODAY, status: 'not_started', sprint_id: null },
      ]);
      // The day the transaction carries is put back once the rows are written.
      expect((await q("select current_setting('app.today') as d"))[0]!.d).toBe(TODAY);
    });
  });

  it('keeps a key once in a project, and refuses an import that would bring one in again', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await apply(q);
      await expect(apply(q)).rejects.toThrow(/alreadyHere/);
      await expect(apply(q, ['JRA-4', 'JRA-5', 'JRA-1'])).rejects.toThrow(/alreadyHere/);
      const build = (await q('select id from plan_task where project_id = $1 and external_key is null and kind = $2 limit 1', [WG.project, 'story']))[0]!.id;
      await expect(q("update plan_task set external_key = 'JRA-9' where id = $1", [build])).rejects.toThrow(/permission denied/);
    });
  });

  it('puts what is done into a delivered release, and refuses an item that isn’t: what a release delivered is settled', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const into = (row: 1 | 2) => {
        const p = payload(COLUMNS);
        return JSON.stringify({ ...p, releases: [], rows: p.rows.map((r, n) => ({ ...r, madeRelease: null, ...(n === row ? { release: WG.releases.r1 } : {}) })) });
      };
      const bring = (what: string) => q('select app.apply_jira_import($1, $2, $3) as id', [WG.project, what, TODAY]);
      const r1 = (await q('select version from release where id = $1', [WG.releases.r1]))[0]!.version;
      await q('select app.mark_release_delivered($1, $2, $3, null, $4)', [WG.releases.r1, r1, TODAY, '2027-03-24']);
      await expect(bring(into(2))).rejects.toThrow(/alreadyDelivered/);
      await bring(into(1));
      expect((await q("select release_id from plan_task where project_id = $1 and external_key = 'JRA-2'", [WG.project]))[0]!.release_id).toBe(WG.releases.r1);
    });
  });

  it('admits the managers only; everyone else is refused, by a direct call as well', async () => {
    for (const [who, id] of EVERYONE) {
      if (MANAGERS.includes(id)) continue;
      await expect(app.as(id, DEMO.org, (q) => apply(q)), who).rejects.toThrow(DENIED);
    }
    await app.as(U.hana.id, DEMO.org, async (q) => expect(await apply(q)).toBeTruthy());
  });
});

describe('Jira’s history is not the team’s pace (section 16)', () => {
  it('an issue that came in done is not finished here: continuous flow’s status evidence counts no week for it', async () => {
    await owner.query('begin');
    try {
      await owner.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [U.layla.id, DEMO.org]);
      await owner.query("update agile_setup set cadence = 'flow' where project_id = $1", [WG.project]);
      const done = (await owner.query("select count(*)::int as n from plan_task where project_id = $1 and status = 'done' and backlog_rank is not null", [WG.project])).rows[0].n as number;
      await owner.query('select app.apply_jira_import($1, $2, $3)', [WG.project, JSON.stringify(payload(COLUMNS, ['PCE-1', 'PCE-2', 'PCE-3'])), TODAY]);
      const story = (await owner.query("select id from plan_task where project_id = $1 and external_key = 'PCE-2'", [WG.project])).rows[0].id as string;
      const finished = (await owner.query('select app.agile_evidence($1)->\'finished\' as f', [WG.project])).rows[0].f as { id: string }[];
      expect(finished.length).toBe(done);
      expect(finished.map((f) => f.id)).not.toContain(story);
    } finally {
      await owner.query('rollback');
    }
  });
});

describe('who reads an import (section 20)', () => {
  it('only the managers read jira_import; nobody else of any role, and nobody records one as someone else’s', async () => {
    const id = await app.commitAs(U.layla.id, DEMO.org, (q) => apply(q, ['RDR-1', 'RDR-2', 'RDR-3']));
    try {
      for (const [who, user] of EVERYONE) {
        await app.as(user, DEMO.org, async (q) => {
          expect([who, (await q('select count(*)::int as n from jira_import where project_id = $1', [WG.project]))[0]!.n]).toEqual([who, MANAGERS.includes(user) ? 1 : 0]);
        });
      }
      // The audit names who imported and how many, never a summary, a name from the file or a description.
      expect((await owner.query('select action, actor_user_id, details from audit_event where subject_id = $1', [id])).rows).toEqual([
        { action: 'jira_import.import', actor_user_id: U.layla.id, details: { format: 'csv', read: 4, imported: 3, here: 0 } },
      ]);
      await app.as(U.hana.id, DEMO.org, async (raw) => {
        const q = guarded(raw);
        await expect(
          q(
            `insert into jira_import (id, org_id, project_id, file_key, sha256, file_name, format, choices, issues_read, issues_imported, issues_here, left_out, tasks, imported_by)
             values (app.uuidv7(), $1, $2, 'k', repeat('d', 64), 'x.csv', 'csv', '{}', 1, 1, 0, '{}', '{}', $3)`,
            [DEMO.org, WG.project, U.layla.id],
          ),
        ).rejects.toThrow(/permission denied/);
        await expect(q('update jira_import set undone_at = now(), undone_by = $2 where id = $1', [id, U.layla.id])).rejects.toThrow(/permission denied/);
        await expect(q("update jira_import set file_name = 'other.csv' where id = $1", [id])).rejects.toThrow(/permission denied/);
        await expect(q('delete from jira_import where id = $1', [id])).rejects.toThrow(/permission denied/);
        // Recording an import directly records nothing it did not just bring in: rows already in the plan, or another import's.
        const record = (tasks: Record<string, unknown>) =>
          q('select app.record_jira_import($1)', [JSON.stringify({ id: crypto.randomUUID(), project: WG.project, file: { key: 'k', sha256: 'd'.repeat(64), name: 'x.csv', format: 'csv' }, choices: {}, read: 1, here: 0, leftOut: {}, tasks })]);
        await expect(record({ [WG.items.search]: { key: 'WGA-1', version: 1 } })).rejects.toThrow(/invalid import/);
        const rdr = (await q("select id from plan_task where project_id = $1 and external_key = 'RDR-2'", [WG.project]))[0]!.id as string;
        await expect(record({ [rdr]: { key: 'RDR-2', version: 1 } })).rejects.toThrow(/invalid import/);
      });
      for (const user of [U.yousef.id, U.lina.id, U.omar.id, U.reem.id]) {
        await app.as(user, DEMO.org, async (raw) => {
          const q = guarded(raw);
          await expect(q('update jira_import set undone_at = now(), undone_by = $2 where id = $1 returning id', [id, user])).rejects.toThrow(/permission denied/);
          await expect(q('select app.undo_jira_import($1)', [id])).rejects.toThrow(/import not found|notAllowed/);
        });
      }
    } finally {
      await owner.query("delete from plan_task where project_id = $1 and external_key like 'RDR-%'", [WG.project]);
      await owner.query("delete from release where project_id = $1 and name = '2.1'", [WG.project]);
      await owner.query('delete from jira_import where id = $1', [id]);
    }
  });

  it('gives an item’s Jira key, sprints and done day to those who read the plan, and nothing to anyone else', async () => {
    const id = await app.commitAs(U.layla.id, DEMO.org, (q) => apply(q, ['HIS-1', 'HIS-2', 'HIS-3']));
    try {
      const story = (await owner.query("select id from plan_task where project_id = $1 and external_key = 'HIS-2'", [WG.project])).rows[0].id as string;
      for (const [who, user] of EVERYONE) {
        await app.as(user, DEMO.org, async (q) => {
          const rows = await q('select key, sprints, done_on::text, imported_at is not null as dated from app.jira_item($1)', [story]);
          expect([who, rows]).toEqual([who, PLAN_READERS.includes(user) ? [{ key: 'HIS-2', sprints: ['WGA Sprint 7', 'WGA Sprint 8'], done_on: '2026-10-07', dated: true }] : []]);
        });
      }
    } finally {
      await owner.query("delete from plan_task where project_id = $1 and external_key like 'HIS-%'", [WG.project]);
      await owner.query("delete from release where project_id = $1 and name = '2.1'", [WG.project]);
      await owner.query('delete from jira_import where id = $1', [id]);
    }
  });
});

describe('undoing an import (section 16.3)', () => {
  it('takes every row and the release it made back out, once, recorded as the manager’s; the history it wrote goes with the rows', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const id = await apply(q);
      expect((await q('select app.undo_jira_import($1) as n', [id]))[0]!.n).toBe(3);
      expect(await q('select id from plan_task where project_id = $1 and external_key is not null', [WG.project])).toEqual([]);
      expect(await q("select id from release where project_id = $1 and name = '2.1'", [WG.project])).toEqual([]);
      expect((await q('select undone_by from jira_import where id = $1', [id]))[0]).toEqual({ undone_by: U.layla.id });
      await expect(q('select app.undo_jira_import($1)', [id])).rejects.toThrow(/alreadyUndone/);
      await expect(q('update jira_import set undone_at = null, undone_by = null where id = $1', [id])).rejects.toThrow(/permission denied/);
      // The same file comes in again once its import is undone.
      expect(await apply(q)).toBeTruthy();
    });
  });

  it('leaves everything while someone has changed, commented on, linked to or used what it brought in', async () => {
    const attempts: [string, (q: Query, rows: Record<string, string>) => Promise<unknown>][] = [
      ['a changed row', (q, r) => q("update plan_task set estimate = 3, version = version + 1 where id = $1", [r['JRA-3']])],
      ['a comment', (q, r) => q("insert into task_comment (id, org_id, project_id, task_id, author_id, body) values (app.uuidv7(), $1, $2, $3, $4, 'Seen')", [DEMO.org, WG.project, r['JRA-3'], U.layla.id])],
      ['a link from outside', (q, r) => q("insert into task_link (id, org_id, project_id, predecessor_id, successor_id) values (app.uuidv7(), $1, $2, $3, $4)", [DEMO.org, WG.project, r['JRA-3'], WG.tasks.train])],
      ['a row added under one', (q, r) => q("insert into plan_task (id, org_id, project_id, parent_id, position, name, created_by) values (app.uuidv7(), $1, $2, $3, 0, 'A sub-task', $4)", [DEMO.org, WG.project, r['JRA-2'], U.layla.id])],
      ['another item in the release it made', (q) => q("update plan_task set release_id = (select id from release where project_id = $1 and name = '2.1'), version = version + 1 where id = $2", [WG.project, WG.items.search])],
      // What a row's version does not show: each was taken, or unlinked, with the rows before (the review of step 3f-b).
      ['a decision linked to one', (q, r) => q("insert into decision (id, org_id, project_id, kind, question, options, raised_on, created_by, task_id) values (app.uuidv7(), $1, $2, 'general', 'Which points rule?', '[]', $3, $4, $5)", [DEMO.org, WG.project, TODAY, U.layla.id, r['JRA-3']])],
      ['a person given one', (q, r) => q('insert into task_assignment (id, org_id, project_id, task_id, person_id) values (app.uuidv7(), $1, $2, $3, $4)', [DEMO.org, WG.project, r['JRA-2'], WG.people.lina])],
      ['a person taken off one', (q, r) => q('delete from task_assignment where task_id = $1', [r['JRA-3']])],
      ['a link between two that the import did not make', (q, r) => q("insert into task_link (id, org_id, project_id, predecessor_id, successor_id) values (app.uuidv7(), $1, $2, $3, $4)", [DEMO.org, WG.project, r['JRA-1'], r['JRA-3']])],
    ];
    for (const [what, attempt] of attempts) {
      await app.as(U.layla.id, DEMO.org, async (raw) => {
        const q = guarded(raw);
        const id = await apply(q);
        const rows = Object.fromEntries((await q('select external_key, id from plan_task where project_id = $1 and external_key is not null', [WG.project])).map((r) => [r.external_key, r.id])) as Record<string, string>;
        await attempt(q, rows);
        await expect(q('select app.undo_jira_import($1)', [id]), what).rejects.toThrow(/changedElsewhere/);
        expect([what, (await q('select count(*)::int as n from plan_task where project_id = $1 and external_key is not null', [WG.project]))[0]!.n]).toEqual([what, 3]);
        if (what === 'a decision linked to one') expect((await q('select count(*)::int as n from decision where task_id = $1', [rows['JRA-3']]))[0]!.n).toBe(1);
      });
    }
  });

  it('is stopped by a row of any table that points at an imported row, a table added later included, read or not by the manager', async () => {
    // Every table pointing at plan_task is found in the catalog: a new one needs no change to the undo.
    await owner.query('create table jira_undo_probe (id uuid primary key, project_id uuid not null, task_id uuid, foreign key (project_id, task_id) references plan_task(project_id, id) on delete set null)');
    try {
      const id = await app.commitAs(U.layla.id, DEMO.org, (q) => apply(q, ['PRB-1', 'PRB-2', 'PRB-3']));
      const task = (await owner.query("select id from plan_task where project_id = $1 and external_key = 'PRB-3'", [WG.project])).rows[0].id as string;
      await owner.query('insert into jira_undo_probe values (gen_random_uuid(), $1, $2)', [WG.project, task]);
      await app.as(U.layla.id, DEMO.org, async (q) => {
        await expect(guarded(q)('select app.undo_jira_import($1)', [id])).rejects.toThrow(/changedElsewhere/);
      });
      expect((await owner.query('select task_id from jira_undo_probe')).rows).toEqual([{ task_id: task }]);
      await owner.query('delete from jira_undo_probe');
      expect(await app.commitAs(U.layla.id, DEMO.org, async (q) => (await q('select app.undo_jira_import($1) as n', [id]))[0]!.n)).toBe(3);
    } finally {
      await owner.query('drop table jira_undo_probe');
      await owner.query("delete from plan_task where project_id = $1 and external_key like 'PRB-%'", [WG.project]);
      await owner.query("delete from release where project_id = $1 and name = '2.1'", [WG.project]);
    }
  });
});
