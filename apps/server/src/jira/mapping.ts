/**
 * Jira's issues against a project (docs/delivery-and-agile.md sections 16.2 and 16.3): what each issue
 * becomes in the backlog, what the preview shows, and what the import writes. The preview and the
 * import both start again from the file as stored and the project as it is now, so what the manager
 * saw is what is written.
 *
 * - The key is kept, and an issue whose key is already in the project is skipped.
 * - Epic, Story, Bug and Task become those kinds; a sub-task becomes a task under its parent, as does
 *   any issue whose parent is not an epic; another type comes in as the story or task the manager chose.
 * - A parent or epic is found by key or by Jira's number, in the file or among what an earlier import
 *   brought in. On a Mixed project what has no parent sits in the first phase that runs in sprints.
 * - A status becomes the column of its name, or the column the manager chose; until every status has
 *   one, nothing is imported.
 * - The last sprint is the issue's latest; every item lands in the backlog, outside any sprint, and
 *   keeps its Jira sprints in its history.
 * - A fix version becomes the release of its name, a release made for it, or none, as the manager chose. What a
 *   release delivered is settled, so an item that isn't done comes in without a release that is delivered.
 * - Story points are kept as given from 0 to 100 with one decimal; any other value is left out and listed.
 * - Jira's rank orders the backlog's items when given; otherwise the file's order does.
 * - An assignee is found among the project's people by name or email, as the Microsoft Project import
 *   finds them; anyone not found is listed and their items come in unassigned. No person is made.
 * - A done issue's resolved date is the day it was done, in its history; a due date becomes a deadline
 *   only when the manager says so.
 * - "Blocks" becomes a finish-to-start link, the blocked issue waiting for the other; other link types,
 *   links to issues not brought in, to or from an epic, or that would make a loop are counted and left out.
 * - Comments, attachments, labels, components, priority, time tracking and watchers are counted and left out.
 */
import { jiraDay, type JiraFile, type JiraIssue, type JiraLeftOut } from '@almodeer/documents';
import type { ColumnCategory } from '@almodeer/domain';
import { messages } from '@almodeer/i18n';
import { wouldCreateCycle } from '@almodeer/schedule';
import { z } from 'zod';
import { nameKey } from '../transfer/planImport';

/** Rows the preview lists as they would sit in the backlog; the rest are counted. */
const PREVIEW_ROWS = 12;
const MAX_NAME = 300;
const MAX_NOTES = 10_000;
const MAX_RELEASE_NAME = 80;

const choiceName = z.string().min(1).max(255);

/** What the manager chose in the preview. */
export const jiraChoicesInput = z.object({
  /** A status, as Jira writes it, to a column of the board. */
  statuses: z.record(choiceName, z.uuid()).default({}),
  /** A fix version to a release of the project, a release made for it, or none. */
  versions: z.record(choiceName, z.union([z.uuid(), z.enum(['create', 'none'])])).default({}),
  /** An issue type other than Epic, Story, Bug, Task and Sub-task, as a story or a task. */
  types: z.record(choiceName, z.enum(['story', 'task'])).default({}),
  /** Bring Jira's due dates in as deadlines. */
  dueDates: z.boolean().default(false),
});
export type JiraChoices = z.infer<typeof jiraChoicesInput>;

/** The project as the import meets it, read under the manager's own access. */
export interface JiraProject {
  approach: 'agile' | 'hybrid';
  /** On a Mixed project, the first phase that runs in sprints, where what has no parent goes. */
  sprintPhaseId: string | null;
  columns: { id: string; name: string | null; preset: 'to_do' | 'in_progress' | 'in_review' | 'done' | null; category: ColumnCategory }[];
  releases: { id: string; number: number; name: string | null; delivered: boolean }[];
  people: { id: string; name: string; email: string | null }[];
  /** The rows an earlier import brought in, by their key. */
  keys: Map<string, { id: string; kind: 'epic' | 'story' | 'bug' | 'task' }>;
}

type Kind = 'epic' | 'story' | 'bug' | 'task';

/** What the import writes for one issue (app.apply_jira_import). */
export interface JiraRow {
  key: string;
  kind: Kind;
  name: string;
  notes: string | null;
  estimate: number | null;
  column: string | null;
  status: ColumnCategory;
  deadline: string | null;
  people: string[];
  parentRow: number | null;
  parentTask: string | null;
  release: string | null;
  madeRelease: number | null;
  sprints: string[];
  doneOn: string | null;
}

export interface JiraWarnings {
  /** Story points left out: outside 0 to 100 with one decimal, or on an epic or a sub-task. */
  estimates: { key: string; value: string }[];
  /** Links of other types than "Blocks", by type, each counted once. */
  otherLinks: { type: string; count: number }[];
  linksMissing: number;
  linksEpics: number;
  linksLooping: number;
  /** Issues whose parent or epic is neither in the file nor brought in before. */
  parentsMissing: number;
  /** Items with more than one fix version: the first is kept. */
  moreVersions: number;
  /** Items not done that come in without the release of their fix version, which is delivered, by that release. */
  delivered: { releaseId: string; items: number }[];
  /** Dates that could not be read, with one of them as written. */
  unreadableDates: number;
  unreadableExample: string | null;
}

export interface JiraPreview {
  format: 'csv' | 'xml';
  /** Issues the import would bring in, and those already here, skipped by their key. */
  issues: number;
  alreadyHere: number;
  /** Rows of the file with no key or summary. */
  skipped: number;
  kinds: { epics: number; stories: number; bugs: number; tasks: number; subtasks: number; others: number };
  statuses: { name: string; issues: number; columnId: string | null }[];
  types: { name: string; issues: number }[];
  sprints: string[];
  versions: { name: string; issues: number; releaseId: string | null }[];
  people: { found: string[]; notFound: string[] };
  /** The first items as they would sit in the backlog, in order. */
  rows: { key: string; kind: Kind | null; type: string; name: string; epic: string | null; estimate: number | null; status: string; version: string | null; owner: string | null }[];
  more: number;
  /** Items and sub-tasks with a due date that can be read, which the switch brings in as deadlines. */
  dueDates: number;
  links: number;
  leftOut: JiraLeftOut;
  warnings: JiraWarnings;
}

export interface JiraPlan {
  preview: JiraPreview;
  rows: JiraRow[];
  links: { from: number; to: number }[];
  releases: { name: string }[];
  /** What must still be chosen before importing is offered. */
  undecided: { statuses: string[]; versions: string[]; types: string[] };
  /** Choices naming a column or release the project does not have. */
  invalid: boolean;
}

/** A status, a column, a fix version or a release as compared: case and spacing aside. */
const fold = (s: string) => s.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();

const STANDARD: Record<string, Kind | 'subtask'> = { epic: 'epic', story: 'story', bug: 'bug', task: 'task', subtask: 'subtask' };
/** Epic, Story, Bug, Task and Sub-task, however Jira spells the last ("Sub-task", "Subtask"); null for any other type. */
const typeOf = (type: string): Kind | 'subtask' | null => STANDARD[nameKey(type)] ?? null;

/** Story points as Almodeer keeps an estimate: 0 to 100 with one decimal, or null when the value is outside that. */
export function estimateOf(text: string): number | null {
  const s = text.trim().replace(/^(\d+),(\d+)$/, '$1.$2');
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  if (!(n >= 0 && n <= 100) || Math.abs(Math.round(n * 10) - n * 10) > 1e-9) return null;
  return Math.round(n * 10) / 10;
}

/** The names a column answers to: the team's, or its preset's in English and in Arabic. */
function columnNames(c: JiraProject['columns'][number]): string[] {
  if (c.name) return [c.name];
  if (!c.preset) return [];
  return [messages('en').agile.board.columns[c.preset], messages('ar').agile.board.columns[c.preset]];
}

/** The names a release answers to: its own, or "Release {n}" in English and in Arabic. */
function releaseNames(r: JiraProject['releases'][number]): string[] {
  if (r.name) return [r.name];
  return [messages('en').agile.release.name, messages('ar').agile.release.name].map((t) => t.replace('{number}', String(r.number)));
}

const leftOutSum = (issues: readonly JiraIssue[]): JiraLeftOut => {
  const out: JiraLeftOut = { comments: 0, attachments: 0, labels: 0, components: 0, priorities: 0, timeTracking: 0, watchers: 0 };
  for (const i of issues) for (const k of Object.keys(out) as (keyof JiraLeftOut)[]) out[k] += i.leftOut[k];
  return out;
};

interface Placed {
  issue: JiraIssue;
  /** As the file's type says, before a parent makes it a task. */
  type: Kind | 'subtask' | null;
  kind: Kind | null;
  /** An issue of the file, or a row of the plan an earlier import made, or none. */
  parent: { issue: JiraIssue } | { task: string; kind: Kind } | null;
  item: boolean;
}

/** Works out what importing the file would do to the project, with what the manager has chosen so far. */
export function planJiraImport(file: JiraFile, project: JiraProject, choices: JiraChoices): JiraPlan {
  const here = file.issues.filter((i) => project.keys.has(i.key));
  const incoming = file.issues.filter((i) => !project.keys.has(i.key));
  const byKey = new Map(incoming.map((i) => [i.key, i]));
  // Jira's numbers of every issue in the file, those already here included, so a parent named by its number is found either way.
  const keyOfId = new Map(file.issues.filter((i) => i.id).map((i) => [i.id!, i.key]));
  const warnings: JiraWarnings = { estimates: [], otherLinks: [], linksMissing: 0, linksEpics: 0, linksLooping: 0, parentsMissing: 0, moreVersions: 0, delivered: [], unreadableDates: 0, unreadableExample: null };
  const unreadable = (text: string) => {
    warnings.unreadableDates++;
    warnings.unreadableExample ??= text;
  };

  // Kinds and parents.
  const typeKind = (i: JiraIssue): Kind | 'subtask' | null => typeOf(i.type) ?? choices.types[i.type] ?? null;
  const placed = new Map<string, Placed>();
  for (const issue of incoming) {
    const type = typeKind(issue);
    // An epic sits at the top, or in the phase that runs in sprints, whatever Jira names as its parent.
    const ref = type === 'epic' ? null : (issue.parent ?? issue.epicLink);
    let parent: Placed['parent'] = null;
    if (ref) {
      const key = keyOfId.get(ref) ?? ref;
      const inFile = byKey.get(key);
      const before = project.keys.get(key);
      if (inFile && inFile !== issue) parent = { issue: inFile };
      else if (before) parent = { task: before.id, kind: before.kind };
      else warnings.parentsMissing++;
    }
    placed.set(issue.key, { issue, type, kind: null, parent, item: false });
  }
  const parentKind = (p: Placed['parent']): Kind | 'subtask' | null => (p === null ? null : 'issue' in p ? placed.get(p.issue.key)!.type : p.kind);
  for (const p of placed.values()) {
    // An epic named as a parent holds items; any other parent holds sub-tasks.
    const under = parentKind(p.parent);
    if (p.type === null) p.kind = null;
    else if (p.type === 'epic') p.kind = 'epic';
    else if (under === null || under === 'epic') p.kind = p.type === 'subtask' ? 'task' : p.type;
    else p.kind = 'task';
    p.item = p.kind !== null && p.kind !== 'epic' && (under === null || under === 'epic');
  }
  const all = [...placed.values()];

  // Statuses, to columns.
  const columnIds = new Set(project.columns.map((c) => c.id));
  const statusColumn = new Map<string, string | null>();
  const statusCounts = new Map<string, number>();
  for (const p of all) {
    if (p.kind === 'epic') continue;
    const s = p.issue.status;
    statusCounts.set(s, (statusCounts.get(s) ?? 0) + 1);
    if (statusColumn.has(s)) continue;
    const auto = project.columns.find((c) => columnNames(c).some((n) => fold(n) === fold(s)));
    statusColumn.set(s, auto?.id ?? null);
  }
  let invalid = false;
  const columnFor = (status: string): string | null => {
    const chosen = choices.statuses[status];
    if (chosen !== undefined) {
      if (!columnIds.has(chosen)) invalid = true;
      return columnIds.has(chosen) ? chosen : null;
    }
    return statusColumn.get(status) ?? null;
  };

  // Fix versions, to releases.
  const releaseIds = new Set(project.releases.map((r) => r.id));
  const versionCounts = new Map<string, number>();
  const versionRelease = new Map<string, string | null>();
  for (const p of all) {
    if (!p.item) continue;
    const v = p.issue.fixVersions[0];
    if (p.issue.fixVersions.length > 1) warnings.moreVersions++;
    if (!v) continue;
    versionCounts.set(v, (versionCounts.get(v) ?? 0) + 1);
    if (!versionRelease.has(v)) versionRelease.set(v, project.releases.find((r) => releaseNames(r).some((n) => fold(n) === fold(v)))?.id ?? null);
  }
  const made: { name: string }[] = [];
  const madeIndex = new Map<string, number>();
  const releaseFor = (version: string | undefined): { release: string | null; madeRelease: number | null; decided: boolean } => {
    if (!version) return { release: null, madeRelease: null, decided: true };
    const chosen = choices.versions[version];
    if (chosen === 'none') return { release: null, madeRelease: null, decided: true };
    if (chosen === 'create') {
      if (!madeIndex.has(version)) {
        madeIndex.set(version, made.length);
        made.push({ name: version.trim().slice(0, MAX_RELEASE_NAME) });
      }
      return { release: null, madeRelease: madeIndex.get(version)!, decided: true };
    }
    if (chosen !== undefined) {
      if (!releaseIds.has(chosen)) invalid = true;
      return { release: releaseIds.has(chosen) ? chosen : null, madeRelease: null, decided: releaseIds.has(chosen) };
    }
    const auto = versionRelease.get(version) ?? null;
    return { release: auto, madeRelease: null, decided: auto !== null };
  };

  // People, by email or by name; nobody is made.
  const byEmail = new Map(project.people.filter((p) => p.email).map((p) => [p.email!.trim().toLowerCase(), p]));
  const byName = new Map(project.people.map((p) => [nameKey(p.name), p]));
  const found = new Map<string, string>();
  const notFound = new Map<string, string>();
  const personFor = (i: JiraIssue) => {
    if (!i.assignee && !i.assigneeEmail) return null;
    const person = (i.assigneeEmail ? byEmail.get(i.assigneeEmail.trim().toLowerCase()) : undefined) ?? (i.assignee ? byName.get(nameKey(i.assignee)) : undefined);
    if (person) found.set(person.id, person.name);
    else notFound.set(nameKey(i.assignee ?? i.assigneeEmail!), i.assignee ?? i.assigneeEmail!);
    return person ?? null;
  };

  // Order: epics, then the backlog's items in Jira's rank (or the file's order), then what sits under them.
  const fileIndex = new Map(file.issues.map((i, n) => [i.key, n]));
  const byRank = (a: Placed, b: Placed) => {
    const ra = a.issue.rank;
    const rb = b.issue.rank;
    if (ra !== null && rb !== null && ra !== rb) return ra < rb ? -1 : 1;
    if ((ra === null) !== (rb === null)) return ra === null ? 1 : -1;
    return fileIndex.get(a.issue.key)! - fileIndex.get(b.issue.key)!;
  };
  const order: Placed[] = [];
  const emitted = new Set<string>();
  const groups = [all.filter((p) => p.kind === 'epic'), all.filter((p) => p.item), all.filter((p) => p.kind !== 'epic' && !p.item)].map((g) => g.sort(byRank));
  for (const group of groups) {
    let waiting = group;
    while (waiting.length > 0) {
      const next = waiting.filter((p) => !(p.parent && 'issue' in p.parent && !emitted.has(p.parent.issue.key)));
      // A parent that never comes (a loop of parents in the file) leaves its children at the top.
      if (next.length === 0) {
        for (const p of waiting) p.parent = null;
        continue;
      }
      for (const p of next) {
        order.push(p);
        emitted.add(p.issue.key);
      }
      waiting = waiting.filter((p) => !emitted.has(p.issue.key));
    }
  }
  const rowOf = new Map(order.map((p, n) => [p.issue.key, n]));

  // The rows.
  const undecidedTypes = new Set<string>();
  const undecidedStatuses = new Set<string>();
  const undecidedVersions = new Set<string>();
  const settled = new Map(project.releases.filter((r) => r.delivered).map((r) => [r.id, 0]));
  const rows: JiraRow[] = [];
  let dueDates = 0;
  for (const p of order) {
    const i = p.issue;
    if (p.kind === null) undecidedTypes.add(i.type);
    const column = p.kind === 'epic' ? null : columnFor(i.status);
    if (p.kind !== 'epic' && column === null) undecidedStatuses.add(i.status);
    const category = column ? project.columns.find((c) => c.id === column)!.category : 'not_started';
    let estimate: number | null = null;
    if (i.storyPoints !== null) {
      const value = estimateOf(i.storyPoints);
      if (value !== null && p.item) estimate = value;
      else warnings.estimates.push({ key: i.key, value: i.storyPoints });
    }
    const version = p.item ? releaseFor(i.fixVersions[0]) : { release: null, madeRelease: null, decided: true };
    if (!version.decided) undecidedVersions.add(i.fixVersions[0]!);
    // An item whose status waits for its column isn't counted: it may yet be one that is done.
    const without = column !== null && category !== 'done' && version.release !== null && settled.has(version.release);
    if (without) settled.set(version.release!, settled.get(version.release!)! + 1);
    const person = p.kind === 'epic' ? null : personFor(i);
    let doneOn: string | null = null;
    if (p.kind !== 'epic' && category === 'done' && i.resolved) {
      doneOn = jiraDay(i.resolved);
      if (doneOn === null) unreadable(i.resolved);
    }
    let deadline: string | null = null;
    if (p.kind !== 'epic' && i.due) {
      const day = jiraDay(i.due);
      if (day === null) unreadable(i.due);
      else {
        dueDates++;
        if (choices.dueDates) deadline = day;
      }
    }
    const parent = p.parent;
    rows.push({
      key: i.key,
      kind: p.kind ?? 'story',
      name: i.summary.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME),
      notes: i.description ? i.description.slice(0, MAX_NOTES) : null,
      estimate,
      column: p.item ? column : null,
      status: category,
      deadline,
      people: person ? [person.id] : [],
      parentRow: parent && 'issue' in parent ? rowOf.get(parent.issue.key)! : null,
      parentTask: parent && 'task' in parent ? parent.task : parent === null && p.kind !== null ? project.sprintPhaseId : null,
      release: without ? null : version.release,
      madeRelease: version.madeRelease,
      sprints: i.sprints,
      doneOn,
    });
  }

  // Links: "Blocks" as finish-to-start, the blocked issue waiting; every other link counted by type.
  const links: { from: number; to: number }[] = [];
  const graph: { predecessorId: string; successorId: string }[] = [];
  const tasks = rows.map((r, n) => ({ id: String(n), parentId: r.parentRow === null ? null : String(r.parentRow) }));
  const pairs = new Set<string>();
  const others = new Map<string, Set<string>>();
  for (const p of order) {
    for (const l of p.issue.links) {
      const pair = l.direction === 'outward' ? [p.issue.key, l.key] : [l.key, p.issue.key];
      if (nameKey(l.type) !== 'blocks') {
        const seen = others.get(l.type) ?? new Set<string>();
        seen.add([...pair].sort().join(' '));
        others.set(l.type, seen);
        continue;
      }
      const key = pair.join(' ');
      if (pairs.has(key)) continue;
      pairs.add(key);
      const from = rowOf.get(pair[0]!);
      const to = rowOf.get(pair[1]!);
      if (from === undefined || to === undefined) warnings.linksMissing++;
      else if (rows[from]!.kind === 'epic' || rows[to]!.kind === 'epic') warnings.linksEpics++;
      else if (wouldCreateCycle(graph, String(from), String(to), tasks)) warnings.linksLooping++;
      else {
        graph.push({ predecessorId: String(from), successorId: String(to) });
        links.push({ from, to });
      }
    }
  }
  warnings.delivered = [...settled].filter(([, items]) => items > 0).map(([releaseId, items]) => ({ releaseId, items }));
  warnings.otherLinks = [...others].map(([type, seen]) => ({ type, count: seen.size }));

  const kinds = { epics: 0, stories: 0, bugs: 0, tasks: 0, subtasks: 0, others: 0 };
  for (const p of all) {
    const t = typeOf(p.issue.type);
    if (t === 'epic') kinds.epics++;
    else if (t === 'story') kinds.stories++;
    else if (t === 'bug') kinds.bugs++;
    else if (t === 'task') kinds.tasks++;
    else if (t === 'subtask') kinds.subtasks++;
    else kinds.others++;
  }
  const sprints: string[] = [];
  for (const p of order) for (const s of p.issue.sprints) if (!sprints.includes(s)) sprints.push(s);
  const nameOfRow = (n: number | null) => (n === null ? null : rows[n]!.name);
  const itemRows = order.map((p, n) => ({ p, n })).filter(({ p }) => p.item);
  const otherTypes = new Map<string, number>();
  for (const p of all) if (typeOf(p.issue.type) === null) otherTypes.set(p.issue.type, (otherTypes.get(p.issue.type) ?? 0) + 1);

  return {
    preview: {
      format: file.format,
      issues: incoming.length,
      alreadyHere: here.length,
      skipped: file.skipped,
      kinds,
      statuses: [...statusCounts].map(([name, issues]) => ({ name, issues, columnId: statusColumn.get(name) ?? null })),
      types: [...otherTypes].map(([name, issues]) => ({ name, issues })),
      sprints,
      versions: [...versionCounts].map(([name, issues]) => ({ name, issues, releaseId: versionRelease.get(name) ?? null })),
      people: { found: [...found.values()], notFound: [...notFound.values()] },
      rows: itemRows.slice(0, PREVIEW_ROWS).map(({ p, n }) => {
        const r = rows[n]!;
        const epic = r.parentRow !== null && rows[r.parentRow]!.kind === 'epic' ? nameOfRow(r.parentRow) : null;
        return {
          key: r.key,
          kind: p.kind,
          type: p.issue.type,
          name: r.name,
          epic,
          estimate: r.estimate,
          status: p.issue.status,
          version: p.issue.fixVersions[0] ?? null,
          owner: r.people[0] ? (found.get(r.people[0]) ?? null) : null,
        };
      }),
      more: Math.max(0, itemRows.length - PREVIEW_ROWS),
      dueDates,
      links: links.length,
      leftOut: leftOutSum(incoming),
      warnings,
    },
    rows,
    links,
    releases: made,
    undecided: { statuses: [...undecidedStatuses], versions: [...undecidedVersions], types: [...undecidedTypes] },
    invalid,
  };
}
