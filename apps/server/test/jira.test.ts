/**
 * Importing from Jira (docs/delivery-and-agile.md section 16; gate items 23 and 24 of section 1.2), on
 * Wadi Ghaim refill app as its fixture plays it, with the two hand-made fixtures of section 22.2: who may
 * send a file and who is refused; the preview, with the status that must be matched before importing is
 * offered, the people not on the team and what is left out; every mapping of section 16.2; the import
 * as one change at the foot of the backlog, outside any sprint, moving no forecast; its undo; a second
 * import that adds nothing; the XML giving the same items, parents, estimates, links and order as the
 * CSV; Jira's due dates as deadlines when asked; fix version 2.1 made a release, likely after Release
 * 2; and dates and estimates the import cannot keep.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO } from '@almodeer/db';
import { jiraAlreadyHereText } from '@almodeer/i18n';
import { ORG_HEADER } from '../src/app';
import { baseEnv, code, message, signIn } from './helpers';
import { playedWadiGhaim, type Played, type Who } from './wadi-ghaim-setup';

const fixtures = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../e2e/fixtures/jira');
const CSV = new Uint8Array(readFileSync(path.join(fixtures, 'wadi-ghaim-jira.csv')));
const XML = new Uint8Array(readFileSync(path.join(fixtures, 'wadi-ghaim-jira.xml')));
const text = (bytes: Uint8Array) => new TextDecoder().decode(bytes);
const bytesOf = (s: string) => new TextEncoder().encode(s);

let t: Played;
let columns: Record<'to_do' | 'in_progress' | 'in_review' | 'done', string>;

beforeAll(async () => {
  t = await playedWadiGhaim();
  const board = await t.api('layla').sprints.board.query({ projectId: t.wg.project });
  columns = Object.fromEntries(board.columns.map((c) => [c.preset!, c.id])) as typeof columns;
}, 180_000);

afterAll(async () => {
  await t?.close();
});

type StoredFile = { key: string; sha256: string; name: string };

/** Sends a file to the project's Jira route as someone, as the app does. */
async function upload(who: Who, name: string, bytes: Uint8Array, projectId = t.wg.project) {
  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(bytes)]), name);
  const cookie = await signIn(t.built.app, emailOf(who));
  const res = await t.built.app.fetch(
    new Request(`http://localhost:8787/api/projects/${projectId}/backlog/jira`, { method: 'POST', body: form, headers: { cookie, [ORG_HEADER]: DEMO.org, origin: baseEnv.APP_ORIGIN } }),
  );
  return { status: res.status, body: (await res.json()) as { error?: string; file?: StoredFile; format?: 'csv' | 'xml' } };
}

const emailOf = (who: Who) => (who === 'observer' ? 'observer@sarab.example' : DEMO.users[who as Exclude<Who, 'observer'>].email);

async function stored(name: string, bytes: Uint8Array): Promise<StoredFile> {
  const sent = await upload('layla', name, bytes);
  expect(sent.status).toBe(200);
  return sent.body.file!;
}

type Choices = { statuses: Record<string, string>; versions: Record<string, string>; types: Record<string, 'story' | 'task'>; dueDates: boolean };
const NONE: Choices = { statuses: {}, versions: {}, types: {}, dueDates: false };
/** The choices of journey F14: Waiting for client into In progress, 2.1 left without a release. */
const F14 = (): Choices => ({ statuses: { 'Waiting for client': columns.in_progress }, versions: { '2.1': 'none' }, types: {}, dueDates: false });

const preview = (file: StoredFile, choices: Choices = NONE) => t.api('layla').jira.preview.query({ projectId: t.wg.project, file, choices });
const apply = (file: StoredFile, choices: Choices = F14()) => t.api('layla').jira.importIssues.mutate({ projectId: t.wg.project, file, choices });
const undo = (importId: string) => t.api('layla').jira.undo.mutate({ projectId: t.wg.project, importId });
const page = () => t.api('layla').backlog.page.query({ projectId: t.wg.project });

/** The imported rows as the database holds them, by key, with their parent's key or kind, estimate, status, column, release, owners and notes. */
async function imported() {
  const rows = (
    await t.owner.query(
      `select t.external_key as key, t.kind::text, t.name, t.estimate::text, t.status::text, t.backlog_rank, t.sprint_id, t.deadline::text, t.notes,
              coalesce(p.external_key, case when p.in_sprints then 'phase:' || p.name end) as parent, c.preset as column, r.name as release, r.number as release_number,
              (select array_agg(pe.name order by pe.name) from task_assignment a join person pe on pe.id = a.person_id where a.task_id = t.id) as owners
       from plan_task t left join plan_task p on p.id = t.parent_id left join board_column c on c.id = t.board_column_id left join release r on r.id = t.release_id
       where t.project_id = $1 and t.external_key is not null`,
      [t.wg.project],
    )
  ).rows as { key: string; kind: string; name: string; estimate: string | null; status: string; backlog_rank: string | null; sprint_id: string | null; deadline: string | null; notes: string | null; parent: string | null; column: string | null; release: string | null; release_number: number | null; owners: string[] | null }[];
  return new Map(rows.map((r) => [r.key, r]));
}

/** The backlog's items in its order, by their keys. */
async function backlogOrder(): Promise<string[]> {
  return (
    await t.owner.query('select external_key from plan_task where project_id = $1 and external_key is not null and backlog_rank is not null order by backlog_rank collate "C"', [t.wg.project])
  ).rows.map((r) => r.external_key as string);
}

const forecasts = async () => (await page()).releases.map((r) => ({ number: r.number, likely: r.forecast.likely ?? null, scope: r.forecast.scope }));
/** The status and the likely finish, as Layla and as Omar read them. */
const finish = async () =>
  Promise.all((['layla', 'omar'] as const).map(async (who) => {
    const s = await t.api(who).status.read.query({ projectId: t.wg.project });
    return { status: s.status, likely: s.forecast?.likely ?? null };
  }));

describe('who may send a Jira file', () => {
  it('only the managers; the team lead, a team member, the sponsor, the client, an observer and an admin without a role are refused before it is read', async () => {
    for (const who of ['yousef', 'lina', 'omar', 'reem', 'observer', 'maha', 'salma'] as const) {
      expect([who, (await upload(who, 'wadi-ghaim-jira.csv', CSV)).status]).toEqual([who, 403]);
    }
    expect((await upload('hana', 'wadi-ghaim-jira.csv', CSV)).status).toBe(200);
  });

  it('is refused on the Qamar patient portal, which has no backlog', async () => {
    const qamar = (await t.owner.query("select id from project where code = 'QPP'")).rows[0].id as string;
    expect((await upload('layla', 'wadi-ghaim-jira.csv', CSV, qamar)).status).toBe(403);
  });

  it('reads CSV and XML by what they hold, and refuses anything else, an XML file declaring entities and a file over 10 MB', async () => {
    expect((await upload('layla', 'export.txt', CSV)).body.format).toBe('csv');
    expect((await upload('layla', 'export.csv', XML)).body.format).toBe('xml');
    expect(await upload('layla', 'plan.csv', bytesOf('Task,Duration\nDesign,5\n'))).toEqual({ status: 415, body: { error: 'notJira' } });
    const bomb = '<?xml version="1.0"?><!DOCTYPE rss [<!ENTITY a "aaaa">]><rss><channel><item><key>WGA-1</key><summary>&a;</summary></item></channel></rss>';
    expect(await upload('layla', 'bomb.xml', bytesOf(bomb))).toEqual({ status: 422, body: { error: 'unreadable' } });
    expect(await upload('layla', 'big.csv', new Uint8Array(10 * 1024 * 1024 + 1))).toEqual({ status: 413, body: { error: 'too_large' } });
  });

  it('refuses a preview, an import and an undo by a direct call to anyone but the managers', async () => {
    const file = await stored('wadi-ghaim-jira.csv', CSV);
    for (const who of ['yousef', 'lina', 'omar', 'reem'] as const) {
      await expect(t.api(who).jira.preview.query({ projectId: t.wg.project, file, choices: NONE })).rejects.toSatisfy((e) => ['FORBIDDEN', 'NOT_FOUND'].includes(code(e) ?? ''));
      await expect(t.api(who).jira.importIssues.mutate({ projectId: t.wg.project, file, choices: F14() })).rejects.toSatisfy((e) => ['FORBIDDEN', 'NOT_FOUND'].includes(code(e) ?? ''));
    }
  });
});

describe('the preview of the CSV fixture (journey F14)', () => {
  it('finds 24 issues: 3 epics, 15 stories, 4 bugs and 2 sub-tasks, the sprints, the fix version and the people', async () => {
    const p = await preview(await stored('wadi-ghaim-jira.csv', CSV));
    expect(p).toMatchObject({ fileName: 'wadi-ghaim-jira.csv', format: 'csv', issues: 24, alreadyHere: 0, skipped: 0, kinds: { epics: 3, stories: 15, bugs: 4, tasks: 0, subtasks: 2, others: 0 } });
    expect(p.sprints).toEqual(['WGA Sprint 7', 'WGA Sprint 8']);
    expect(p.versions).toEqual([{ name: '2.1', issues: 10, releaseId: null }]);
    expect(p.people.notFound).toEqual(['Nadia Haroun']);
    expect([...p.people.found].sort()).toEqual(['Dana Yassin', 'Lina Farouk', 'Sami Odeh', 'Tariq Habib', 'Yousef Karim']);
    expect(p.leftOut).toEqual({ comments: 12, attachments: 3, labels: 40, components: 0, priorities: 0, timeTracking: 0, watchers: 0 });
    expect(p).toMatchObject({ dueDates: 2, links: 1 });
    expect(p.warnings).toMatchObject({ estimates: [], otherLinks: [], linksMissing: 0, linksEpics: 0, linksLooping: 0, parentsMissing: 0, moreVersions: 0, delivered: [], unreadableDates: 0 });
  });

  it('matches each status to the board’s column of its name, and waits for a choice for Waiting for client before importing is offered', async () => {
    const file = await stored('wadi-ghaim-jira.csv', CSV);
    const p = await preview(file);
    expect(Object.fromEntries(p.statuses.map((s) => [s.name, s.columnId]))).toEqual({
      Done: columns.done,
      'In Progress': columns.in_progress,
      'In Review': columns.in_review,
      'To Do': columns.to_do,
      'Waiting for client': null,
    });
    expect(p.statuses.find((s) => s.name === 'Waiting for client')!.issues).toBe(1);
    expect(p.undecided).toEqual({ statuses: ['Waiting for client'], versions: ['2.1'], types: [] });
    await expect(apply(file, { ...NONE, versions: { '2.1': 'none' } })).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST' && message(e) === 'undecided');
    await expect(apply(file, { ...F14(), versions: {} })).rejects.toSatisfy((e) => message(e) === 'undecided');
    expect((await preview(file, F14())).undecided).toEqual({ statuses: [], versions: [], types: [] });
    // A choice naming a column of another project is refused.
    const qamarColumn = (await t.owner.query('select id from board_column where project_id <> $1 limit 1', [t.wg.project])).rows[0]?.id as string | undefined;
    if (qamarColumn) await expect(apply(file, { ...F14(), statuses: { 'Waiting for client': qamarColumn } })).rejects.toSatisfy((e) => message(e) === 'invalid');
  });

  it('lists the first items as they would sit in the backlog, in Jira’s rank, with their epics, estimates and owners', async () => {
    const p = await preview(await stored('wadi-ghaim-jira.csv', CSV));
    expect(p.rows.slice(0, 9).map((r) => r.key)).toEqual(['WGA-4', 'WGA-5', 'WGA-6', 'WGA-7', 'WGA-8', 'WGA-9', 'WGA-11', 'WGA-10', 'WGA-12']);
    expect(p.rows.find((r) => r.key === 'WGA-8')).toMatchObject({ kind: 'story', name: 'Show the points earned on the receipt', epic: 'Loyalty points', estimate: 0.5, status: 'In Review', owner: 'Lina Farouk', version: '2.1' });
    expect(p.rows.find((r) => r.key === 'WGA-10')).toMatchObject({ owner: null });
    expect(p.rows).toHaveLength(12);
    expect(p.more).toBe(7);
  });
});

describe('importing the CSV fixture (gate item 23)', () => {
  let before: Awaited<ReturnType<typeof forecasts>>;
  let velocity: unknown;
  let likely: Awaited<ReturnType<typeof finish>>;
  let importId = '';
  let file: StoredFile;

  beforeAll(async () => {
    before = await forecasts();
    velocity = (await page()).velocity;
    likely = await finish();
    file = await stored('wadi-ghaim-jira.csv', CSV);
    const done = await apply(file);
    expect(done).toMatchObject({ imported: 24, alreadyHere: 0 });
    importId = done.importId;
  });

  it('lands every item at the foot of the backlog in Jira’s rank, outside any sprint', async () => {
    const rows = await imported();
    expect(rows.size).toBe(24);
    expect([...rows.values()].every((r) => r.sprint_id === null)).toBe(true);
    expect(await backlogOrder()).toEqual(['WGA-4', 'WGA-5', 'WGA-6', 'WGA-7', 'WGA-8', 'WGA-9', 'WGA-11', 'WGA-10', 'WGA-12', 'WGA-13', 'WGA-14', 'WGA-15', 'WGA-16', 'WGA-17', 'WGA-18', 'WGA-19', 'WGA-20', 'WGA-21', 'WGA-22']);
    const p = await page();
    const notDone = p.groups.notInSprint.map((i) => i.name);
    expect(notDone.slice(-3)).toEqual(['A reminder arrives a day late after the clocks change', 'The map shows a closed branch as open', 'The points balance shows Latin digits in Arabic']);
    const first = p.groups.notInSprint.findIndex((i) => i.name === 'Spend points at the counter');
    expect(p.groups.notInSprint.slice(0, first).some((i) => rows.has(i.name))).toBe(false);
    expect(p.groups.current!.items.some((i) => [...rows.values()].some((r) => r.name === i.name))).toBe(false);
  });

  it('maps each issue type, parent and epic: epics in Build, stories and bugs under their epics, sub-tasks as tasks under their stories', async () => {
    const rows = await imported();
    const of = (key: string) => rows.get(key)!;
    expect(['WGA-1', 'WGA-2', 'WGA-3'].map((k) => [of(k).kind, of(k).name, of(k).parent])).toEqual([
      ['epic', 'Loyalty points', 'phase:Build'],
      ['epic', 'Reminders', 'phase:Build'],
      ['epic', 'Branch finder', 'phase:Build'],
    ]);
    expect([...rows.values()].filter((r) => r.kind === 'story')).toHaveLength(15);
    expect([...rows.values()].filter((r) => r.kind === 'bug')).toHaveLength(4);
    expect([of('WGA-4').parent, of('WGA-12').parent, of('WGA-16').parent, of('WGA-19').parent]).toEqual(['WGA-1', 'WGA-2', 'WGA-3', 'WGA-1']);
    expect(of('WGA-22').parent).toBe('phase:Build');
    expect([of('WGA-23').kind, of('WGA-23').parent, of('WGA-23').backlog_rank, of('WGA-24').parent]).toEqual(['task', 'WGA-6', null, 'WGA-8']);
  });

  it('puts each item in its status’s column, Waiting for client in In progress, and the sub-tasks in the same states', async () => {
    const rows = await imported();
    expect(Object.fromEntries(['WGA-4', 'WGA-6', 'WGA-7', 'WGA-8', 'WGA-12'].map((k) => [k, rows.get(k)!.column]))).toEqual({
      'WGA-4': 'done',
      'WGA-6': 'in_progress',
      'WGA-7': 'to_do',
      'WGA-8': 'in_review',
      'WGA-12': 'in_progress',
    });
    expect([rows.get('WGA-23')!.status, rows.get('WGA-24')!.status]).toEqual(['not_started', 'done']);
  });

  it('keeps the estimates as given, 0.5 included, and leaves 2.1 without a release, so no forecast moves', async () => {
    const rows = await imported();
    expect(rows.get('WGA-8')!.estimate).toBe('0.5');
    expect(rows.get('WGA-17')!.estimate).toBe('8.0');
    expect([...rows.values()].filter((r) => r.kind === 'epic' || r.kind === 'task').every((r) => r.estimate === null)).toBe(true);
    expect([...rows.values()].every((r) => r.release === null)).toBe(true);
    expect(await forecasts()).toEqual(before);
    expect((await page()).velocity).toEqual(velocity);
    expect(likely).toEqual([
      { status: 'on_track', likely: '2027-07-15' },
      { status: 'on_track', likely: '2027-07-15' },
    ]);
    expect(await finish()).toEqual(likely);
  });

  it('gives each item its owner on the team, and leaves Nadia Haroun’s items unassigned', async () => {
    const rows = await imported();
    expect([rows.get('WGA-4')!.owners, rows.get('WGA-8')!.owners, rows.get('WGA-13')!.owners]).toEqual([['Tariq Habib'], ['Lina Farouk'], ['Yousef Karim']]);
    expect([rows.get('WGA-10')!.owners, rows.get('WGA-11')!.owners]).toEqual([null, null]);
    expect((await t.owner.query("select count(*)::int as n from person where project_id = $1 and name = 'Nadia Haroun'", [t.wg.project])).rows[0].n).toBe(0);
  });

  it('keeps the description as plain text, and Jira’s due dates out while the switch is off', async () => {
    const rows = await imported();
    expect(rows.get('WGA-4')!.notes).toBe('As a patient, I earn one point for every riyal of a refill.\nRules\n- Points are whole numbers.\n- A cancelled refill takes its points back.');
    expect([rows.get('WGA-6')!.deadline, rows.get('WGA-14')!.deadline]).toEqual([null, null]);
  });

  it('makes the one "Blocks" link a finish-to-start link: getting directions waits for finding the branch', async () => {
    const links = (
      await t.owner.query(
        `select p.external_key as from_key, s.external_key as to_key, l.type::text, l.lag from task_link l join plan_task p on p.id = l.predecessor_id join plan_task s on s.id = l.successor_id
         where l.project_id = $1 and (p.external_key is not null or s.external_key is not null)`,
        [t.wg.project],
      )
    ).rows;
    expect(links).toEqual([{ from_key: 'WGA-14', to_key: 'WGA-16', type: 'FS', lag: 0 }]);
  });

  it('marks each item’s history "From Jira": a done one on the day Jira resolved it, counting in no sprint, the others today', async () => {
    const states = (
      await t.owner.query(
        `select t.external_key as key, s.cause, s.on_day::text, s.status::text, s.sprint_id from item_state s join plan_task t on t.id = s.task_id
         where t.project_id = $1 and t.external_key is not null order by t.external_key`,
        [t.wg.project],
      )
    ).rows;
    expect(states).toHaveLength(19);
    expect(states.every((s) => s.cause === 'jira' && s.sprint_id === null)).toBe(true);
    expect(Object.fromEntries(states.filter((s) => s.status === 'done').map((s) => [s.key, s.on_day]))).toEqual({
      'WGA-4': '2026-10-07',
      'WGA-5': '2026-10-08',
      'WGA-9': '2026-10-06',
      'WGA-18': '2026-10-21',
      'WGA-19': '2026-10-20',
    });
    expect(states.filter((s) => s.status !== 'done').every((s) => s.on_day === '2027-03-10')).toBe(true);
  });

  it('shows "In Jira: {sprints}" and the day Jira says it was done in the item’s sheet, to everyone who reads the plan', async () => {
    const id = async (key: string) => (await t.owner.query('select id from plan_task where project_id = $1 and external_key = $2', [t.wg.project, key])).rows[0].id as string;
    for (const who of ['layla', 'yousef', 'lina', 'omar'] as const) {
      const sheet = await t.api(who).backlog.item.query({ projectId: t.wg.project, taskId: await id('WGA-6') });
      expect(sheet.jira).toMatchObject({ key: 'WGA-6', sprints: ['WGA Sprint 7', 'WGA Sprint 8'], doneOn: null });
    }
    expect((await t.api('layla').backlog.item.query({ projectId: t.wg.project, taskId: await id('WGA-4') })).jira).toMatchObject({ key: 'WGA-4', sprints: ['WGA Sprint 7'], doneOn: '2026-10-07' });
    const pipeline = (await page()).groups.notInSprint.find((i) => i.name === 'Set up the build pipeline')!;
    expect((await t.api('layla').backlog.item.query({ projectId: t.wg.project, taskId: pipeline.id })).jira).toBeNull();
  });

  it('records the import for the managers alone, with the file, the choices and the counts', async () => {
    const row = (await t.owner.query('select file_name, format, choices, issues_read, issues_imported, issues_here, left_out, imported_by from jira_import where id = $1', [importId])).rows[0];
    expect(row).toMatchObject({ file_name: 'wadi-ghaim-jira.csv', format: 'csv', issues_read: 24, issues_imported: 24, issues_here: 0, imported_by: DEMO.users.layla.id });
    expect(row.choices).toEqual({ statuses: { 'Waiting for client': columns.in_progress }, versions: { '2.1': 'none' }, types: {}, dueDates: false });
    expect(row.left_out).toMatchObject({ comments: 12, attachments: 3, labels: 40 });
    // The backlog's banner offers its undo to the managers; each imported row carries its key for those who read the plan.
    expect(await t.api('layla').jira.latest.query({ projectId: t.wg.project })).toEqual({
      importId,
      imported: 24,
      // What came in by kind, and how much of it the backlog has to do: five of the nineteen were done in Jira already.
      kinds: { epics: 3, stories: 15, bugs: 4, tasks: 0, subtasks: 2, others: 0 },
      toDo: 14,
    });
    expect(await t.api('yousef').jira.latest.query({ projectId: t.wg.project })).toBeNull();
    const spend = (await page()).groups.notInSprint.find((i) => i.name === 'Spend points at the counter')!;
    expect(spend.jiraKey).toBe('WGA-6');
    expect((await page()).groups.notInSprint.find((i) => i.name === 'Set up the build pipeline')!.jiraKey).toBeNull();
  });

  it('a second import of the same file adds nothing and says all 24 issues are already here', async () => {
    const again = await stored('wadi-ghaim-jira.csv', CSV);
    expect(await preview(again, F14())).toMatchObject({ issues: 0, alreadyHere: 24, rows: [] });
    await expect(apply(again)).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST' && message(e) === 'alreadyHere');
    expect((await imported()).size).toBe(24);
  });

  it('is undone in one change unless someone has worked on what it brought in since', async () => {
    const story = (await t.owner.query("select id from plan_task where project_id = $1 and external_key = 'WGA-7'", [t.wg.project])).rows[0].id as string;
    const comment = await t.api('lina').tasks.addComment.mutate({ taskId: story, body: 'Seen this one before.', files: [] });
    await expect(undo(importId)).rejects.toSatisfy((e) => code(e) === 'CONFLICT' && message(e) === 'changedElsewhere');
    expect((await imported()).size).toBe(24);
    await expect(t.api('yousef').jira.undo.mutate({ projectId: t.wg.project, importId })).rejects.toSatisfy((e) => ['FORBIDDEN', 'NOT_FOUND'].includes(code(e) ?? ''));
    // Once the comment is gone, nothing stands in the undo's way.
    await t.api('lina').tasks.deleteComment.mutate({ commentId: comment.id });
    expect(await undo(importId)).toEqual({ removed: 24 });
    expect((await imported()).size).toBe(0);
    expect(await forecasts()).toEqual(before);
    await expect(undo(importId)).rejects.toSatisfy((e) => message(e) === 'alreadyUndone');
    expect(await t.api('layla').jira.latest.query({ projectId: t.wg.project })).toBeNull();
  });
});

describe('the XML fixture gives the same items as the CSV (gate item 24)', () => {
  it('with the same kinds, names, parents, estimates, columns, owners, notes, links and order', async () => {
    const snapshot = async () => {
      const rows = await imported();
      const links = (
        await t.owner.query(
          `select p.external_key as f, s.external_key as t from task_link l join plan_task p on p.id = l.predecessor_id join plan_task s on s.id = l.successor_id
           where l.project_id = $1 and p.external_key is not null order by 1, 2`,
          [t.wg.project],
        )
      ).rows;
      return {
        rows: [...rows.values()].map(({ backlog_rank: _rank, ...r }) => r).sort((a, b) => a.key.localeCompare(b.key, 'en', { numeric: true })),
        order: await backlogOrder(),
        links,
        states: (await t.owner.query("select count(*)::int as n from item_state s join plan_task t on t.id = s.task_id where t.project_id = $1 and s.cause = 'jira'", [t.wg.project])).rows[0].n,
      };
    };
    const fromCsv = await apply(await stored('wadi-ghaim-jira.csv', CSV));
    const csv = await snapshot();
    await undo(fromCsv.importId);
    const xmlFile = await stored('wadi-ghaim-jira.xml', XML);
    const p = await preview(xmlFile);
    expect(p).toMatchObject({ format: 'xml', issues: 24, kinds: { epics: 3, stories: 15, bugs: 4, subtasks: 2 }, sprints: ['WGA Sprint 7', 'WGA Sprint 8'], people: { notFound: ['Nadia Haroun'] } });
    expect(p.leftOut).toMatchObject({ comments: 12, attachments: 3, labels: 40 });
    const fromXml = await apply(xmlFile);
    expect(await snapshot()).toEqual(csv);
    // Once the XML's issues are here, the CSV's are too: they are the same keys.
    expect(await preview(await stored('wadi-ghaim-jira.csv', CSV), F14())).toMatchObject({ issues: 0, alreadyHere: 24 });
    await undo(fromXml.importId);
  });
});

describe('a later file holding issues already here', () => {
  it('brings in only the new issues, under the epics and stories an earlier import brought, found by key or by Jira’s number', async () => {
    const records = text(CSV).split('\r\n');
    const first = [records[0], ...records.slice(1).filter((r) => /^[^,]*,WGA-[1-8],/.test(r) || /^"[^"]*",WGA-[1-8],/.test(r)), ''].join('\r\n');
    const part = await apply(await stored('first-part.csv', bytesOf(first)), { ...F14(), statuses: {} });
    expect(part.imported).toBe(8);
    const whole = await stored('wadi-ghaim-jira.csv', CSV);
    const p = await preview(whole, F14());
    expect(p).toMatchObject({ issues: 16, alreadyHere: 8 });
    expect(jiraAlreadyHereText('en', p.alreadyHere)).toBe('8 issues are already here.');
    expect(p.warnings.parentsMissing).toBe(0);
    const rest = await apply(whole);
    expect(rest).toMatchObject({ imported: 16, alreadyHere: 8 });
    const rows = await imported();
    // WGA-23 names its story by Jira's number, WGA-9 its epic by key: both were brought in by the first file.
    expect([rows.get('WGA-23')!.parent, rows.get('WGA-9')!.parent, rows.get('WGA-24')!.parent]).toEqual(['WGA-6', 'WGA-2', 'WGA-8']);
    await undo(rest.importId);
    expect((await imported()).size).toBe(8);
    await undo(part.importId);
    expect((await imported()).size).toBe(0);
  });
});

describe('the manager’s other choices', () => {
  it('brings Jira’s due dates in as deadlines when the switch is on', async () => {
    const done = await apply(await stored('wadi-ghaim-jira.csv', CSV), { ...F14(), dueDates: true });
    const rows = await imported();
    expect([rows.get('WGA-6')!.deadline, rows.get('WGA-14')!.deadline, rows.get('WGA-7')!.deadline]).toEqual(['2027-04-30', '2027-05-15', null]);
    await undo(done.importId);
  });

  it('makes 2.1 a release when asked, whose likely date falls after Release 2’s, and takes it out again with the import', async () => {
    const before = await forecasts();
    const done = await apply(await stored('wadi-ghaim-jira.csv', CSV), { ...F14(), versions: { '2.1': 'create' } });
    const rows = await imported();
    expect([...rows.values()].filter((r) => r.release === '2.1').map((r) => r.key).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))).toEqual(['WGA-4', 'WGA-5', 'WGA-6', 'WGA-7', 'WGA-8', 'WGA-9', 'WGA-10', 'WGA-11', 'WGA-14', 'WGA-19']);
    const after = await forecasts();
    expect(after.slice(0, 2)).toEqual(before);
    const release2 = after.find((r) => r.number === 2)!;
    const release3 = after.find((r) => r.number === 3)!;
    expect(release2.likely).toBe('2027-06-03');
    expect(release3.likely).not.toBeNull();
    expect(release3.likely! > release2.likely!).toBe(true);
    expect((await page()).releases.find((r) => r.number === 3)).toMatchObject({ name: '2.1', milestone: null });
    await undo(done.importId);
    expect((await page()).releases.map((r) => r.number)).toEqual([1, 2]);
  });

  it('matches a fix version to a release of its name, and puts a choice of release on its items', async () => {
    const release1 = (await page()).releases.find((r) => r.number === 1)!.id;
    const csv = text(CSV).replaceAll(',2.1,', ',Release 1,');
    const file = await stored('renamed.csv', bytesOf(csv));
    expect((await preview(file)).versions).toEqual([{ name: 'Release 1', issues: 10, releaseId: release1 }]);
    const done = await apply(file, { ...F14(), versions: {} });
    expect((await imported()).get('WGA-4')!.release_number).toBe(1);
    await undo(done.importId);
  });

  it('puts only what is done into a release that is delivered: the rest come in without one, and the preview says how many', async () => {
    const api = t.api('layla');
    const made = await api.releases.create.mutate({ projectId: t.wg.project, name: '2.1', milestoneId: null, plannedOn: null });
    let brought: string | null = null;
    try {
      const file = await stored('wadi-ghaim-jira.csv', CSV);
      expect((await preview(file, { ...F14(), versions: {} })).warnings.delivered).toEqual([]);
      await api.releases.deliver.mutate({ projectId: t.wg.project, releaseId: made.id, version: made.version, deliveredOn: '2027-03-10', reviewRuleId: null });
      // Of the ten of 2.1, four are done and six are not.
      const p = await preview(file, { ...F14(), versions: {} });
      expect(p.versions).toEqual([{ name: '2.1', issues: 10, releaseId: made.id }]);
      expect(p.warnings.delivered).toEqual([{ releaseId: made.id, items: 6 }]);
      brought = (await apply(file, { ...F14(), versions: {} })).importId;
      const rows = [...(await imported()).values()];
      expect(rows.filter((r) => r.release === '2.1').map((r) => [r.key, r.status]).sort()).toEqual([['WGA-19', 'done'], ['WGA-4', 'done'], ['WGA-5', 'done'], ['WGA-9', 'done']]);
      expect(['WGA-6', 'WGA-7', 'WGA-8', 'WGA-10', 'WGA-11', 'WGA-14'].map((key) => rows.find((r) => r.key === key)!.release)).toEqual([null, null, null, null, null, null]);
    } finally {
      if (brought) await undo(brought);
      await t.owner.query('delete from release where id = $1', [made.id]);
    }
  });

  it('offers another issue type as a story or a task, and imports nothing until it is chosen', async () => {
    const csv = text(CSV).replace('Earn points on every refill,WGA-4,10104,Story,', 'Earn points on every refill,WGA-4,10104,Improvement,');
    const file = await stored('improvement.csv', bytesOf(csv));
    const p = await preview(file, F14());
    expect(p.types).toEqual([{ name: 'Improvement', issues: 1 }]);
    expect(p.kinds.others).toBe(1);
    expect(p.undecided.types).toEqual(['Improvement']);
    await expect(apply(file)).rejects.toSatisfy((e) => message(e) === 'undecided');
    const done = await apply(file, { ...F14(), types: { Improvement: 'task' } });
    expect((await imported()).get('WGA-4')).toMatchObject({ kind: 'task', parent: 'WGA-1', column: 'done' });
    await undo(done.importId);
  });
});

describe('what the import cannot keep, it lists and leaves out', () => {
  it('an estimate outside 0 to 100 with one decimal, a date it cannot read (with an example), a link of another type or to an issue not in the file', async () => {
    let csv = text(CSV);
    csv = csv
      .replace(/^(Filter branches by opening hours,WGA-15,[^\n]*,)3\r/m, (_, head: string) => `${head}150\r`)
      .replace(/^(Get directions to a branch,WGA-16,[^\n]*,)5\r/m, (_, head: string) => `${head}2.25\r`);
    csv = csv.replace('21/Oct/26 9:30 AM', 'the Thursday after');
    csv = csv.replace('Custom field (Story Points)', 'Custom field (Story Points),Outward issue link (Relates),Outward issue link (Blocks)');
    csv = csv
      .split('\r\n')
      .map((line, n) => (n === 0 || line === '' ? line : line.startsWith('Earn points') ? `${line},WGA-9,WGA-99` : `${line},,`))
      .join('\r\n');
    const file = await stored('awkward.csv', bytesOf(csv));
    const p = await preview(file, F14());
    expect(p.warnings.estimates).toEqual([
      { key: 'WGA-15', value: '150' },
      { key: 'WGA-16', value: '2.25' },
    ]);
    expect(p.warnings).toMatchObject({ otherLinks: [{ type: 'Relates', count: 1 }], linksMissing: 1, unreadableDates: 1, unreadableExample: 'the Thursday after' });
    const done = await apply(file);
    const rows = await imported();
    expect([rows.get('WGA-15')!.estimate, rows.get('WGA-16')!.estimate, rows.get('WGA-18')!.status]).toEqual([null, null, 'done']);
    const day = (await t.owner.query("select s.on_day::text from item_state s join plan_task t on t.id = s.task_id where t.project_id = $1 and t.external_key = 'WGA-18'", [t.wg.project])).rows[0].on_day;
    expect(day).toBe('2027-03-10');
    await undo(done.importId);
  });
});
