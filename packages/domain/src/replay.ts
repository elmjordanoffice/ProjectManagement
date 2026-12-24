/**
 * The finish forecast's chances (docs/foresight.md section 5; decisions E88, E89, E90, E91 and E93):
 * how sure the project's own record lets us be about the finish, by replaying the rest of the work at
 * the pace of each stretch of the project's past. One engine, used by the server's status pipeline and
 * by the app, so the two can never disagree.
 *
 * 1. Stretches. A four-week stretch is 20 working days on the project calendar ending on the last
 *    working day of a week. One ends every week, from the first week in which 20 working days have
 *    passed since the baseline's first task started, and only over days the progress history covers.
 * 2. Each stretch's pace, as step 3c's pace over the stretch only: the work done in it by the tasks free
 *    to go ahead (each task's percent gained in the stretch, from the progress history, times its
 *    duration), against the work the baseline planned for those tasks in it, at most 1. A stretch in
 *    which the baseline planned fewer than 5 days of work is left out.
 * 3. Each stretch replayed: the Schedule as "Move unfinished work to after today" sets it, with every
 *    unfinished task's remaining working days stretched by one over that pace, rounded up, scheduled
 *    again with every link, constraint and the calendar. The key date's finish there is the stretch's
 *    date. A pace below 0.2 is not replayed: its date is "Beyond" the date five times the plan gives,
 *    and it counts as after the contract date.
 * 4. m of k by the contract date, and the slowest date; from 20 stretches, about p% of them.
 *
 * Owners' check-ins are never read here (E90): only percent complete, from the progress history. Step
 * 3c's likely date and the status rule that reads it are unchanged (E91).
 */
import {
  moveUnfinishedWork,
  schedule,
  type Calendar,
  type MoveInput,
  type MoveResult,
  type MoveTaskInput,
} from '@almodeer/schedule';
import { calendarFor, keyTaskOf, moveInputOf, paceSoFar, type FinishForecast, type ScheduleEvidence } from './forecast';
import { closedSprints, sprintsAhead, type SprintRow } from './agile/sprints';
import { totalsWhole } from './agile/model';
import type { ReleaseForecast } from './agile/releaseForecast';
import { weekStartOnOrBefore } from './agile/flow';

/** The figures section 5 fixes, version 1 (E89). */
export const REPLAY = {
  /** A stretch is this many working days. */
  stretchDays: 20,
  /** Chances need this many stretches. */
  minStretches: 8,
  /** From this many stretches a percentage is added. */
  percentFrom: 20,
  /** A stretch whose baseline planned fewer days of work than this is left out. */
  minPlannedDays: 5,
  /** Below this pace (done in planned), a stretch is "Beyond" and not replayed. */
  minPace: { done: 1, planned: 5 },
  /** Sprints: chances need this many closed sprints… */
  minSprints: 5,
  /** …and replay at most this many, the last ones. */
  maxSprints: 10,
  /** Continuous flow: chances need this many stretches that each hold a finished item. */
  flowStretches: 8,
  /** A flow stretch is this many whole weeks. */
  flowStretchWeeks: 4,
} as const;

/** A change of a task's percent on a day, as the progress history keeps it. */
export interface ProgressEvent {
  taskId: string;
  on: string;
  percent: number;
}

/** The progress history the replay reads: the first day it covers, and its events in order. */
export interface ProgressHistory {
  keptFrom: string;
  /**
   * The history began at the upgrade to Phase 4 (migration 0100), which wrote each task's percent then on
   * its first day: that day's rise is not work done, so no stretch may start on it. A project made since
   * has a whole history from its first day, which a stretch may start on.
   */
  backfilled?: boolean;
  /** In order of day, then of the moment recorded; several on one day read as the last. */
  events: readonly ProgressEvent[];
}

/** Each task's percent at the end of a day: the last change on or before it, else 0 (`app.progress_at`). */
export function progressReader(history: Pick<ProgressHistory, 'events'>): (taskId: string, day: string) => number {
  const byTask = new Map<string, ProgressEvent[]>();
  for (const e of history.events) byTask.set(e.taskId, [...(byTask.get(e.taskId) ?? []), e]);
  return (taskId, day) => {
    const list = byTask.get(taskId);
    if (!list) return 0;
    let found = 0;
    for (const e of list) {
      if (e.on > day) break;
      found = e.percent;
    }
    return found;
  };
}

/** One four-week stretch, as "Show the stretches" lists it. */
export interface Stretch {
  from: string;
  to: string;
  /** Days of work done in the stretch, to two decimals. */
  doneDays: number;
  /** Days of work the baseline planned in it. */
  plannedDays: number;
  /** done ÷ planned, at most 1, to two decimals. */
  pace: number;
  /** The key date's finish at this pace; with `beyond`, the date five times the plan gives. */
  finish: string;
  /** Slower than 0.2: drawn as "Beyond {finish}" and counted after the contract date. */
  beyond: boolean;
  /** Whether it lands on or before the contract date; null with no contract date. */
  byContract: boolean | null;
}

/** "About p% of them", from 20 stretches: rounded to the nearest 5, never below 5 or above 95. */
export interface ChancesPercent {
  value: number;
  bound: 'about' | 'fewer_than' | 'more_than';
}

/**
 * - chances: k stretches, at least eight;
 * - too_early: fewer than eight;
 * - none: step 3c gives no likely date, so no chances line is shown.
 */
export type ChancesCase = 'chances' | 'too_early' | 'none';

export interface FinishChances {
  case: ChancesCase;
  k: number;
  /** How many land on or before the contract date; null with no contract date. */
  m: number | null;
  /** The contract date measured against; null when there is none. */
  contract: string | null;
  earliest: string | null;
  fastest: string | null;
  slowest: string | null;
  slowestBeyond: boolean;
  percent: ChancesPercent | null;
  /** The baseline's first task's start. */
  firstStart: string | null;
  /** The first day the progress history covers, and whether it began after the baseline's first task started. */
  keptFrom: string;
  historyLate: boolean;
  /** Newest first. */
  stretches: Stretch[];
  paces: { lowest: number; highest: number; last: number } | null;
  /** The critical path's own pace since the baseline; null with less than 5 days of planned work among its tasks by today. */
  critical: { doneDays: number; plannedDays: number; value: number } | null;
  /** The pace of all work free to go ahead, step 3c's, for "against {pace}". */
  allPace: number | null;
}

const DAY_MS = 86_400_000;
const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
const twoDecimals = (n: number) => Math.round(n * 100) / 100;

/** The pace a stretch is replayed at: its own, at most 1, or the floor of 0.2 when it is "Beyond". */
export function stretchPace(s: Pick<Stretch, 'doneDays' | 'plannedDays' | 'beyond'>): { doneHundredths: number; plannedDays: number } {
  if (s.beyond) return { doneHundredths: REPLAY.minPace.done * 100, plannedDays: REPLAY.minPace.planned };
  return { doneHundredths: Math.min(Math.round(s.doneDays * 100), s.plannedDays * 100), plannedDays: s.plannedDays };
}

/** m of k by the contract date, the fastest and slowest dates, and from 20 stretches the percentage. */
function chancesOf(stretches: readonly Stretch[], contract: string | null): Pick<FinishChances, 'm' | 'fastest' | 'slowest' | 'slowestBeyond' | 'percent'> {
  const dated = stretches.filter((s) => !s.beyond).map((s) => s.finish).sort();
  const beyond = stretches.find((s) => s.beyond);
  const m = contract === null ? null : stretches.filter((s) => s.byContract).length;
  return {
    m,
    fastest: dated[0] ?? null,
    slowest: beyond ? beyond.finish : dated.at(-1)!,
    slowestBeyond: !!beyond,
    percent: m !== null && stretches.length >= REPLAY.percentFrom ? chancesPercent(m, stretches.length) : null,
  };
}

/**
 * The stretches' windows, oldest first: each ends on the last working day of a week up to today, and
 * begins on or after the day the history begins, or after it when the history began at the upgrade.
 */
export function stretchWindows(firstStart: string, keptFrom: string, today: string, calendar: Calendar, backfilled = false): { from: string; to: string }[] {
  const out: { from: string; to: string }[] = [];
  for (let week = weekStartOnOrBefore(firstStart, calendar); week <= today; week = addDays(week, 7)) {
    const to = calendar.previousWorkday(addDays(week, 7));
    if (to < week || to > today) continue;
    const from = calendar.addWorkdays(to, -(REPLAY.stretchDays - 1));
    if (from < firstStart || from < keptFrom || (backfilled && from === keptFrom)) continue;
    out.push({ from, to });
  }
  return out;
}

/** Durations stretched by one over a pace, in whole numbers: ceil(days × planned ÷ done). */
function stretched(days: number, doneHundredths: number, plannedDays: number): number {
  if (days <= 0 || doneHundredths >= plannedDays * 100) return days;
  const numerator = days * plannedDays * 100;
  return Math.floor(numerator / doneHundredths) + (numerator % doneHundredths === 0 ? 0 : 1);
}

/**
 * The Schedule "Move unfinished work to after today" sets, with every unfinished task's remaining
 * working days stretched by one over the pace, scheduled again. Work under way keeps what is done where
 * it was, and holds none of the days gone again where slower work before it now puts it later (E180).
 * Returns the key task's finish, or the Schedule's finish with no key date.
 */
export function replayFinish(moved: MoveResult, input: Pick<MoveInput, 'projectStart' | 'calendar' | 'links' | 'today' | 'keep'>, keyId: string | null, pace: { doneHundredths: number; plannedDays: number }): string {
  const { calendar } = input;
  const keep = new Set(input.keep ?? []);
  const after = new Map(moved.after.tasks.map((t) => [t.id, t]));
  // Each task's duration as the plan holds it, before the move lengthened late work.
  const original = new Map(moved.before.tasks.map((t) => [t.id, t.duration]));
  /** The work under way that runs from before today: the start its length was counted from, and what is left of it. */
  const goesOn = new Map<string, { start: string; left: number }>();
  const rows: MoveTaskInput[] = moved.tasks.map((row) => {
    const t = after.get(row.id);
    if (!t || t.summary || keep.has(row.id) || row.status === 'done' || t.percentComplete >= 100 || row.duration === 0) return row;
    if (t.percentComplete > 0 && t.start < moved.from) {
      // Work under way keeps what is done where it was; what is left by its percent, as "Move unfinished
      // work" counts it, runs from today at the stretch's pace.
      const elapsed = Math.max(0, calendar.workdaysBetween(t.start, moved.from));
      const left = stretched(Math.max(1, Math.ceil((original.get(row.id)! * (100 - t.percentComplete)) / 100)), pace.doneHundredths, pace.plannedDays);
      goesOn.set(row.id, { start: t.start, left });
      return { ...row, duration: elapsed + left };
    }
    return { ...row, duration: stretched(row.duration, pace.doneHundredths, pace.plannedDays) };
  });
  const run = () => schedule({ projectStart: input.projectStart, calendar, statusDate: input.today, tasks: rows, links: input.links });
  let result = run();
  // Each start only moves later here, so this ends.
  for (;;) {
    const later = result.tasks.filter((t) => goesOn.has(t.id) && t.start > goesOn.get(t.id)!.start);
    if (later.length === 0) break;
    for (const t of later) {
      const work = goesOn.get(t.id)!;
      work.start = t.start;
      rows.find((r) => r.id === t.id)!.duration = (t.start < moved.from ? calendar.workdaysBetween(t.start, moved.from) : 0) + work.left;
    }
    result = run();
  }
  return keyId ? result.tasks.find((t) => t.id === keyId)!.finish : result.projectFinish;
}

/**
 * Each working day's work done and work owed, from the baseline's first task's start to today, over the
 * leaves the baseline holds that have a duration. A task owes a day of work on each working day from its
 * baseline start while it is unfinished at the start of the day and free to go ahead then (under way, or
 * waiting for no unfinished predecessor: a finish-to-start one not done, a start-to-start one not
 * begun), as the progress history says; its work done that day is its percent gained times its duration.
 */
function dailyWork(evidence: ScheduleEvidence, at: (taskId: string, day: string) => number, firstStart: string, today: string, calendar: Calendar, counts: (taskId: string) => boolean): Map<string, { doneHundredths: number; owedDays: number }> {
  const baseline = evidence.baseline!;
  const parents = new Set(evidence.tasks.map((t) => t.parentId).filter((p): p is string => p !== null));
  const tasks = evidence.tasks.filter((t) => !parents.has(t.id) && t.duration > 0 && baseline.tasks[t.id] && counts(t.id));
  const waits = new Map<string, { id: string; type: 'FS' | 'SS' }[]>();
  for (const l of evidence.links) if (l.type === 'FS' || l.type === 'SS') waits.set(l.successorId, [...(waits.get(l.successorId) ?? []), { id: l.predecessorId, type: l.type }]);
  const out = new Map<string, { doneHundredths: number; owedDays: number }>();
  for (let day = calendar.isWorkday(firstStart) ? firstStart : calendar.nextWorkday(firstStart); day <= today; day = calendar.nextWorkday(day)) {
    const before = calendar.previousWorkday(day);
    let doneHundredths = 0;
    let owedDays = 0;
    for (const t of tasks) {
      const was = at(t.id, before);
      doneHundredths += (at(t.id, day) - was) * t.duration;
      if (was >= 100 || day < baseline.tasks[t.id]!.start) continue;
      const free = was > 0 || (waits.get(t.id) ?? []).every((w) => (w.type === 'FS' ? at(w.id, before) >= 100 : at(w.id, before) > 0));
      if (free) owedDays += 1;
    }
    out.set(day, { doneHundredths, owedDays });
  }
  return out;
}

/**
 * The finish forecast's chances on a day, beside step 3c's forecast for the same day. `history` is the
 * project's progress history; `counts`, on a Mixed project, keeps the step-by-step tasks only.
 */
export function finishChances(
  evidence: ScheduleEvidence,
  history: ProgressHistory,
  forecast: FinishForecast,
  given?: { moved: MoveResult; calendar: Calendar; keep?: readonly string[] },
  counts: (taskId: string) => boolean = () => true,
): FinishChances {
  const today = forecast.today;
  const calendar = given?.calendar ?? calendarFor(evidence);
  const input: MoveInput = { ...moveInputOf(evidence, today, calendar), ...(given?.keep ? { keep: given.keep } : {}) };
  const moved = given?.moved ?? moveUnfinishedWork(input);
  const contract = forecast.contract?.date ?? null;
  const spans = evidence.baseline ? Object.entries(evidence.baseline.tasks).filter(([id]) => counts(id)).map(([, s]) => s.start) : [];
  const firstStart = spans.length > 0 ? spans.sort()[0]! : null;
  const base: FinishChances = {
    case: 'none',
    k: 0,
    m: null,
    contract,
    earliest: forecast.earliest,
    fastest: null,
    slowest: null,
    slowestBeyond: false,
    percent: null,
    firstStart,
    keptFrom: history.keptFrom,
    historyLate: firstStart !== null && history.keptFrom >= firstStart,
    stretches: [],
    paces: null,
    critical: null,
    allPace: forecast.pace?.value ?? null,
  };
  if (forecast.case !== 'range' || !firstStart || !evidence.baseline) return base;

  const at = progressReader(history);
  const daily = dailyWork(evidence, at, firstStart, today, calendar, counts);
  const windows = stretchWindows(firstStart, history.keptFrom, today, calendar, history.backfilled === true);
  const keyId = keyTaskOf(evidence, moved)?.id ?? null;
  const memo = new Map<string, string>();
  // Work never runs faster than the plan in a replay, so no stretch gives a date before the earliest.
  const replay = (doneHundredths: number, plannedDays: number) => {
    const key = `${doneHundredths}/${plannedDays}`;
    if (!memo.has(key)) {
      const finish = replayFinish(moved, input, keyId, { doneHundredths, plannedDays });
      memo.set(key, forecast.earliest && finish < forecast.earliest ? forecast.earliest : finish);
    }
    return memo.get(key)!;
  };

  const stretches: Stretch[] = [];
  for (const w of windows) {
    let doneHundredths = 0;
    let plannedDays = 0;
    for (let day = w.from; day <= w.to; day = calendar.nextWorkday(day)) {
      const d = daily.get(day);
      if (!d) continue;
      doneHundredths += d.doneHundredths;
      plannedDays += d.owedDays;
    }
    doneHundredths = Math.max(0, doneHundredths);
    if (plannedDays < REPLAY.minPlannedDays) continue;
    const { done, planned } = REPLAY.minPace;
    const beyond = doneHundredths * planned < plannedDays * 100 * done;
    const at = stretchPace({ doneDays: doneHundredths / 100, plannedDays, beyond });
    const finish = replay(at.doneHundredths, at.plannedDays);
    stretches.push({
      from: w.from,
      to: w.to,
      doneDays: doneHundredths / 100,
      plannedDays,
      pace: twoDecimals(Math.min(1, doneHundredths / (plannedDays * 100))),
      finish,
      beyond,
      byContract: contract === null ? null : !beyond && finish <= contract,
    });
  }
  stretches.reverse();

  // The critical path's own pace: step 3c's pace over the tasks on the moved Schedule's critical path.
  const criticalIds = new Set(moved.after.tasks.filter((t) => !t.summary && t.critical).map((t) => t.id));
  const cp = paceSoFar(evidence, moved, today, calendar, (id) => counts(id) && criticalIds.has(id));
  const critical = cp.plannedDays >= REPLAY.minPlannedDays ? { doneDays: cp.doneHundredths / 100, plannedDays: cp.plannedDays, value: twoDecimals(Math.min(1, cp.doneHundredths / (cp.plannedDays * 100))) } : null;

  const k = stretches.length;
  const paces = k > 0 ? { lowest: Math.min(...stretches.map((s) => s.pace)), highest: Math.max(...stretches.map((s) => s.pace)), last: stretches[0]!.pace } : null;
  const common = { ...base, k, stretches, paces, critical };
  if (k < REPLAY.minStretches) return { ...common, case: 'too_early' };

  return { ...common, case: 'chances', ...chancesOf(stretches, contract) };
}

/**
 * The chances of another Schedule from the same stretches (docs/foresight.md section 6.3): a What if
 * scenario, replayed at the pace of each of the project's own stretches, with `replayAt` giving
 * the key date's finish on the scenario's Schedule at a pace. The past does not change with a scenario,
 * so the stretches, their paces, k and the contract date are the project's; only the date each gives
 * moves, never before the scenario's earliest. Too early stays too early, and no chances stay none.
 */
export function chancesReplayed(chances: FinishChances, earliest: string, replayAt: (pace: { doneHundredths: number; plannedDays: number }) => string): FinishChances {
  if (chances.case !== 'chances') return chances;
  const memo = new Map<string, string>();
  const stretches = chances.stretches.map((s): Stretch => {
    const pace = stretchPace(s);
    const key = `${pace.doneHundredths}/${pace.plannedDays}`;
    if (!memo.has(key)) {
      const finish = replayAt(pace);
      memo.set(key, finish < earliest ? earliest : finish);
    }
    const finish = memo.get(key)!;
    return { ...s, finish, byContract: chances.contract === null ? null : !s.beyond && finish <= chances.contract };
  });
  return { ...chances, earliest, stretches, ...chancesOf(stretches, chances.contract) };
}

/** "About p%": m of k rounded to the nearest 5, never below 5 or above 95. */
export function chancesPercent(m: number, k: number): ChancesPercent {
  const value = Math.round((m * 20) / k) * 5;
  if (value < 5) return { value: 5, bound: 'fewer_than' };
  if (value > 95) return { value: 95, bound: 'more_than' };
  return { value, bound: 'about' };
}

/** Which of the chances' sentences reads: some, none or all by the contract date, or no contract date at all. */
export function chancesSentence(c: Pick<FinishChances, 'm' | 'k'>): 'some' | 'none' | 'all' | 'no_contract' {
  if (c.m === null) return 'no_contract';
  if (c.m === 0) return 'none';
  return c.m === c.k ? 'all' : 'some';
}

/** One sprint or flow stretch replayed for a release. */
export interface PeriodReplay {
  /** The sprint's number, or the flow stretch's last day. */
  number: number | null;
  from: string;
  to: string;
  /** What it finished, in the forecast's unit (points or items). */
  done: number;
  /** The release's date at this pace; null when the period finished nothing. With `beyond`, the date at the floor. */
  finish: string | null;
  /**
   * Sprints: finished less than a fifth of the replayed sprints' average, so it is replayed at that fifth,
   * as the step-by-step replay floors a pace at 0.2 of the plan, drawn "Beyond {finish}" and counted after
   * the due date. Flow periods are never beyond.
   */
  beyond: boolean;
  byDue: boolean | null;
}

/**
 * - chances: enough periods;
 * - too_early: fewer than five closed sprints, or eight flow stretches holding a finished item;
 * - delivered: the release is delivered.
 */
export interface ReleaseChances {
  releaseId: string;
  case: 'chances' | 'too_early' | 'delivered';
  cadence: 'sprints' | 'flow';
  /** Closed sprints, or flow stretches that hold a finished item. */
  k: number;
  /** How many land on or before the due date; null with no due date. */
  m: number | null;
  due: string | null;
  slowest: string | null;
  /** The slowest is a sprint beyond the floor: more than five times as many sprints as their average gives. */
  slowestBeyond: boolean;
  /** Periods that finished nothing: no date, counted after the due date. */
  nothing: number;
  /** Newest first. */
  periods: PeriodReplay[];
}

/** Whole tenths or whole items of what a release forecast has left with the releases before it. */
const wholeLeft = (f: Pick<ReleaseForecast, 'leftWithBefore' | 'unit'>) => (f.unit === 'points' ? Math.round(f.leftWithBefore * 10) : f.leftWithBefore);

/**
 * Sprints (section 5.5): each of the last closed sprints, up to 10, replayed: if every sprint from now
 * finished as much as that one did, the release is done at the end of sprint n, laid out as step 3f
 * lays sprints. Chances need five closed sprints. A sprint that finished something, but less than a fifth
 * of the replayed sprints' average, is replayed at that fifth: "Beyond" the date five times the average
 * gives, counted after the due date, so one nearly empty sprint never lays out thousands of sprints.
 */
export function sprintChances(input: {
  today: string;
  forecasts: readonly ReleaseForecast[];
  dueOf: (milestoneId: string) => string | null;
  sprints: readonly Pick<SprintRow, 'id' | 'number' | 'startsOn' | 'endsOn' | 'state' | 'done'>[];
  sprintWeeks: number;
  calendar: Calendar;
}): ReleaseChances[] {
  const closed = closedSprints(input.sprints).filter((s) => s.done !== null);
  const last = closed.slice(-REPLAY.maxSprints);
  return input.forecasts.map((f): ReleaseChances => {
    const due = f.milestoneId ? input.dueOf(f.milestoneId) : null;
    const base: ReleaseChances = { releaseId: f.releaseId, case: 'too_early', cadence: 'sprints', k: closed.length, m: null, due, slowest: null, slowestBeyond: false, nothing: 0, periods: [] };
    if (f.deliveredOn !== null) return { ...base, case: 'delivered' };
    if (closed.length < REPLAY.minSprints) return base;
    const left = wholeLeft(f);
    const replayed = last.map((s) => ({ s, done: totalsWhole(s.done!, f.unit) })).filter((x): x is { s: (typeof last)[number]; done: number } => x.done !== null);
    // The floor, a fifth of the average, kept in whole numbers: a sprint is beyond when done × 5 × n < their total.
    const n = replayed.length;
    const total = replayed.reduce((sum, x) => sum + x.done, 0);
    const { done: floorDone, planned: floorOf } = REPLAY.minPace;
    const at = (needed: number) => (needed === 0 ? input.today : sprintsAhead(input.sprints, needed, input.sprintWeeks, input.today, input.calendar).at(-1)!.endsOn);
    const periods = replayed
      .map(({ s, done }): PeriodReplay => {
        const beyond = done > 0 && done * floorOf * n < total * floorDone;
        const needed = done === 0 ? null : beyond ? Math.ceil((left * floorOf * n) / (total * floorDone)) : Math.ceil(left / done);
        const finish = needed === null ? null : at(needed);
        return { number: s.number, from: s.startsOn, to: s.endsOn, done: f.unit === 'points' ? done / 10 : done, finish, beyond, byDue: due === null ? null : !beyond && finish !== null && finish <= due };
      })
      .reverse();
    return summarise(base, periods, due, REPLAY.minSprints);
  });
}

function summarise(base: ReleaseChances, periods: PeriodReplay[], due: string | null, needed: number): ReleaseChances {
  const counted = base.cadence === 'flow' ? periods.filter((p) => p.done > 0).length : periods.length;
  if (counted < needed) return { ...base, k: counted, periods };
  const dated = periods.filter((p) => p.finish !== null).map((p) => p.finish!).sort();
  return {
    ...base,
    case: 'chances',
    k: periods.length,
    m: due === null ? null : periods.filter((p) => p.byDue).length,
    // A sprint beyond the floor gives the latest date of all: it is the slowest, said as more than five times the average.
    slowest: dated.at(-1) ?? null,
    slowestBeyond: periods.some((p) => p.beyond),
    nothing: periods.filter((p) => p.finish === null).length,
    periods,
  };
}

/**
 * Continuous flow (section 5.5): four-week stretches of finished items, ending weekly, each replayed as
 * items per week, counted as step 3f's flow forecast counts from the start of next week. Chances need
 * eight stretches that each hold a finished item; stretches from the first that holds one are replayed.
 */
export function flowChances(input: {
  today: string;
  forecasts: readonly Pick<ReleaseForecast, 'releaseId' | 'milestoneId' | 'deliveredOn' | 'leftWithBefore' | 'unit'>[];
  dueOf: (milestoneId: string) => string | null;
  /** The day each finished item was finished. */
  finished: Iterable<string>;
  calendar: Calendar;
}): ReleaseChances[] {
  const days = [...input.finished].sort();
  const thisWeek = weekStartOnOrBefore(input.today, input.calendar);
  const nextWeek = addDays(thisWeek, 7);
  const span = 7 * REPLAY.flowStretchWeeks;
  const windows: { from: string; to: string; count: number }[] = [];
  if (days.length > 0) {
    for (let end = thisWeek; ; end = addDays(end, -7)) {
      const from = addDays(end, -span);
      if (end <= days[0]!) break;
      windows.push({ from, to: input.calendar.previousWorkday(end), count: days.filter((d) => d >= from && d < end).length });
    }
  }
  // From the first stretch that holds a finished item: the oldest windows are at the end.
  while (windows.length > 0 && windows.at(-1)!.count === 0) windows.pop();
  return input.forecasts.map((f): ReleaseChances => {
    const due = f.milestoneId ? input.dueOf(f.milestoneId) : null;
    const base: ReleaseChances = { releaseId: f.releaseId, case: 'too_early', cadence: 'flow', k: 0, m: null, due, slowest: null, slowestBeyond: false, nothing: 0, periods: [] };
    if (f.deliveredOn !== null) return { ...base, case: 'delivered' };
    const left = f.leftWithBefore;
    const periods = windows.map((w): PeriodReplay => {
      // left ÷ (count ÷ 4) weeks, rounded up, from the start of next week.
      const needed = w.count === 0 ? null : Math.ceil((REPLAY.flowStretchWeeks * left) / w.count);
      const finish = needed === null ? null : needed === 0 ? input.today : input.calendar.previousWorkday(addDays(nextWeek, 7 * needed));
      return { number: null, from: w.from, to: w.to, done: w.count, finish, beyond: false, byDue: due === null ? null : finish !== null && finish <= due };
    });
    return summarise(base, periods, due, REPLAY.flowStretches);
  });
}
