/**
 * The finish forecast (docs/reports-and-sponsor.md section 6): when the project will finish, as a
 * range against the contract date, worked out by code from the Schedule, its baseline and the
 * progress recorded on each task. Nothing here names a person.
 *
 * 1. If the rest goes to plan: the Schedule as "Move unfinished work to after today" would set it
 *    (UX-40, `moveUnfinishedWork`), in memory. The key date's finish there is the earliest date.
 * 2. The pace so far: of the work free to go ahead (done, under way, or waiting for nothing
 *    unfinished), the days of work done against the days of work the baseline planned by today,
 *    counting none from before the task was free: the first step counts that delay (E180).
 * 3. At the pace so far: the working days left to the earliest date, divided by the pace and rounded
 *    up, counted from the working day after today, give the likely date.
 * 4. The latest date is the likely date in this first version: nothing yet measures how much the
 *    pace varies.
 *
 * With too little data the forecast says why and gives the earliest date alone (section 6.3). While no
 * work leads to the key date's milestone it gives no date at all (`unlinked`, section 6.3).
 */
import {
  createCalendar,
  moveUnfinishedWork,
  plannedPercentAt,
  rowsLeftOut,
  waitingOn,
  type Calendar,
  type ConstraintType,
  type LinkType,
  type MoveInput,
  type MoveResult,
  type ScheduleResult,
  type TaskStatus,
} from '@almodeer/schedule';
import { fromOwnDay, type DayOff } from './dayOff';
import { countedDeadline, deadlinesOf } from './deadlines';
import { deliveredOf, isDelivered, type Delivered, type DeliveredTo } from './trouble';
import { calendarDaysBetween } from './workCalendar';

/** The thresholds of the forecast, rule version 1 (decision E25). */
export const FORECAST_THRESHOLDS = {
  /** No pace is measured before this many working days since the baseline's first task started. */
  minWorkingDays: 20,
  /** Nor before the baseline has planned this share of its work by today, as a whole percent. */
  minPlannedPercent: 5,
  /** Below this pace no likely date is given, as a fraction: a pace below 1 in 5. */
  minPace: { done: 1, planned: 5 },
} as const;

/** A task of the Schedule as the forecast and the status rule read it: no people, no notes. */
export interface ScheduleTaskEvidence {
  id: string;
  parentId: string | null;
  position: number;
  name: string;
  /** Working days; 0 makes a milestone. */
  duration: number;
  mode: 'auto' | 'manual';
  manualStart: string | null;
  constraintType: ConstraintType;
  constraintDate: string | null;
  deadline: string | null;
  /** Where the contract sets the deadline, such as "Clause 4.4". A deadline with a source is a date the contract sets. */
  deadlineSource: string | null;
  /** A second date the contract gives for the same deadline, open with the client until settled. */
  altDeadline: string | null;
  altDeadlineSource: string | null;
  percentComplete: number;
  status: TaskStatus;
  /** Owed to a party outside the team, such as the client, to whom the contract's milestones are owed. */
  owedToParty: boolean;
  /**
   * The day it was done, once it is done, as the database's `app.milestone_done_day` gives it: the day it was
   * delivered, where a delivery is recorded and stands (E164), else its actual finish. Null while it is not done
   * or no day is recorded; never a planned date. It moves no reason: once the key date's milestone is done, the
   * forecast reads it in place of a forecast (case `finished`).
   */
  finishedOn?: string | null;
  /** The day work on it began: its progress first rose from nothing. Null or absent while it hasn't, or where no day is recorded. */
  startedOn?: string | null;
  /**
   * The day it came to count as done, there only where that isn't `finishedOn`: a milestone delivered on one day counts once its
   * party accepted it or a manager marked it (E164), and what waits for it is free to go ahead from then. Null where none is recorded.
   */
  countedDoneOn?: string | null;
  /** The day its party accepted it, or it counted as accepted: a later day of its own, said beside the day it was done and never counted as our lateness. */
  acceptedOn?: string | null;
  /** The day it was delivered, while it waits for its party (`isDelivered` in trouble.ts): it is not done, and no reason counts its date as missed. */
  deliveredOn?: string | null;
  /** Whom that delivery waits for. */
  deliveredTo?: DeliveredTo;
}

export interface ScheduleLinkEvidence {
  id: string;
  predecessorId: string;
  successorId: string;
  type: LinkType;
  lag: number;
  lagUnit: 'd' | '%';
}

/** The saved baseline: when, and each task's dates and duration then. */
export interface BaselineEvidence {
  savedOn: string;
  tasks: Readonly<Record<string, { start: string; finish: string; duration: number }>>;
}

/** The Schedule and its baseline, as the project's records hold them. */
export interface ScheduleEvidence {
  startsOn: string | null;
  /** The project's finish date: the contract's, which the key date carries. */
  finishesOn: string | null;
  /** The milestone that is go-live, as the project says it. Left out where there is no project to say it. */
  goLiveId?: string | null;
  calendar: { workingWeekdays: readonly number[]; holidays: readonly string[] };
  tasks: readonly ScheduleTaskEvidence[];
  links: readonly ScheduleLinkEvidence[];
  baseline: BaselineEvidence | null;
}

/**
 * - range: the earliest and likely dates;
 * - no_baseline: no baseline is saved, so the pace cannot be measured;
 * - too_early: fewer than 20 working days since the baseline's first task started, or the baseline
 *   planned less than 5% of its work by today;
 * - too_slow: a pace below 0.2, so no likely date is given;
 * - no_schedule: the Schedule has no task;
 * - unlinked: no work leads to the key date's milestone (`isUnlinked`). The plan then puts the milestone on
 *   the date it was given, whatever happens to the rest, so that date is no forecast: no date is given for it,
 *   and `unlinked` says when the open work ends;
 * - finished: the key date's milestone is done, so nothing is forecast: the day it was done stands against
 *   the contract date (E144 and E164, docs/prd.md section 2.2).
 */
export type ForecastCase = 'range' | 'no_baseline' | 'too_early' | 'too_slow' | 'no_schedule' | 'unlinked' | 'finished';

export interface FinishForecast {
  case: ForecastCase;
  today: string;
  /** The key date it measures: the milestone due on the project's finish date. Null: it measures the Schedule's finish. */
  key: { taskId: string; name: string } | null;
  /** The contract date it is measured against, and where the contract sets it; null with no key date and no finish date. `off`: the contract's own day, where that is a day off and `date` the working day before it. There only for whoever may read the clause. */
  contract: { date: string; source: string | null; off?: DayOff } | null;
  /** If the rest goes to plan; null with no Schedule, and while no work leads to the key date's milestone. */
  earliest: string | null;
  /** At the pace so far; null unless the case is a range. */
  likely: string | null;
  /** The latest date of the range: the likely date in this first version. */
  latest: string | null;
  /** The pace so far, when it was measured: days of work done and planned by today, and their ratio, at most 1. */
  pace: { doneDays: number; plannedDays: number; value: number } | null;
  /** Working days left from today to the earliest date. */
  remaining: number | null;
  /** Working days the remaining work takes at the pace so far. */
  needed: number | null;
  baselineSavedOn: string | null;
  /**
   * The finish the status rule reads: the likely date, or the earliest when the forecast has too
   * little data. Null with no Schedule, and with a pace below 0.2, which counts as after the contract date.
   */
  finish: string | null;
  /**
   * Where the finish falls against the contract date (its own day, once `off` is told): how far it is in calendar days (`days`), and the working
   * days between the two, which are an amount of work and never said as how late it is. `after` with neither
   * when the pace is below 0.2.
   */
  against: { side: 'before' | 'on' | 'after'; days: number | null; workingDays: number | null } | null;
  /** The two dates are one: the pace is 1, or nothing is left to do. */
  oneDate: boolean;
  /**
   * Once the key date's milestone is done (case `finished`): the day it was done, and the calendar days from
   * the contract date to it, negative before it. The day is null when none is recorded, and the days null
   * with no day or no contract date. `accepted` is the later day the client accepted it, there only when it is
   * another day. Null in every other case.
   */
  done: { on: string | null; days: number | null; accepted?: string } | null;
  /**
   * There only when the key date's milestone is delivered and waits for its party (E168): the day, and how many
   * calendar days after the contract date. The dates above stay the forecast they were, of when the milestone
   * is done; no page says them as when it will land, and no reason counts them.
   */
  delivered?: Delivered;
  /**
   * There only in the case `unlinked`. `workEnds`: the day the open work ends if the rest goes to plan, which is said
   * beside the contract date and never as the key date's own; null where nothing dates that work, or there is none.
   * `work`: whether the plan holds any, so whether there is something to put before the milestone.
   */
  unlinked?: { workEnds: string | null; work: boolean };
}

/** The engine's calendar for the project's working week and holidays. */
export function calendarFor(evidence: Pick<ScheduleEvidence, 'calendar'>): Calendar {
  return createCalendar({ workingWeekdays: evidence.calendar.workingWeekdays, holidays: evidence.calendar.holidays });
}

/** The Schedule in the engine's terms, as the server's plan schedules it: a project with no start starts today. */
export function moveInputOf(evidence: ScheduleEvidence, today: string, calendar: Calendar = calendarFor(evidence)): MoveInput {
  return {
    projectStart: evidence.startsOn ?? today,
    calendar,
    today,
    tasks: evidence.tasks.map((t) => ({
      id: t.id,
      parentId: t.parentId,
      order: t.position,
      duration: t.duration,
      mode: t.mode,
      start: t.manualStart,
      constraint: { type: t.constraintType, date: t.constraintDate },
      deadline: countedDeadline(t),
      percentComplete: t.percentComplete,
      status: t.status,
      doneOn: t.status === 'done' ? (t.finishedOn ?? null) : null,
    })),
    links: evidence.links.map((l) => ({ id: l.id, predecessorId: l.predecessorId, successorId: l.successorId, type: l.type, lag: { value: l.lag, unit: l.lagUnit } })),
  };
}

/** The key date: the milestone that the project says is go-live; without it, the last-planned of those due on the project's finish date (UX-01). */
export function keyTaskOf(evidence: Pick<ScheduleEvidence, 'tasks' | 'finishesOn' | 'goLiveId'>, moved: Pick<MoveResult, 'after'>): (ScheduleTaskEvidence & { deadline: string }) | null {
  if (!evidence.finishesOn) return null;
  const byId = new Map(evidence.tasks.map((t) => [t.id, t]));
  const milestones = moved.after.tasks.filter((t) => !t.summary && t.milestone);
  const key =
    milestones.find((t) => t.id === evidence.goLiveId) ?? milestones.filter((t) => byId.get(t.id)?.deadline === evidence.finishesOn).sort((a, b) => b.finish.localeCompare(a.finish))[0];
  if (!key) return null;
  const task = byId.get(key.id)!;
  return { ...task, deadline: task.deadline ?? evidence.finishesOn };
}

/** The parts of a plan that say what leads to a milestone. */
export interface LeadingPlan {
  /** The rows the engine schedules, and the links it follows: it ignores one to or from a phase, so nothing is led by it. */
  tasks: readonly Pick<ScheduleTaskEvidence, 'id' | 'parentId' | 'duration'>[];
  links: readonly Pick<ScheduleLinkEvidence, 'predecessorId' | 'successorId'>[];
  /** The rows whose work is done in sprints or in a flow, which no link or length tells of: a phase that runs in them, the backlog, and a milestone that a release delivers. */
  inSprints?: ReadonlySet<string>;
}

/** A project's own plan read that way: with work in sprints, what the engine schedules of it (`rowsLeftOut`). */
export function leadingPlanOf({ tasks, links }: Pick<ScheduleEvidence, 'tasks'> & Pick<LeadingPlan, 'links'>, agile?: { phases: readonly { id: string }[]; items: readonly { id: string }[]; releases: readonly { milestoneId: string | null }[] }): LeadingPlan {
  if (!agile) return { tasks, links };
  const out = rowsLeftOut(tasks, agile);
  return { tasks: tasks.filter((t) => !out.has(t.id)), links, inSprints: new Set([...agile.phases, ...agile.items].map((t) => t.id).concat(agile.releases.flatMap((r) => r.milestoneId ?? []))) };
}

/** A row of a plan as the fact below reads it. */
export type PlannedWork = Pick<ScheduleTaskEvidence, 'id' | 'parentId' | 'duration' | 'status' | 'percentComplete' | 'deliveredOn'>;

/**
 * Tells of a plan's milestones whether any work leads to them, straight to it or through other milestones: a milestone is no work
 * of its own, so a chain of them alone leads nowhere.
 */
function workLeadsTo({ tasks, links, inSprints }: LeadingPlan): (milestone: string) => boolean {
  const phases = new Set(tasks.map((t) => t.parentId));
  const rows = new Map(tasks.filter((t) => !phases.has(t.id)).map((t) => [t.id, t]));
  const before = new Map<string, string[]>();
  for (const { predecessorId, successorId } of links) if (rows.has(predecessorId) && rows.has(successorId)) before.set(successorId, [...(before.get(successorId) ?? []), predecessorId]);
  return (milestone) => {
    const seen = new Set<string>();
    const reach = [milestone];
    while (reach.length > 0) {
      const id = reach.pop()!;
      if (seen.has(id)) continue;
      seen.add(id);
      if (inSprints?.has(id) || (rows.get(id)?.duration ?? 0) > 0) return true;
      reach.push(...(before.get(id) ?? []));
    }
    return false;
  };
}

const isDone = (t: Pick<ScheduleTaskEvidence, 'status' | 'percentComplete'>) => t.status === 'done' || t.percentComplete >= 100;

/**
 * Which of a plan's milestones stand where no work leads to them: whatever the rest of the plan does, such a one stays on
 * the date it was given, so its place in the plan says nothing of when it will be done. A plan that holds milestones
 * alone, as one does before its work is planned, is the same. Not so once it is done or delivered, or once all the
 * work there was is done. Work that ends after it although some work does lead to it, as a warranty does, is another matter.
 *
 * It is asked of the milestones the contract dates: go-live's own is the finish forecast's case `unlinked`, and the others are
 * expected on no day while it holds (`contractDates` in status.ts; decisions E181 and E185).
 */
export function unlinkedAmong(milestones: readonly string[], evidence: { tasks: readonly PlannedWork[] }, plan: LeadingPlan): ReadonlySet<string> {
  const work = workOf(evidence, plan.inSprints);
  if (milestones.length === 0 || (work.length > 0 && work.every(isDone))) return new Set();
  const rows = new Map(evidence.tasks.map((t) => [t.id, t]));
  const led = workLeadsTo(plan);
  return new Set(milestones.filter((id) => rows.has(id) && !isDone(rows.get(id)!) && !isDelivered(rows.get(id)!) && !led(id)));
}

/** The same of one milestone. */
export const isUnlinked = (milestone: string, evidence: { tasks: readonly PlannedWork[] }, plan: LeadingPlan): boolean => unlinkedAmong([milestone], evidence, plan).has(milestone);

/** The work of a plan: its rows that are neither phases nor milestones, and those of a backlog, which has no length of its own. */
const workOf = (evidence: { tasks: readonly PlannedWork[] }, inSprints?: ReadonlySet<string>) => {
  const phases = new Set(evidence.tasks.map((t) => t.parentId));
  return evidence.tasks.filter((t) => (t.duration > 0 || inSprints?.has(t.id)) && !phases.has(t.id));
};

/** What stands in the place of a forecast while no work leads to go-live (case `unlinked`). */
export function unlinkedOf(evidence: { tasks: readonly PlannedWork[] }, workEnds: string | null, inSprints?: ReadonlySet<string>): NonNullable<FinishForecast['unlinked']> {
  return { workEnds, work: workOf(evidence, inSprints).length > 0 };
}

/** The last day of the open work on a Schedule, its milestones apart; null with none. */
export const openWorkEnds = (scheduled: Pick<ScheduleResult, 'tasks'>): string | null =>
  scheduled.tasks.reduce<string | null>((last, t) => (!t.summary && !t.milestone && t.percentComplete < 100 && (last === null || t.finish > last) ? t.finish : last), null);

/**
 * The working days a task has been free to go ahead by the start of today (E180, docs/reports-and-sponsor.md section 6.1): those since
 * the last thing it waited for was done, or since it was begun where that came first. A task that waits for nothing always was. The
 * links are those of `waitingOn`: a finish-to-start one waits for the work before to be done, a start-to-start one for it to begin.
 *
 * Where no day is recorded for what it waited for, work not begun counts no day: nothing says how long it has been free, and it is
 * never blamed for that. Work that was under way when its record began (an import, a conversion) counts as it was planned.
 */
function freeDaysOf(evidence: ScheduleEvidence, today: string, calendar: Calendar): (task: ScheduleTaskEvidence) => number {
  const byId = new Map(evidence.tasks.map((t) => [t.id, t]));
  const parents = new Set(evidence.tasks.map((t) => t.parentId));
  // The day itself is not one of them: the plan starts work on the working day after what it waits for, too.
  const since = (day: string) => Math.max(0, calendar.workdaysBetween(calendar.nextWorkday(day), today));
  const letGo = new Map<string, (string | null)[]>();
  for (const l of evidence.links) {
    const before = byId.get(l.predecessorId);
    if (!before || parents.has(before.id) || (l.type !== 'FS' && l.type !== 'SS')) continue;
    const doneOn = before.status !== 'done' ? null : before.countedDoneOn !== undefined ? before.countedDoneOn : (before.finishedOn ?? null);
    letGo.set(l.successorId, [...(letGo.get(l.successorId) ?? []), l.type === 'SS' ? (before.startedOn ?? doneOn) : doneOn]);
  }
  return (task) => {
    const begun = task.startedOn ? since(task.startedOn) : null;
    const underWayBefore = begun === null && task.percentComplete > 0;
    const freed = (letGo.get(task.id) ?? []).map((day) => (day ? since(day) : underWayBefore ? Infinity : 0));
    return Math.max(begun ?? 0, Math.min(Infinity, ...freed));
  };
}

/**
 * The pace so far over the work free to go ahead, in hundredths of a day of work done and whole days
 * of work planned (each task's percent complete times its duration, against the baseline's plan at
 * the start of today, or the days it has been free to go ahead when those are fewer). The limit holds
 * for work under way and done too, or starting or finishing what was just freed would lower the pace.
 * Tasks added after the baseline have no planned work and are left out. `counts`,
 * when given, keeps the tasks the pace is measured over: on a Mixed project, the step-by-step tasks
 * only (docs/delivery-and-agile.md section 17.3).
 */
export function paceSoFar(evidence: ScheduleEvidence, moved: MoveResult, today: string, calendar: Calendar, counts: (taskId: string) => boolean = () => true): { doneHundredths: number; plannedDays: number } {
  const baseline = evidence.baseline;
  if (!baseline) return { doneHundredths: 0, plannedDays: 0 };
  const order = new Map(moved.before.tasks.map((t, i) => [t.id, i]));
  const waits = waitingOn(moved.tasks, moveInputOf(evidence, today, calendar).links, order);
  const leaves = moved.before.tasks.filter((t) => !t.summary && counts(t.id));
  const byId = new Map(evidence.tasks.map((t) => [t.id, t]));
  const freeDays = freeDaysOf(evidence, today, calendar);
  let doneHundredths = 0;
  let plannedDays = 0;
  for (const leaf of leaves) {
    const task = byId.get(leaf.id)!;
    const span = baseline.tasks[leaf.id];
    const free = task.status !== 'not_started' || (waits.get(leaf.id) ?? []).length === 0;
    if (!span || !free) continue;
    doneHundredths += Math.round(task.percentComplete) * task.duration;
    // plannedPercentAt gives whole working days of the baseline's span as a percent; back to days, exactly.
    plannedDays += Math.min(Math.round((plannedPercentAt(span, today, calendar) * span.duration) / 100), freeDays(task));
  }
  return { doneHundredths, plannedDays };
}

/** Whether a pace can be measured yet: 20 working days since the baseline's first task started, and 5% of its work planned by today. `counts` as for paceSoFar. */
export function paceMeasurable(evidence: ScheduleEvidence, moved: MoveResult, today: string, calendar: Calendar, counts: (taskId: string) => boolean = () => true): boolean {
  const baseline = evidence.baseline;
  if (!baseline) return false;
  const leaves = moved.before.tasks.filter((t) => !t.summary && baseline.tasks[t.id] && counts(t.id));
  if (leaves.length === 0) return false;
  const spans = leaves.map((t) => baseline.tasks[t.id]!);
  const firstStart = spans.map((s) => s.start).sort()[0]!;
  if (calendar.workdaysBetween(firstStart, today) < FORECAST_THRESHOLDS.minWorkingDays) return false;
  const total = spans.reduce((a, s) => a + s.duration, 0);
  const planned = spans.reduce((a, s) => a + Math.round((plannedPercentAt(s, today, calendar) * s.duration) / 100), 0);
  return total > 0 && planned * 100 >= total * FORECAST_THRESHOLDS.minPlannedPercent;
}

/** The working days needed for the remaining work at the pace so far, rounded up, worked in whole numbers. */
function neededAt(remaining: number, doneHundredths: number, plannedDays: number): number {
  if (doneHundredths >= plannedDays * 100) return remaining;
  const numerator = remaining * plannedDays * 100;
  return Math.floor(numerator / doneHundredths) + (numerator % doneHundredths === 0 ? 0 : 1);
}

/** Where a date falls against the contract date, in calendar days and in working days. */
export function againstContract(date: string, contract: string, calendar: Calendar): NonNullable<FinishForecast['against']> {
  if (date === contract) return { side: 'on', days: 0, workingDays: 0 };
  const days = Math.abs(calendarDaysBetween(contract, date));
  return date < contract ? { side: 'before', days, workingDays: calendar.workdaysBetween(date, contract) } : { side: 'after', days, workingDays: calendar.workdaysBetween(contract, date) };
}

/**
 * The finish forecast on a day. `moved` may be given when the caller has already moved the
 * Schedule for the same day; otherwise it is worked out here.
 */
export function finishForecast(evidence: ScheduleEvidence, today: string, given?: { moved: MoveResult; calendar: Calendar }): FinishForecast {
  const calendar = given?.calendar ?? calendarFor(evidence);
  return finishedOf(evidence, forecastOn(evidence, today, calendar, given?.moved), calendar);
}

/**
 * Once the key date's milestone is done, nothing is forecast: the day it was done (`finishedOn`) stands in
 * every date of the forecast, against the contract date, and never the date the Schedule planned for it.
 * Every reader of the forecast, the status rule's reasons, snapshot and words, reads the same. While it is
 * delivered and waits, the forecast keeps its dates and says the day beside them. Any other forecast is
 * returned as it is.
 */
export function finishedOf<F extends FinishForecast>(evidence: Pick<ScheduleEvidence, 'tasks'>, forecast: F, calendar: Calendar): F {
  if (!forecast.key) return forecast;
  const task = evidence.tasks.find((t) => t.id === forecast.key!.taskId);
  if (!task) return forecast;
  if (task.status !== 'done' && task.percentComplete < 100) {
    const dates = deadlinesOf({ ...task, altDeadline: task.altDeadline ? { date: task.altDeadline, source: task.altDeadlineSource } : null });
    const delivered = deliveredOf({ ...task, dates: dates.map((d) => d.date) });
    return delivered ? { ...forecast, delivered } : forecast;
  }
  const on = task.finishedOn ?? null;
  const accepted = task.acceptedOn && task.acceptedOn !== on ? { accepted: task.acceptedOn } : {};
  const contract = forecast.contract;
  return {
    ...forecast,
    case: 'finished',
    earliest: on,
    likely: on,
    latest: on,
    finish: on,
    pace: null,
    remaining: 0,
    needed: null,
    against: on && contract ? againstContract(on, contract.date, calendar) : null,
    oneDate: true,
    done: { on, days: on && contract ? calendarDaysBetween(contract.date, on) : null, ...accepted },
  };
}

/**
 * The forecast for whoever may read the clause of its contract date, where that date is a day off: the contract's own day goes with
 * it, and what names the contract's date is counted from that day. The status rule reads the forecast before this, from the working
 * day the work is due by.
 */
export function withOwnDay<F extends Pick<FinishForecast, 'contract' | 'against' | 'done'>>(forecast: F, off?: DayOff): F {
  const { contract, against, done } = forecast;
  if (!contract || !off) return forecast;
  const count = (days: number) => fromOwnDay(days, contract.date, off);
  const days = against?.days == null ? null : count(against.side === 'before' ? -against.days : against.days);
  return {
    ...forecast,
    contract: { ...contract, off },
    against: against && days !== null ? { ...against, side: days > 0 ? 'after' : days < 0 ? 'before' : 'on', days: Math.abs(days) } : against,
    done: done && done.days !== null ? { ...done, days: count(done.days) } : done,
  };
}

function forecastOn(evidence: ScheduleEvidence, today: string, calendar: Calendar, given?: MoveResult): FinishForecast {
  const moved = given ?? moveUnfinishedWork(moveInputOf(evidence, today, calendar));
  const baselineSavedOn = evidence.baseline?.savedOn ?? null;
  const empty: FinishForecast = {
    case: 'no_schedule',
    today,
    key: null,
    contract: null,
    earliest: null,
    likely: null,
    latest: null,
    pace: null,
    remaining: null,
    needed: null,
    baselineSavedOn,
    finish: null,
    against: null,
    oneDate: false,
    done: null,
  };
  if (!moved.after.tasks.some((t) => !t.summary)) return empty;

  const key = keyTaskOf(evidence, moved);
  const earliest = key ? moved.after.tasks.find((t) => t.id === key.id)!.finish : moved.after.projectFinish;
  const contract = key ? { date: key.deadline, source: key.deadlineSource } : evidence.finishesOn ? { date: evidence.finishesOn, source: null } : null;
  if (key && isUnlinked(key.id, evidence, evidence)) return { ...empty, case: 'unlinked', key: { taskId: key.id, name: key.name }, contract, unlinked: unlinkedOf(evidence, openWorkEnds(moved.after)) };
  const base = { ...empty, key: key ? { taskId: key.id, name: key.name } : null, contract, earliest };
  const remaining = Math.max(0, calendar.workdaysBetween(today, earliest));
  const standIn = (c: 'no_baseline' | 'too_early'): FinishForecast => ({
    ...base,
    case: c,
    remaining,
    finish: earliest,
    against: contract ? againstContract(earliest, contract.date, calendar) : null,
  });

  if (!evidence.baseline) return standIn('no_baseline');
  if (!paceMeasurable(evidence, moved, today, calendar)) return standIn('too_early');
  const { doneHundredths, plannedDays } = paceSoFar(evidence, moved, today, calendar);
  if (plannedDays === 0) return standIn('too_early');
  const pace = { doneDays: doneHundredths / 100, plannedDays, value: Math.min(1, doneHundredths / (plannedDays * 100)) };
  const { done, planned } = FORECAST_THRESHOLDS.minPace;
  if (doneHundredths * planned < plannedDays * 100 * done) {
    return { ...base, case: 'too_slow', pace, remaining, finish: null, against: contract ? { side: 'after', days: null, workingDays: null } : null };
  }
  const needed = remaining === 0 ? 0 : neededAt(remaining, doneHundredths, plannedDays);
  const likely = remaining === 0 ? earliest : calendar.addWorkdays(today, needed);
  return {
    ...base,
    case: 'range',
    likely,
    latest: likely,
    pace,
    remaining,
    needed,
    finish: likely,
    against: contract ? againstContract(likely, contract.date, calendar) : null,
    oneDate: likely === earliest,
  };
}
