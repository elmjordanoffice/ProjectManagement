/**
 * Wadi Ghaim refill app (docs/delivery-and-agile.md section 22.2), hand-written demo data, fictional
 * and written by us: the project as the fixture script plays it through the server's routes, day by
 * day, from Thursday 31 December 2026 to Wednesday 10 March 2027, reduced to what the pure modules
 * read. Every item's history is the `item_state` rows the routes would write, so the burndown, the
 * velocity, the release forecast and the status are computed from rows, never typed in.
 *
 * - The demo: Sprints 1 to 3 finished 13, 18 and 17 points; Sprint 4 started with 19, a bug of 2 was
 *   added on Wednesday 3 March, and 12 points are done by 10 March.
 * - The slow fixture: the same project, made the same way, but its first three sprints finished 6, 9
 *   and 9 points, and Sprint 4 has 4 done.
 *
 * After 10 March the records stay as they are and only the day moves, as the server's status test and
 * Today's warning read them.
 */
import { createCalendar, laySprints, SAUDI_WEEK, sprintSchedule, type Calendar, type MoveTaskInput, type SprintState } from '@almodeer/schedule';
import type { BaselineEvidence, ScheduleEvidence, ScheduleTaskEvidence } from '../forecast';
import type { AgileEvidence } from '../agile/likelySchedule';
import { statesAtEndOf, type ItemStateRow } from '../agile/history';
import type { ColumnCategory, ItemKind } from '../agile/model';
import type { SprintRow } from '../agile/sprints';
import type { ReleaseRow } from '../agile/releaseForecast';
import { recordedTotals } from '../agile/velocity';
import type { StatusEvidence } from '../status';

export const WG_START = '2027-01-03';
export const WG_FINISH = '2027-07-29';
/** The demo's pinned today. */
export const WG_TODAY = '2027-03-10';
/** The fixture is created and its baseline saved on this day. */
export const WG_CREATED = '2026-12-31';

export const wgCalendar: Calendar = createCalendar({ workingWeekdays: SAUDI_WEEK });

export type Person = 'tariq' | 'dana' | 'sami' | 'lina';

export interface WgItem {
  id: string;
  name: string;
  kind: Exclude<ItemKind, 'epic'>;
  epic: string | null;
  release: 'r1' | 'r2' | null;
  points: number | null;
  owner: Person | null;
  /** Acceptance criteria: every story has some, but for "Pay on pick-up or online". */
  criteria: number;
}

export const EPICS = [
  { id: 'e_refill', name: 'Refill ordering', release: 'r1' },
  { id: 'e_review', name: 'Pharmacist review', release: 'r1' },
  { id: 'e_pickup', name: 'Pick-up and payment', release: 'r1' },
  { id: 'e_branch', name: 'Branch tools', release: 'r2' },
] as const;

const story = (id: string, name: string, epic: string, release: 'r1' | 'r2', points: number, owner: Person | null, criteria = 2): WgItem => ({ id, name, kind: 'story', epic, release, points, owner, criteria });

export const ITEMS: readonly WgItem[] = [
  story('s1a', 'Sign in with a phone number', 'e_refill', 'r1', 5, 'tariq'),
  story('s1b', 'See my prescriptions', 'e_refill', 'r1', 5, 'dana'),
  story('s1c', 'Request a refill', 'e_refill', 'r1', 3, 'sami'),
  story('s1d', 'Get a message when a refill is approved', 'e_review', 'r1', 3, 'lina'),
  story('s2a', 'Pharmacist sees the refill queue', 'e_review', 'r1', 5, 'sami'),
  story('s2b', 'Pharmacist checks the prescription', 'e_review', 'r1', 5, 'tariq'),
  story('s2c', 'Cancel a refill request', 'e_refill', 'r1', 2, 'dana'),
  story('s2d', 'Choose a pick-up time', 'e_pickup', 'r1', 3, 'lina'),
  story('s3a', 'Choose a branch for pick-up', 'e_pickup', 'r1', 3, 'tariq'),
  story('s3b', 'Save a favourite branch', 'e_pickup', 'r1', 2, 'dana'),
  story('s3c', 'Pharmacist adds a note to a refill', 'e_review', 'r1', 5, 'sami'),
  story('s3d', 'Refill reminders', 'e_refill', 'r1', 5, 'lina'),
  story('s3e', 'See the price before ordering', 'e_pickup', 'r1', 3, 'tariq'),
  story('s3f', 'Pharmacist rejects a refill with a reason', 'e_review', 'r1', 2, 'dana'),
  story('s4a', 'Reorder a refill from the prescription history', 'e_refill', 'r1', 5, 'tariq'),
  story('s4b', 'See when a refill is ready', 'e_refill', 'r1', 3, 'dana'),
  story('s4c', 'Pharmacist approves or queries a refill', 'e_review', 'r1', 5, 'sami'),
  story('s4d', 'Pay on pick-up or online', 'e_pickup', 'r1', 2, 'dana', 0),
  story('s4e', 'Show each branch’s opening hours', 'e_pickup', 'r1', 1, 'sami'),
  { id: 's4bug', name: 'The refill list shows expired prescriptions', kind: 'bug', epic: 'e_refill', release: 'r1', points: 2, owner: 'lina', criteria: 1 },
  story('b1', 'Pay with a saved card', 'e_pickup', 'r1', 5, null),
  story('b2', 'Order a refill for a family member', 'e_refill', 'r1', 8, null),
  story('b3', 'Pharmacist sees the refill history', 'e_review', 'r1', 5, null),
  story('b4', 'Show a pick-up code at the counter', 'e_pickup', 'r1', 3, null),
  story('b5', 'Cancel a pick-up', 'e_pickup', 'r1', 3, null),
  story('b6', 'Switch between Arabic and English', 'e_refill', 'r1', 3, null),
  story('r2a', 'Branch stock of each medicine', 'e_branch', 'r2', 8, null),
  story('r2b', 'Branch staff see the day’s pick-ups', 'e_branch', 'r2', 8, null),
  story('r2c', 'Mark a refill as collected', 'e_branch', 'r2', 5, null),
  story('r2d', 'Branch manager’s daily summary', 'e_branch', 'r2', 8, null),
  story('r2e', 'Move a refill to another branch', 'e_branch', 'r2', 8, null),
  story('r2f', 'Branch staff set the opening hours', 'e_branch', 'r2', 5, null),
  story('r2g', 'Print a pick-up slip', 'e_branch', 'r2', 3, null),
  story('r2h', 'Branch staff search for a patient', 'e_branch', 'r2', 5, null),
  story('r2i', 'Hold a refill past its pick-up day', 'e_branch', 'r2', 5, null),
  story('r2j', 'Branch report of uncollected refills', 'e_branch', 'r2', 5, null),
  { id: 'pipeline', name: 'Set up the build pipeline', kind: 'task', epic: null, release: null, points: null, owner: null, criteria: 0 },
];

export const RELEASES: readonly ReleaseRow[] = [
  { id: 'r1', number: 1, name: 'Release 1', milestoneId: 'm1', plannedOn: '2027-04-08', deliveredOn: null },
  { id: 'r2', number: 2, name: 'Release 2', milestoneId: 'm2', plannedOn: '2027-06-03', deliveredOn: null },
];

/** How a sprint was played: what it held at its start, what was added and done on which day, and where each unfinished item went at its close. */
export interface SprintPlay {
  planned: string[];
  added?: { item: string; on: string }[];
  progress?: { item: string; on: string; to: ColumnCategory }[];
  done: { item: string; on: string }[];
  /** Unfinished items at the close: to the next sprint, or back to the backlog and later planned into a sprint again. */
  carried?: Record<string, 'next' | 'backlog'>;
}

const DEMO: SprintPlay[] = [
  {
    planned: ['s1a', 's1b', 's1c', 's1d'],
    done: [{ item: 's1c', on: '2027-01-21' }, { item: 's1a', on: '2027-01-25' }, { item: 's1b', on: '2027-01-27' }],
    carried: { s1d: 'backlog' },
  },
  {
    planned: ['s1d', 's2a', 's2b', 's2c', 's2d'],
    done: [{ item: 's1d', on: '2027-02-02' }, { item: 's2c', on: '2027-02-03' }, { item: 's2a', on: '2027-02-07' }, { item: 's2d', on: '2027-02-09' }, { item: 's2b', on: '2027-02-11' }],
  },
  {
    planned: ['s3a', 's3b', 's3c', 's3d', 's3e', 's3f'],
    done: [{ item: 's3b', on: '2027-02-16' }, { item: 's3f', on: '2027-02-17' }, { item: 's3c', on: '2027-02-21' }, { item: 's3e', on: '2027-02-23' }, { item: 's3d', on: '2027-02-25' }],
    carried: { s3a: 'next' },
  },
  {
    planned: ['s4a', 's4b', 's4c', 's3a', 's4d', 's4e'],
    added: [{ item: 's4bug', on: '2027-03-03' }],
    progress: [
      { item: 's3a', on: '2027-02-28', to: 'in_progress' },
      { item: 's4c', on: '2027-03-01', to: 'in_progress' },
      { item: 's4e', on: '2027-03-07', to: 'in_progress' },
      { item: 's4c', on: '2027-03-09', to: 'in_progress' },
    ],
    done: [{ item: 's4a', on: '2027-03-02' }, { item: 's4b', on: '2027-03-04' }, { item: 's4d', on: '2027-03-08' }, { item: 's4bug', on: '2027-03-08' }],
  },
];

const SLOW: SprintPlay[] = [
  { planned: ['s1a', 's1b', 's1c', 's1d'], done: [{ item: 's1c', on: '2027-01-24' }, { item: 's1d', on: '2027-01-27' }], carried: { s1a: 'next', s1b: 'next' } },
  { planned: ['s1a', 's1b', 's2a', 's2c', 's3b'], done: [{ item: 's2c', on: '2027-02-04' }, { item: 's1b', on: '2027-02-09' }, { item: 's3b', on: '2027-02-11' }], carried: { s1a: 'next', s2a: 'next' } },
  { planned: ['s1a', 's2a', 's2d', 's3e', 's4b', 's3a'], done: [{ item: 's2d', on: '2027-02-18' }, { item: 's3e', on: '2027-02-22' }, { item: 's4b', on: '2027-02-25' }], carried: { s1a: 'next', s2a: 'next', s3a: 'next' } },
  { planned: ['s1a', 's2a', 's3a', 's4e', 's3f', 's3c'], done: [{ item: 's3a', on: '2027-03-02' }, { item: 's4e', on: '2027-03-08' }] },
];

/** How each fixture's sprints were played, for the server's fixture, which plays them through the database's own functions. */
export const WG_PLAYS: Readonly<Record<'demo' | 'slow', readonly SprintPlay[]>> = { demo: DEMO, slow: SLOW };

/** The project's ten planned sprints of the Build phase, two weeks each from Sunday 17 January 2027. */
export const SPRINT_DATES = laySprints('2027-01-17', 10, 2, wgCalendar);
/** The sprints played: started on their first day, the first three closed on their last day. */
const PLAYED = 4;

export interface WgSprint {
  id: string;
  number: number;
  startsOn: string;
  endsOn: string;
  startedAt: string | null;
  closedAt: string | null;
  closedOn: string | null;
}

export interface WadiGhaim {
  kind: 'demo' | 'slow';
  /** Every `item_state` row, in the order recorded. */
  rows: ItemStateRow[];
  sprints: WgSprint[];
  /** The sprints as they stood at the end of a day: states and the totals recorded at their start and close. */
  sprintsOn(day: string): SprintRow[];
  /** The status evidence at the end of a day, as `app.status_evidence` would return it. */
  evidenceOn(day: string): StatusEvidence;
}

const at = (day: string, hour: number, seq = 0) => `${day}T${String(hour).padStart(2, '0')}:00:${String(seq).padStart(2, '0')}Z`;
const tenths = (points: number | null) => (points === null ? null : Math.round(points * 10));

/** The demo, or the slow fixture. */
export function wadiGhaim(kind: 'demo' | 'slow' = 'demo'): WadiGhaim {
  const play = kind === 'demo' ? DEMO : SLOW;
  const byId = new Map(ITEMS.map((i) => [i.id, i]));
  const sprints: WgSprint[] = SPRINT_DATES.map((d, i) => ({
    id: `sprint${i + 1}`,
    number: i + 1,
    ...d,
    startedAt: i < PLAYED ? at(d.startsOn, 6) : null,
    closedAt: i < PLAYED - 1 ? at(d.endsOn, 15) : null,
    closedOn: i < PLAYED - 1 ? d.endsOn : null,
  }));

  const rows: ItemStateRow[] = [];
  const state = new Map<string, ItemStateRow>();
  const write = (itemId: string, on: string, when: string, change: Partial<ItemStateRow>) => {
    const item = byId.get(itemId)!;
    const before: ItemStateRow = state.get(itemId) ?? { itemId, on, at: when, sprintId: null, releaseId: item.release, category: 'not_started', estimateTenths: tenths(item.points) };
    const row = { ...before, ...change, on, at: when };
    state.set(itemId, row);
    rows.push(row);
  };
  // Every item but the bug is written on the day the project is made, in the backlog's order.
  ITEMS.filter((i) => i.id !== 's4bug').forEach((i, n) => write(i.id, WG_CREATED, at(WG_CREATED, 9, n), {}));
  play.forEach((p, k) => {
    const sprint = sprints[k]!;
    // Planned before the start, on the sprint's first morning.
    p.planned.forEach((id, n) => write(id, sprint.startsOn, at(sprint.startsOn, 5, n), { sprintId: sprint.id }));
    for (const a of p.added ?? []) write(a.item, a.on, at(a.on, 10), { sprintId: sprint.id });
    const events = [...(p.progress ?? []).map((e) => ({ ...e, hour: 8 })), ...p.done.map((d) => ({ item: d.item, on: d.on, to: 'done' as ColumnCategory, hour: 12 }))].sort((a, b) => a.on.localeCompare(b.on) || a.hour - b.hour);
    events.forEach((e, n) => write(e.item, e.on, at(e.on, e.hour, n), { category: e.to }));
    if (sprint.closedAt) {
      const next = sprints[k + 1]!;
      for (const [id, choice] of Object.entries(p.carried ?? {})) write(id, sprint.closedOn!, sprint.closedAt, { sprintId: choice === 'next' ? next.id : null, category: 'not_started' });
    }
  });

  const playedTo = (day: string) => (day < WG_TODAY ? day : WG_TODAY);
  const sprintState = (s: WgSprint, day: string): SprintState => {
    const d = playedTo(day);
    if (s.closedOn && s.closedOn <= d) return 'closed';
    if (s.startedAt && s.startsOn <= d) return 'active';
    return 'planned';
  };
  const sprintsOn = (day: string): SprintRow[] =>
    sprints.map((s) => {
      const st = sprintState(s, day);
      const totals = recordedTotals(rows, { id: s.id, startedAt: st === 'planned' ? null : s.startedAt, closedAt: st === 'closed' ? s.closedAt : null });
      return { id: s.id, number: s.number, startsOn: s.startsOn, endsOn: s.endsOn, state: st, phaseId: 'build', planned: totals.planned, done: totals.done };
    });

  const baseline = baselineOf();
  const evidenceOn = (day: string): StatusEvidence => {
    if (day < '2027-01-14') throw new RangeError('The fixture is read from 14 January 2027, once Discovery is done');
    const d = playedTo(day);
    const states = statesAtEndOf(rows, d);
    const items = ITEMS.map((i) => {
      const s = states.get(i.id);
      return { id: i.id, kind: i.kind, sprintId: s?.sprintId ?? null, releaseId: i.release, estimateTenths: tenths(i.points), done: s?.category === 'done' };
    });
    const rowsOn = sprintsOn(day);
    const agile: AgileEvidence = {
      approach: 'hybrid',
      sprintWeeks: 2,
      estimates: 'points',
      phases: [{ id: 'build', plannedSprints: 10 }],
      sprints: rowsOn.map(({ id, number, startsOn, endsOn, state: st, phaseId, planned, done }) => ({ id, number, startsOn, endsOn, state: st, phaseId, planned, done })),
      releases: RELEASES.map((r) => ({ ...r })),
      items: [...EPICS.map((e) => ({ id: e.id, kind: 'epic' as const, sprintId: null, releaseId: null, estimateTenths: null, done: false })), ...items],
    };
    return { schedule: scheduleEvidence(items, baseline), accepted: [], duties: [], payments: [], budget: null, confidence: [], agile };
  };
  return { kind, rows, sprints, sprintsOn, evidenceOn };
}

function task(id: string, name: string, parentId: string | null, position: number, duration: number, extra: Partial<ScheduleTaskEvidence> = {}): ScheduleTaskEvidence {
  return {
    id,
    parentId,
    position,
    name,
    duration,
    mode: 'auto',
    manualStart: null,
    constraintType: 'ASAP',
    constraintDate: null,
    deadline: null,
    deadlineSource: null,
    altDeadline: null,
    altDeadlineSource: null,
    percentComplete: 0,
    status: 'not_started',
    owedToParty: false,
    ...extra,
  };
}

/**
 * The outline (section 22.2): Discovery's two tasks, done on 7 and 14 January; Build, running in 10
 * sprints after Discovery, holding the epics and their items; Rollout's training and rollout after
 * Build; and the contract's three milestones, owed to Wadi Ghaim Pharmacies, Rollout complete after
 * the rollout.
 */
export function outlineTasks(done: boolean): ScheduleTaskEvidence[] {
  const finished = done ? { percentComplete: 100, status: 'done' as const } : {};
  return [
    task('discovery', 'Discovery', null, 1, 0),
    task('agree', 'Agree the refill journeys with the pharmacists', 'discovery', 1, 5, finished),
    task('write', 'Write the first backlog', 'discovery', 2, 5, finished),
    task('build', 'Build', null, 2, 0),
    task('rollout', 'Rollout', null, 3, 0),
    task('train', 'Train pharmacy staff', 'rollout', 1, 10),
    task('roll', 'Roll out to the branches', 'rollout', 2, 20),
    task('m1', 'First release accepted', null, 4, 0, { deadline: '2027-04-29', deadlineSource: 'Clause 3.2', owedToParty: true }),
    task('m2', 'Full release accepted', null, 5, 0, { deadline: '2027-07-01', deadlineSource: 'Clause 3.3', owedToParty: true }),
    task('m3', 'Rollout complete', null, 6, 0, { deadline: WG_FINISH, deadlineSource: 'Clause 3.4', owedToParty: true }),
  ];
}

export const LINKS = [
  ['agree', 'write'],
  ['write', 'build'],
  ['build', 'train'],
  ['train', 'roll'],
  ['roll', 'm3'],
].map(([a, b]) => ({ id: `${a}>${b}`, predecessorId: a!, successorId: b!, type: 'FS' as const, lag: 0, lagUnit: 'd' as const }));

function scheduleEvidence(items: readonly { id: string; done: boolean }[], baseline: BaselineEvidence): ScheduleEvidence {
  const done = new Set(items.filter((i) => i.done).map((i) => i.id));
  const rows = [
    ...outlineTasks(true),
    ...EPICS.map((e, n) => task(e.id, e.name, 'build', n + 1, 0)),
    ...ITEMS.map((i, n) => task(i.id, i.name, i.epic ?? 'build', 10 + n, 1, done.has(i.id) ? { percentComplete: 100, status: 'done' } : {})),
  ];
  return { startsOn: WG_START, finishesOn: WG_FINISH, calendar: { workingWeekdays: SAUDI_WEEK, holidays: [] }, tasks: rows, links: LINKS, baseline };
}

/** The Schedule baseline Layla approved on 31 December 2026: the outline as scheduled then, Build one block of its ten sprints. */
function baselineOf(): BaselineEvidence {
  const tasks = outlineTasks(false);
  const result = sprintSchedule({
    projectStart: WG_START,
    calendar: wgCalendar,
    statusDate: WG_CREATED,
    tasks: tasks.map((t): MoveTaskInput => ({ id: t.id, parentId: t.parentId, order: t.position, duration: t.duration, mode: 'auto', constraint: { type: 'ASAP', date: null }, deadline: t.deadline, percentComplete: 0, status: 'not_started' })),
    links: LINKS.map((l) => ({ id: l.id, predecessorId: l.predecessorId, successorId: l.successorId, type: l.type, lag: { value: 0, unit: 'd' } })),
    phases: [{ id: 'build', plannedSprints: 10 }],
    items: [],
    sprints: [],
    sprintWeeks: 2,
  });
  const spans = Object.fromEntries(result.schedule.tasks.filter((t) => !t.summary).map((t) => [t.id, { start: t.start, finish: t.finish, duration: t.duration }]));
  return { savedOn: WG_CREATED, tasks: spans };
}

/** The owners of a sprint's items, for the stand-up: who is asked. */
export function ownersIn(sprintId: string, rows: readonly ItemStateRow[], day: string): { itemId: string; ownerIds: Person[] }[] {
  const states = statesAtEndOf(rows, day);
  return [...states.values()].filter((s) => s.sprintId === sprintId).map((s) => ({ itemId: s.itemId, ownerIds: ITEMS.find((i) => i.id === s.itemId)!.owner ? [ITEMS.find((i) => i.id === s.itemId)!.owner!] : [] }));
}
