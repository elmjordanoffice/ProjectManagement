/**
 * Critical path scheduling with Microsoft Project semantics.
 *
 * Model
 * - Dates are calendar dates (YYYY-MM-DD). Time is counted in whole working days.
 * - Inside the engine every date becomes a working-day boundary index from the calendar. A task
 *   with duration d ≥ 1 occupies [s, e) with e = s + d: s is the start of its first day and e
 *   the end of its last day. It shows start = date(s) and finish = date(e − 1).
 * - A milestone has duration 0 and sits at a point p (s = e = p). The arithmetic only knows p;
 *   for display the engine also tracks which kind of boundary put the milestone there:
 *   - start of day p, shown as date(p): the project start, or a link measured from a start
 *     (SS or SF from a task). An unlinked milestone therefore shows the project start, and an SS
 *     milestone shows the day its predecessor starts.
 *   - end of day p − 1, shown as date(p − 1): a link measured from an end (FS or FF from a
 *     task), a constraint date, or a manual milestone's own date.
 *   A link from another milestone carries that milestone's kind, since its point is the same
 *   instant. When bounds of both kinds meet at p, the start of day wins: on the clock it is the
 *   later of the two. Either way a finish-to-start successor starts at p, which is the
 *   milestone's own date when it is a start of day and the next working day otherwise.
 *   Late dates keep the kind of the scheduled position, so a milestone's late date is its date
 *   moved by its total slack. An ALAP milestone that slides lands at the end of a day.
 * - Constraint dates: a start date D is boundary index(D), a non-working D moving to the next
 *   working day; a finish date D is the end of D (a non-working D moves back to the previous
 *   working day). For a milestone both mean the end of D.
 * - A milestone with a deadline that nothing leads to yet stands on its deadline, where Microsoft Project
 *   leaves it on the project start: the day it was promised for is all the plan knows of it. The
 *   first link into it, or a date rule of its own, decides from then on.
 * - Forward pass, predecessors first: links (FS, SS, FF, SF, with lag or lead) push auto tasks
 *   later, and no auto task starts before the project start. SNET and FNET only push later;
 *   SNLT, FNLT, MSO and MFO win over links, and each link they break is reported as
 *   `link_conflict`. Manual tasks keep the person's start and are never moved; links they break
 *   are reported too, and they still drive their successors.
 * - Backward pass from the project finish F (the latest leaf finish): late dates flow back
 *   through every link; SNLT, FNLT, MSO, MFO and deadlines cap late finish. Work that is done can't
 *   miss a date any more, so neither its date rule nor a link it broke makes anything critical.
 * - ALAP tasks then slide later by their free slack, latest tasks first, so no other task moves.
 * - Slack is measured from where a task actually sits: total slack = late start − scheduled
 *   start, free slack = room before a successor or the project finish moves. That is the early
 *   start for every task except an ALAP task that slid, which usually ends up with no slack and,
 *   as in MS Project, critical. A leaf is critical when its total slack is ≤ 0.
 * - Summary tasks roll up from their children. Links to them are refused and constraints on them
 *   ignored, both reported.
 */
import type { Calendar } from './calendar';
import { assertDate } from './calendar';
import { ScheduleInputError } from './errors';
import { orderGraph } from './graph';
import { progressState } from './progress';
import type { ConstraintType, Issue, Lag, LinkType, ScheduleInput, ScheduleResult, ScheduledTask } from './types';
import { outline } from './wbs';

const DATED = new Set<ConstraintType>(['SNET', 'SNLT', 'FNET', 'FNLT', 'MSO', 'MFO']);

interface Edge {
  from: number;
  to: number;
  type: LinkType;
  /** In whole working days. */
  lag: number;
  id: string;
}

/** A leaf task's position in working-day boundary indices. */
export interface Boundaries {
  start: number;
  finish: number;
  earlyStart: number;
  earlyFinish: number;
  lateStart: number;
  lateFinish: number;
  /** The earliest its finish-to-start and start-to-start links and the project start let it start, before any date of its own. */
  linkedStart: number;
  /** The earliest its finish-to-finish and start-to-finish links let it finish; null where it has none. */
  linkedFinish: number | null;
}

/** Rounds halves away from zero, so a lead rounds the same way as the matching lag. */
function roundHalfAway(x: number): number {
  const r = Math.round(Math.abs(x));
  return x < 0 && r > 0 ? -r : r;
}

function lagDays(lag: Lag, predecessorDuration: number, linkId: string): number {
  if (lag.unit === '%') {
    if (!Number.isFinite(lag.value)) throw new ScheduleInputError('invalid_number', linkId, `Link ${linkId} has no usable lag`);
    return roundHalfAway((lag.value / 100) * predecessorDuration);
  }
  if (!Number.isInteger(lag.value)) {
    throw new ScheduleInputError('invalid_number', linkId, `Link ${linkId} needs a lag in whole working days`);
  }
  return lag.value;
}

/** The early start an auto task takes, given the earliest its links and the project start allow. */
function constrainStart(type: ConstraintType, earliest: number, fromStartDate: number, fromFinishDate: number): number {
  switch (type) {
    case 'ASAP':
    case 'ALAP':
      return earliest;
    case 'SNET':
      return Math.max(earliest, fromStartDate);
    case 'FNET':
      return Math.max(earliest, fromFinishDate);
    case 'SNLT':
      return Math.min(earliest, fromStartDate);
    case 'FNLT':
      return Math.min(earliest, fromFinishDate);
    case 'MSO':
      return fromStartDate;
    case 'MFO':
      return fromFinishDate;
  }
}

function minOf(values: readonly string[]): string {
  return values.reduce((a, b) => (b < a ? b : a));
}

function maxOf(values: readonly string[]): string {
  return values.reduce((a, b) => (b > a ? b : a));
}

/** Schedules the plan: dates, slack, the critical path and anything the person should fix. */
export function schedule(input: ScheduleInput): ScheduleResult {
  return scheduleWithBoundaries(input).result;
}

/** `schedule`, plus each leaf task's boundary indices for callers that work in working days. */
export function scheduleWithBoundaries(input: ScheduleInput): { result: ScheduleResult; boundaries: Map<string, Boundaries> } {
  const cal: Calendar = input.calendar;
  const projectStart = cal.index(input.projectStart);
  const statusDate = input.statusDate ?? input.projectStart;
  assertDate(statusDate);

  const entries = outline(input.tasks);
  const n = entries.length;
  const position = new Map(entries.map((entry, i) => [entry.id, i]));
  const byId = new Map(input.tasks.map((task) => [task.id, task]));
  const tasks = entries.map((entry) => byId.get(entry.id)!);
  const summary = entries.map((entry) => entry.childIds.length > 0);

  const onOrBefore = (date: string) => (cal.isWorkday(date) ? cal.index(date) : cal.index(date) - 1);
  const startAt = (date: string, milestone: boolean) => (milestone ? onOrBefore(date) + 1 : cal.index(date));
  const finishAt = (date: string) => onOrBefore(date) + 1;

  const duration = new Array<number>(n).fill(0);
  const milestone = new Array<boolean>(n).fill(false);
  const manual = new Array<boolean>(n).fill(false);
  const done = new Array<boolean>(n).fill(false);
  const kind = new Array<ConstraintType>(n).fill('ASAP');
  const constraintStart = new Array<number>(n).fill(0);
  const constraintFinish = new Array<number>(n).fill(0);
  const deadline = new Array<number>(n).fill(Infinity);

  tasks.forEach((task, i) => {
    if (task.deadline) assertDate(task.deadline);
    if (summary[i]) {
      return;
    }
    if (!Number.isInteger(task.duration) || task.duration < 0) {
      throw new ScheduleInputError('invalid_number', task.id, `Task ${task.id} needs a duration of whole working days, 0 or more`);
    }
    if (!(task.percentComplete >= 0 && task.percentComplete <= 100)) {
      throw new ScheduleInputError('invalid_number', task.id, `Task ${task.id} needs a percent complete from 0 to 100`);
    }
    duration[i] = task.duration;
    milestone[i] = task.duration === 0;
    manual[i] = task.mode === 'manual';
    done[i] = task.percentComplete >= 100;
    if (task.deadline) deadline[i] = finishAt(task.deadline);
    const { type, date } = task.constraint;
    if (DATED.has(type)) {
      if (!date) throw new ScheduleInputError('missing_constraint_date', task.id, `Task ${task.id} has a ${type} constraint without a date`);
      constraintStart[i] = startAt(date, milestone[i]!);
      constraintFinish[i] = finishAt(date);
    }
    kind[i] = type;
  });

  // Links: keep the usable ones, report the rest.
  const linkIssues: Issue[] = [];
  const edges: Edge[] = [];
  const pairs = new Set<string>();
  for (const link of input.links) {
    const from = position.get(link.predecessorId);
    const to = position.get(link.successorId);
    if (from === undefined || to === undefined) {
      linkIssues.push({ code: 'unknown_task', linkId: link.id, taskId: from === undefined ? link.predecessorId : link.successorId });
      continue;
    }
    if (from === to) {
      linkIssues.push({ code: 'cycle', taskIds: [link.predecessorId], linkIds: [link.id] });
      continue;
    }
    if (summary[from] || summary[to]) {
      linkIssues.push({ code: 'summary_link', linkId: link.id });
      continue;
    }
    const pair = `${from}>${to}`;
    if (pairs.has(pair)) {
      linkIssues.push({ code: 'duplicate_link', linkId: link.id });
      continue;
    }
    pairs.add(pair);
    edges.push({ from, to, type: link.type, lag: lagDays(link.lag, duration[from]!, link.id), id: link.id });
  }

  const graph = orderGraph(n, edges);
  const cycleIssues: Issue[] = graph.cycles.map((cycle) => ({
    code: 'cycle',
    taskIds: cycle.nodes.map((i) => entries[i]!.id),
    linkIds: cycle.edges.map((k) => edges[k]!.id),
  }));
  const incoming: number[][] = Array.from({ length: n }, () => []);
  const outgoing: number[][] = Array.from({ length: n }, () => []);
  edges.forEach((edge, k) => {
    if (graph.closesCycle[k]) return;
    incoming[edge.to]!.push(k);
    outgoing[edge.from]!.push(k);
  });
  const leaves = graph.order.filter((i) => !summary[i]);

  // Forward pass.
  const es = new Array<number>(n).fill(projectStart);
  const ef = new Array<number>(n).fill(projectStart);
  // Per milestone: true when its early point is a start of day (see the model above).
  const atStartOfDay = new Array<boolean>(n).fill(false);
  const conflicts: string[][] = Array.from({ length: n }, () => []);
  const linkedStart = new Array<number>(n).fill(projectStart);
  const linkedFinish = new Array<number | null>(n).fill(null);
  /** Links that work now done went ahead of: they hold back nothing any more. */
  const overtaken = new Set<number>();
  /** The earliest start the link allows its successor. */
  const required = (k: number) => {
    const edge = edges[k]!;
    const d = duration[edge.to]!;
    switch (edge.type) {
      case 'FS':
        return ef[edge.from]! + edge.lag;
      case 'SS':
        return es[edge.from]! + edge.lag;
      case 'FF':
        return ef[edge.from]! + edge.lag - d;
      case 'SF':
        return es[edge.from]! + edge.lag - d;
    }
  };
  /** Whether the link is measured from a start-of-day boundary of its predecessor. */
  const fromStartOfDay = (k: number) => {
    const edge = edges[k]!;
    return milestone[edge.from] ? atStartOfDay[edge.from]! : edge.type === 'SS' || edge.type === 'SF';
  };
  for (const v of leaves) {
    const task = tasks[v]!;
    const d = duration[v]!;
    for (const k of incoming[v]!) {
      const { type } = edges[k]!;
      if (type === 'FS' || type === 'SS') linkedStart[v] = Math.max(linkedStart[v]!, required(k));
      else linkedFinish[v] = Math.max(linkedFinish[v] ?? -Infinity, required(k) + d);
    }
    let start: number;
    if (manual[v]) {
      start = task.start ? startAt(task.start, milestone[v]!) : projectStart;
    } else {
      const promised = milestone[v] && kind[v] === 'ASAP' && incoming[v]!.length === 0 && deadline[v]! < Infinity;
      const earliest = Math.max(linkedStart[v]!, (linkedFinish[v] ?? -Infinity) - d, promised ? deadline[v]! : -Infinity);
      start = constrainStart(kind[v]!, earliest, constraintStart[v]!, constraintFinish[v]! - d);
    }
    for (const k of incoming[v]!) {
      if (required(k) <= start) continue;
      conflicts[v]!.push(edges[k]!.id);
      if (done[v]) overtaken.add(k);
    }
    if (milestone[v]) {
      // A manual milestone shows its own date, an end of day; without one it sits on the project start.
      atStartOfDay[v] = manual[v]
        ? !task.start
        : start === projectStart || incoming[v]!.some((k) => required(k) === start && fromStartOfDay(k));
    }
    es[v] = start;
    ef[v] = start + d;
  }

  let projectFinish = leaves.length > 0 ? -Infinity : projectStart;
  for (const v of leaves) projectFinish = Math.max(projectFinish, ef[v]!);

  // Backward pass, successors first.
  const ls = new Array<number>(n).fill(projectFinish);
  const lf = new Array<number>(n).fill(projectFinish);
  for (let o = leaves.length - 1; o >= 0; o--) {
    const v = leaves[o]!;
    const d = duration[v]!;
    // Nothing may finish after the project, even a task whose successors are only start-linked.
    let late = projectFinish;
    for (const k of outgoing[v]!) {
      if (overtaken.has(k)) continue;
      const edge = edges[k]!;
      const w = edge.to;
      switch (edge.type) {
        case 'FS':
          late = Math.min(late, ls[w]! - edge.lag);
          break;
        case 'SS':
          late = Math.min(late, ls[w]! - edge.lag + d);
          break;
        case 'FF':
          late = Math.min(late, lf[w]! - edge.lag);
          break;
        case 'SF':
          late = Math.min(late, lf[w]! - edge.lag + d);
          break;
      }
    }
    if (!manual[v] && !done[v]) {
      const type = kind[v];
      if (type === 'SNLT' || type === 'MSO') late = Math.min(late, constraintStart[v]! + d);
      if (type === 'FNLT' || type === 'MFO') late = Math.min(late, constraintFinish[v]!);
    }
    late = Math.min(late, deadline[v]!);
    lf[v] = late;
    ls[v] = late - d;
  }

  // Scheduled positions start at the early dates; only ALAP tasks move off them.
  const start = es.slice();
  const end = ef.slice();
  const placedAtStartOfDay = atStartOfDay.slice();
  // Room to slip before a successor or the project finish moves; never below zero.
  const freeSlack = (v: number) => {
    let free = projectFinish - end[v]!;
    for (const k of outgoing[v]!) {
      if (overtaken.has(k)) continue;
      const edge = edges[k]!;
      const w = edge.to;
      const room =
        edge.type === 'FS'
          ? start[w]! - end[v]!
          : edge.type === 'SS'
            ? start[w]! - start[v]!
            : edge.type === 'FF'
              ? end[w]! - end[v]!
              : end[w]! - start[v]!;
      free = Math.min(free, room - edge.lag);
    }
    return Math.max(0, free);
  };
  for (let o = leaves.length - 1; o >= 0; o--) {
    const v = leaves[o]!;
    if (manual[v] || kind[v] !== 'ALAP') continue;
    // Successors have already settled, so this slide never pushes anything else.
    const shift = Math.min(freeSlack(v), ls[v]! - es[v]!);
    if (shift > 0) {
      start[v] = start[v]! + shift;
      end[v] = end[v]! + shift;
      // Pushed up against a successor or the project finish, as late in its day as it can be.
      placedAtStartOfDay[v] = false;
    }
  }

  // What each task shows, leaves first, then summaries from the bottom up.
  const point = (p: number, startOfDay: boolean) => cal.dateAt(startOfDay ? p : p - 1);

  const shown = {
    start: new Array<string>(n).fill(''),
    finish: new Array<string>(n).fill(''),
    earlyStart: new Array<string>(n).fill(''),
    earlyFinish: new Array<string>(n).fill(''),
    lateStart: new Array<string>(n).fill(''),
    lateFinish: new Array<string>(n).fill(''),
  };
  const totalSlack = new Array<number>(n).fill(0);
  const free = new Array<number>(n).fill(0);
  const critical = new Array<boolean>(n).fill(false);
  // Roll-up sums for percent complete: duration-weighted, with a plain average as fallback.
  const weight = new Array<number>(n).fill(0);
  const weighted = new Array<number>(n).fill(0);
  const count = new Array<number>(n).fill(0);
  const plainSum = new Array<number>(n).fill(0);

  for (const v of leaves) {
    if (milestone[v]) {
      shown.start[v] = shown.finish[v] = point(start[v]!, placedAtStartOfDay[v]!);
      shown.earlyStart[v] = shown.earlyFinish[v] = point(es[v]!, atStartOfDay[v]!);
      shown.lateStart[v] = shown.lateFinish[v] = point(ls[v]!, placedAtStartOfDay[v]!);
    } else {
      shown.start[v] = cal.dateAt(start[v]!);
      shown.finish[v] = cal.dateAt(end[v]! - 1);
      shown.earlyStart[v] = cal.dateAt(es[v]!);
      shown.earlyFinish[v] = cal.dateAt(ef[v]! - 1);
      shown.lateStart[v] = cal.dateAt(ls[v]!);
      shown.lateFinish[v] = cal.dateAt(lf[v]! - 1);
    }
    // From where the task sits, so an ALAP task that slid does not claim slack it has used up.
    totalSlack[v] = ls[v]! - start[v]!;
    free[v] = freeSlack(v);
    critical[v] = totalSlack[v]! <= 0;
    const pc = tasks[v]!.percentComplete;
    weight[v] = duration[v]!;
    weighted[v] = duration[v]! * pc;
    count[v] = 1;
    plainSum[v] = pc;
  }
  // Children come after their parent in WBS order, so walking backwards settles them first.
  for (let i = n - 1; i >= 0; i--) {
    if (!summary[i]) continue;
    const kids = entries[i]!.childIds.map((id) => position.get(id)!);
    const text = (values: readonly string[]) => kids.map((c) => values[c]!);
    shown.start[i] = minOf(text(shown.start));
    shown.finish[i] = maxOf(text(shown.finish));
    shown.earlyStart[i] = minOf(text(shown.earlyStart));
    shown.earlyFinish[i] = maxOf(text(shown.earlyFinish));
    shown.lateStart[i] = minOf(text(shown.lateStart));
    shown.lateFinish[i] = maxOf(text(shown.lateFinish));
    start[i] = Infinity;
    end[i] = -Infinity;
    totalSlack[i] = Infinity;
    free[i] = Infinity;
    for (const c of kids) {
      start[i] = Math.min(start[i]!, start[c]!);
      end[i] = Math.max(end[i]!, end[c]!);
      totalSlack[i] = Math.min(totalSlack[i]!, totalSlack[c]!);
      free[i] = Math.min(free[i]!, free[c]!);
      critical[i] = critical[i]! || critical[c]!;
      weight[i] = weight[i]! + weight[c]!;
      weighted[i] = weighted[i]! + weighted[c]!;
      count[i] = count[i]! + count[c]!;
      plainSum[i] = plainSum[i]! + plainSum[c]!;
    }
  }

  const scheduled: ScheduledTask[] = entries.map((entry, i) => {
    const task = tasks[i]!;
    const percentComplete = summary[i] ? (weight[i]! > 0 ? weighted[i]! / weight[i]! : plainSum[i]! / count[i]!) : task.percentComplete;
    const span = {
      start: shown.start[i]!,
      finish: shown.finish[i]!,
      duration: summary[i] ? end[i]! - start[i]! : duration[i]!,
    };
    return {
      id: entry.id,
      summary: summary[i]!,
      milestone: milestone[i]!,
      wbs: entry.wbs,
      level: entry.level,
      ...span,
      earlyStart: shown.earlyStart[i]!,
      earlyFinish: shown.earlyFinish[i]!,
      lateStart: shown.lateStart[i]!,
      lateFinish: shown.lateFinish[i]!,
      totalSlack: totalSlack[i]!,
      freeSlack: free[i]!,
      critical: critical[i]!,
      percentComplete,
      // A deadline is missed when the plan finishes after it, and also once the day has passed with
      // the work unfinished: a late task keeps its old dates until someone moves it.
      deadlineMissed: task.deadline ? span.finish > task.deadline || (statusDate > task.deadline && percentComplete < 100) : false,
      progress: progressState({ ...span, percentComplete }, statusDate, cal),
    };
  });

  const criticalPath = leaves
    .filter((v) => critical[v])
    .sort((a, b) => start[a]! - start[b]! || a - b)
    .map((v) => entries[v]!.id);

  // A phase has the dates of its tasks, so a rule of its own counts no more. That is said of every rule but the day it starts no
  // earlier than, which a task has from where it was put: of that one only while the day is still ahead and its tasks start before it.
  const summaryIssues = tasks.flatMap(({ id, constraint: { type, date } }, i): Issue[] => {
    const counts = type === 'SNET' ? date !== null && date > statusDate && shown.start[i]! < date : type !== 'ASAP';
    return summary[i] && counts ? [{ code: 'summary_constraint', taskId: id }] : [];
  });

  const conflictIssues: Issue[] = [];
  conflicts.forEach((linkIds, i) => {
    for (const linkId of linkIds) conflictIssues.push({ code: 'link_conflict', taskId: entries[i]!.id, linkId });
  });

  // The project finishes at the start of day F when a start-of-day milestone sits there (the
  // later instant), otherwise at the end of the last task's day. An empty plan ends where it starts.
  const finishesAtStartOfDay =
    leaves.length === 0 || leaves.some((v) => milestone[v] && placedAtStartOfDay[v] && end[v] === projectFinish);

  const boundaries = new Map<string, Boundaries>();
  for (const v of leaves) {
    boundaries.set(entries[v]!.id, {
      start: start[v]!,
      finish: end[v]!,
      earlyStart: es[v]!,
      earlyFinish: ef[v]!,
      lateStart: ls[v]!,
      lateFinish: lf[v]!,
      linkedStart: linkedStart[v]!,
      linkedFinish: linkedFinish[v]!,
    });
  }

  return {
    result: {
      projectStart: cal.dateAt(projectStart),
      projectFinish: point(projectFinish, finishesAtStartOfDay),
      tasks: scheduled,
      criticalPath,
      issues: [...linkIssues, ...cycleIssues, ...summaryIssues, ...conflictIssues],
    },
    boundaries,
  };
}

/**
 * The constraint MS Project sets when the person drags an auto-scheduled bar to a new start:
 * Start No Earlier Than the new date. Given the calendar, a non-working date becomes the date the
 * bar will actually show: the next working day for a task, the previous one for a milestone
 * (which sits at the end of its day).
 */
export function constraintForMove(
  milestone: boolean,
  newStart: string,
  calendar?: Calendar,
): { type: 'SNET'; date: string } {
  assertDate(newStart);
  if (!calendar || calendar.isWorkday(newStart)) return { type: 'SNET', date: newStart };
  return { type: 'SNET', date: milestone ? calendar.previousWorkday(newStart) : calendar.nextWorkday(newStart) };
}
