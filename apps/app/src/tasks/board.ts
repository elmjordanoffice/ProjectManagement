/** The board's columns: what has begun, what can begin, and what waits, stacked behind the piece that holds it. Apart from React, so that it can be tested. */
import { calendarDaysBetween, heldBackBy, isWaiting } from '@almodeer/domain';
import type { PlanTask } from '../plan/data';
import { endedOn, type ScheduleRow } from '../schedule/work';

export type Row = Omit<ScheduleRow, 'folded'>;
export type Column = PlanTask['status'];
export const COLUMNS: readonly Column[] = ['not_started', 'in_progress', 'done'];

type Open = Pick<PlanTask, 'status' | 'ready' | 'late' | 'start' | 'finish' | 'milestone'> & Partial<Pick<PlanTask, 'delivered'>>;

/** Nothing keeps it from starting, and its day to start has come and gone. */
export const shouldHaveStarted = (task: Open, today: string): boolean => task.status === 'not_started' && task.ready && !task.delivered && (task.late || (task.milestone ? task.finish : task.start) < today);

/** Nothing keeps it from starting, and it isn't told to have started already. */
export const canStart = (task: Open, today: string): boolean => task.status === 'not_started' && task.ready && !task.delivered && !shouldHaveStarted(task, today);

const linkOf = ({ id, status, waitingOn, delivered }: PlanTask) => ({ id, status, waitingOn, deliveredOn: delivered?.on ?? null });

/** For every piece that waits, all that keeps it, however far back. */
export function heldBy(tasks: readonly PlanTask[]): Map<string, string[]> {
  const links = new Map(tasks.map((task) => [task.id, linkOf(task)]));
  return new Map(tasks.filter((task) => !task.summary && isWaiting(linkOf(task))).map((task) => [task.id, heldBackBy(task.id, links)]));
}

/** How many pieces wait behind each. */
export function behindEach(held: ReadonlyMap<string, readonly string[]>): Map<string, number> {
  const out = new Map<string, number>();
  for (const before of held.values()) for (const id of before) out.set(id, (out.get(id) ?? 0) + 1);
  return out;
}

export interface Stack {
  /** The piece everything in it waits behind. */
  root: Row;
  rows: Row[];
  /** How many of them, first in the list, are past their date. */
  late: number;
}

export interface Board {
  /** Not started, and something before it is open. Delivered milestones stand beside them: they wait for their party (E168). */
  waiting: { given: Row[]; stacks: Stack[]; count: number };
  toStart: Row[];
  can: Row[];
  doing: Row[];
  done: Row[];
  /** Those of them that ended in the last seven days. */
  recent: Row[];
}

const dueOf = ({ task }: Row): string => task.due ?? task.finish;
/** What ended in this many days stays in sight on the board. */
const LATELY = 7;
const endOf = ({ task }: Row): string => endedOn(task) ?? task.finish;
const byDue = (a: Row, b: Row) => dueOf(a).localeCompare(dueOf(b)) || a.task.row - b.task.row;
const byStart = (a: Row, b: Row) => a.task.start.localeCompare(b.task.start) || a.task.row - b.task.row;

/** What waits, behind the piece that holds the most of it, then the rest behind the next one, so that each is in one stack and all of a stack waits for its name. */
export function stacksOf(waiting: readonly Row[], every: ReadonlyMap<string, Row>, held: ReadonlyMap<string, readonly string[]>): Stack[] {
  const roots = new Map(waiting.map((row) => [row, (held.get(row.task.id) ?? []).filter((id) => every.has(id) && !held.has(id))]));
  const stacks: Stack[] = [];
  let left = [...waiting];
  while (left.length) {
    const holds = new Map<string, Row[]>();
    for (const row of left) for (const id of roots.get(row)!) holds.set(id, [...(holds.get(id) ?? []), row]);
    const [root, rows] = [...holds].sort(([a, x], [b, y]) => y.length - x.length || every.get(a)!.task.row - every.get(b)!.task.row)[0] ?? [];
    // One that waits for itself in a loop has nothing at its start: it is behind the first piece it names.
    if (!root || !rows) {
      const first = left[0]!;
      const named = first.task.waitingOn.map((id) => every.get(id)).find((row) => row);
      if (named) stacks.push(stacked(named, [first]));
      left = left.slice(1);
      continue;
    }
    stacks.push(stacked(every.get(root)!, rows));
    left = left.filter((row) => !rows.includes(row));
  }
  return stacks;
}

function stacked(root: Row, rows: readonly Row[]): Stack {
  const late = rows.filter(({ task }) => task.late).sort(byDue);
  return { root, rows: [...late, ...rows.filter(({ task }) => !task.late).sort(byStart)], late: late.length };
}

export function boardOf(rows: readonly Row[], every: ReadonlyMap<string, Row>, held: ReadonlyMap<string, readonly string[]>, today: string): Board {
  const todo = rows.filter(({ task }) => task.status === 'not_started');
  const given = todo.filter(({ task }) => task.delivered).sort(byDue);
  const waits = todo.filter(({ task }) => !task.delivered && held.has(task.id));
  const behind = behindEach(held);
  const holds = ({ task }: Row) => behind.get(task.id) ?? 0;
  const done = rows.filter(({ task }) => task.status === 'done').sort((a, b) => endOf(b).localeCompare(endOf(a)) || b.task.row - a.task.row);
  return {
    waiting: { given, stacks: stacksOf(waits, every, held), count: given.length + waits.length },
    toStart: todo.filter(({ task }) => shouldHaveStarted(task, today)).sort(byStart),
    can: todo.filter(({ task }) => canStart(task, today)).sort(byDue),
    // First what the most waits behind.
    doing: rows.filter(({ task }) => task.status === 'in_progress').sort((a, b) => holds(b) - holds(a) || byDue(a, b)),
    done,
    recent: done.filter((row) => calendarDaysBetween(endOf(row), today) < LATELY),
  };
}

export const inColumn = (board: Board, column: Column): number => ({ not_started: board.waiting.count + board.toStart.length + board.can.length, in_progress: board.doing.length, done: board.done.length })[column];

/** People as the plan comes to them, each where their first piece is: an order that ranks nobody. */
export function inPlanOrder<T>(people: readonly T[], idOf: (person: T) => string, tasks: readonly Pick<PlanTask, 'summary' | 'row' | 'assignees'>[]): T[] {
  const first = new Map<string, number>();
  for (const task of tasks) if (!task.summary) for (const { personId } of task.assignees) first.set(personId, Math.min(first.get(personId) ?? Infinity, task.row));
  const at = (person: T) => first.get(idOf(person)) ?? Infinity;
  return people
    .map((person, i) => ({ person, i }))
    .sort((a, b) => at(a.person) - at(b.person) || a.i - b.i)
    .map(({ person }) => person);
}

/** The board's rows, where it is split by person or by phase: in the plan's own order, never ranked, and none that is empty. */
export interface Lane {
  id: string;
  /** Null for work with nobody on it, or outside every phase. */
  name: string | null;
  rows: Row[];
}

export function lanesOf(rows: readonly Row[], group: 'person' | 'phase', people: readonly { id: string; name: string }[], phases: readonly { id: string; name: string }[], phaseOf: (id: string) => string | null): Lane[] {
  const lanes: Lane[] =
    group === 'person'
      ? [...people.map(({ id, name }) => ({ id, name, rows: rows.filter(({ task }) => task.assignees.some((a) => a.personId === id)) })), { id: 'none', name: null, rows: rows.filter(({ task }) => !task.assignees.length) }]
      : [...phases.map(({ id, name }) => ({ id, name, rows: rows.filter(({ task }) => phaseOf(task.id) === id) })), { id: 'none', name: null, rows: rows.filter(({ task }) => !phaseOf(task.id)) }];
  return lanes.filter((lane) => lane.rows.length);
}
