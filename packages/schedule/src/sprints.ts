/**
 * Work in sprints on the Schedule (docs/delivery-and-agile.md sections 5.3, 7.1 and 17.1; decision
 * E47). The engine itself is unchanged: this layer turns a plan that holds sprints into what the
 * engine schedules, and dates what the engine does not schedule.
 *
 * - A phase that runs in sprints is one task of its planned sprints' working days, scheduled after
 *   its links like any task, whatever it holds. Once its first sprint has started it is a time box
 *   whose start is that sprint's first day, kept there as a manually scheduled task keeps its start.
 * - Backlog rows (epics, stories, bugs and the tasks among them) are not scheduled by links. An item
 *   in a sprint takes its sprint's first and last day; an item in no sprint has no dates and is not on
 *   the Schedule; an epic, or an item with sub-tasks, spans the dates of what it holds.
 * - A sprint starts on the first working day of a week of the project's calendar and ends on the last
 *   working day of its last week. Sprints laid out ahead are back to back, each anchored to whole
 *   weeks, so a holiday on a sprint's first day never shifts the sprints after it.
 */
import type { Calendar } from './calendar';
import { dayNumber } from './calendar';
import { schedule } from './engine';
import type { LinkInput, PlanTaskInput, ScheduleInput, ScheduleResult } from './types';

export const SPRINT_STATES = ['planned', 'active', 'closed', 'cancelled'] as const;
export type SprintState = (typeof SPRINT_STATES)[number];

/** A sprint's own row, as the Schedule reads it. */
export interface SprintSpan {
  id: string;
  /** Its first and last day, working days on the project's calendar. */
  startsOn: string;
  endsOn: string;
  state: SprintState;
  /** The phase that runs in sprints it sits in, on a Mixed project; null on a project in Sprints. */
  phaseId: string | null;
}

/** A sprint's first and last day. */
export interface SprintDates {
  startsOn: string;
  endsOn: string;
}

const DAY_MS = 86_400_000;
const isoOf = (day: number) => new Date(day * DAY_MS).toISOString().slice(0, 10);
const addDays = (date: string, n: number) => isoOf(dayNumber(date) + n);
/** 0 = Sunday … 6 = Saturday. */
const weekdayOf = (date: string) => (((dayNumber(date) + 4) % 7) + 7) % 7;

/**
 * The weekday a working week starts on: the first working weekday after a day off, so Sunday for
 * Sunday to Thursday and Monday for Monday to Friday. A week with no day off starts on Sunday.
 */
export function weekStartDay(workingWeekdays: readonly number[]): number {
  const sorted = [...new Set(workingWeekdays)].sort((a, b) => a - b);
  return sorted.find((d) => !sorted.includes((d + 6) % 7)) ?? sorted[0] ?? 0;
}

/** The first day of a week, on or after the date: the anchor sprints are laid from. */
export function weekStartOnOrAfter(date: string, calendar: Calendar): string {
  const start = weekStartDay(calendar.workingWeekdays);
  return addDays(date, (start - weekdayOf(date) + 7) % 7);
}

/**
 * `count` sprints of `weeks` weeks, back to back from the week starting on `anchor` (a week's first
 * day, as weekStartOnOrAfter gives): each from the first working day on or after its first day to the
 * last working day before the next sprint's first day. A sprint whose weeks hold no working day is
 * left out, so the list can be shorter than `count` only around a closure of whole weeks.
 */
export function laySprints(anchor: string, count: number, weeks: number, calendar: Calendar): SprintDates[] {
  const out: SprintDates[] = [];
  const span = 7 * weeks;
  for (let k = 0; k < count; k++) {
    const from = addDays(anchor, span * k);
    const next = addDays(anchor, span * (k + 1));
    const startsOn = calendar.isWorkday(from) ? from : calendar.nextWorkday(from);
    const endsOn = calendar.previousWorkday(next);
    if (startsOn <= endsOn) out.push({ startsOn, endsOn });
  }
  return out;
}

/** The working days of a sprint of `weeks` weeks with no holiday in it, which a phase's block counts by. */
export function sprintWorkingDays(weeks: number, calendar: Calendar): number {
  return weeks * calendar.workingWeekdays.length;
}

/** The parts of a plan that run in sprints. */
export interface SprintParts {
  /** Top-level rows of a Mixed project that run in sprints, with how many sprints each plans for. */
  phases: readonly { id: string; plannedSprints: number }[];
  /** Backlog rows (epics, stories, bugs and the tasks among them), each with the sprint it is in, if any. */
  items: readonly { id: string; sprintId: string | null }[];
  sprints: readonly SprintSpan[];
  /** The project's sprint length, 1 to 4 weeks. */
  sprintWeeks: number;
}

/** A row the engine does not schedule, dated by its sprint or by what it holds; null dates: not on the Schedule. */
export interface SprintDatedRow {
  id: string;
  /** Its own sprint, or the sprint of the item it is a sub-task of. */
  sprintId: string | null;
  start: string | null;
  finish: string | null;
}

export interface SprintEngineInput<T extends PlanTaskInput> {
  /** The tasks the engine schedules: every row outside sprints, with each phase as one block. */
  tasks: T[];
  /** The links between those tasks; a link to or from a row in sprints is left out, as links never move one. */
  links: LinkInput[];
  /** Phases whose first sprint has started, kept at that sprint's first day. */
  started: string[];
  /** Each phase's block in working days, as the engine schedules it. */
  blocks: Map<string, number>;
  /** The rows in sprints, with their dates. */
  dated: SprintDatedRow[];
}

const live = (s: SprintSpan) => s.state !== 'cancelled';

/** What stands straight under each row that holds others. */
function childrenOf(tasks: readonly Pick<PlanTaskInput, 'id' | 'parentId'>[]): Map<string, string[]> {
  const children = new Map<string, string[]>();
  for (const t of tasks) if (t.parentId !== null) children.set(t.parentId, [...(children.get(t.parentId) ?? []), t.id]);
  return children;
}

/** The rows the engine does not schedule on a plan that holds sprints: what stands under a phase that runs in them, and the backlog with what it holds. */
export function rowsLeftOut(tasks: readonly Pick<PlanTaskInput, 'id' | 'parentId'>[], parts: { phases: readonly { id: string }[]; items: readonly { id: string }[] }): Set<string> {
  const children = childrenOf(tasks);
  const below = (id: string): string[] => (children.get(id) ?? []).flatMap((c) => [c, ...below(c)]);
  const phaseIds = new Set(parts.phases.map((p) => p.id));
  const out = new Set<string>();
  for (const p of parts.phases) for (const id of below(p.id)) out.add(id);
  for (const item of parts.items) {
    if (phaseIds.has(item.id)) continue;
    out.add(item.id);
    for (const id of below(item.id)) out.add(id);
  }
  return out;
}

/**
 * The plan as the engine schedules it when it holds sprints (decision E47): each phase that runs in
 * sprints becomes a leaf of its planned sprints' working days, or of the span of the sprints it holds
 * when they run longer; once a sprint of it has started, it is manual from that sprint's first day. The
 * rows under a phase, and every backlog row, leave the engine and are dated by their sprints.
 */
export function sprintEngineInput<T extends PlanTaskInput>(tasks: readonly T[], links: readonly LinkInput[], parts: SprintParts, calendar: Calendar): SprintEngineInput<T> {
  const phaseIds = new Set(parts.phases.map((p) => p.id));
  const children = childrenOf(tasks);
  const removed = rowsLeftOut(tasks, parts);

  const sprintOf = new Map(parts.sprints.filter(live).map((s) => [s.id, s]));
  const perSprint = sprintWorkingDays(parts.sprintWeeks, calendar);
  const blocks = new Map<string, number>();
  const started: string[] = [];
  const firstStart = new Map<string, string>();
  for (const p of parts.phases) {
    const own = parts.sprints.filter((s) => live(s) && s.phaseId === p.id).sort((a, b) => a.startsOn.localeCompare(b.startsOn));
    let days = p.plannedSprints * perSprint;
    const first = own[0];
    if (first && own.some((s) => s.state === 'active' || s.state === 'closed')) {
      started.push(p.id);
      firstStart.set(p.id, first.startsOn);
      days = Math.max(days, calendar.workdaysBetween(first.startsOn, own.at(-1)!.endsOn) + 1);
    }
    blocks.set(p.id, days);
  }

  const engineTasks = tasks
    .filter((t) => !removed.has(t.id))
    .map((t): T => {
      if (!phaseIds.has(t.id)) return t;
      const start = firstStart.get(t.id);
      return start ? { ...t, duration: blocks.get(t.id)!, mode: 'manual', start, constraint: { type: 'ASAP', date: null } } : { ...t, duration: blocks.get(t.id)! };
    });
  const engineLinks = links.filter((l) => !removed.has(l.predecessorId) && !removed.has(l.successorId));

  // Rows in sprints: their own sprint's dates, else their nearest item's, else the span of what they hold.
  const sprintIdOf = new Map(parts.items.map((i) => [i.id, i.sprintId]));
  const parentOf = new Map(tasks.map((t) => [t.id, t.parentId]));
  const ownSprint = (id: string): string | null => {
    for (let at: string | null | undefined = id; at && removed.has(at); at = parentOf.get(at)) {
      const s = sprintIdOf.get(at);
      if (s && sprintOf.has(s)) return s;
    }
    return null;
  };
  const dates = new Map<string, { sprintId: string | null; start: string | null; finish: string | null }>();
  const dateOf = (id: string): { sprintId: string | null; start: string | null; finish: string | null } => {
    const known = dates.get(id);
    if (known) return known;
    const sprintId = ownSprint(id);
    let out: { sprintId: string | null; start: string | null; finish: string | null };
    if (sprintId) {
      const s = sprintOf.get(sprintId)!;
      out = { sprintId, start: s.startsOn, finish: s.endsOn };
    } else {
      const held = (children.get(id) ?? []).map(dateOf).filter((d) => d.start !== null);
      out = held.length === 0 ? { sprintId: null, start: null, finish: null } : { sprintId: null, start: held.map((d) => d.start!).sort()[0]!, finish: held.map((d) => d.finish!).sort().at(-1)! };
    }
    dates.set(id, out);
    return out;
  };
  const dated = tasks.filter((t) => removed.has(t.id)).map((t) => ({ id: t.id, ...dateOf(t.id) }));
  return { tasks: engineTasks, links: engineLinks, started, blocks, dated };
}

export interface SprintScheduleResult {
  /** The engine's Schedule of the work outside sprints, each phase one block. */
  schedule: ScheduleResult;
  /** The rows in sprints with their dates, in the order given. */
  dated: SprintDatedRow[];
  /** Each phase's block: its dates on the Schedule and whether its first sprint has started. */
  phases: { id: string; start: string; finish: string; started: boolean }[];
}

/** The Schedule of a plan that holds sprints: Plan → Schedule's timeline and grid (section 17.1). */
export function sprintSchedule(input: ScheduleInput & SprintParts): SprintScheduleResult {
  const prepared = sprintEngineInput(input.tasks, input.links, input, input.calendar);
  const result = schedule({ projectStart: input.projectStart, calendar: input.calendar, statusDate: input.statusDate, tasks: prepared.tasks, links: prepared.links });
  const byId = new Map(result.tasks.map((t) => [t.id, t]));
  return {
    schedule: result,
    dated: prepared.dated,
    phases: input.phases.flatMap((p) => {
      const t = byId.get(p.id);
      return t ? [{ id: p.id, start: t.start, finish: t.finish, started: prepared.started.includes(p.id) }] : [];
    }),
  };
}
