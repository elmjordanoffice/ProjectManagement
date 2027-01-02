/**
 * What if… (docs/foresight.md section 6; decisions E95 to E97, E107). A scenario
 * is a named set of changes from a fixed list, worked out on a copy of the plan in memory: the
 * Schedule, the project calendar, the contract's dates and money, the registers' dates and the
 * commitments. Nothing here writes anywhere. The same function runs in the app while a control moves
 * and on the server once it rests, so the two give the same figures (section 6.5).
 *
 * The working out, in order:
 * 1. The calendar copy takes the days off and the working weekdays the scenario sets.
 * 2. The tasks copy takes each change: a longer or shorter duration, a later start, a hold until a
 *    dependency, a client duty or an assumption's slip, two tasks run side by side once a share of the
 *    first is done (`shareAsLag`), work moved after go-live (taken out of the network).
 * 3. "Move unfinished work to after today" (step 3c's earliest) schedules the copy with the engine.
 *    The key date's finish there is the scenario's earliest date.
 * 4. At the pace so far, measured once on the plan as it is (the past does not change with a
 *    scenario), each date's likely date is worked out as step 3c works out its likely date; and when
 *    the finish forecast has chances, the scenario's Schedule is replayed at the pace of each of the
 *    project's own four-week stretches (packages/domain/src/replay.ts), m of k by the contract date.
 * 5. The results: the key date and each contract date, the commitments that land after their due
 *    dates, the payments whose milestones move with when they fall due, typed extra costs, the delay
 *    penalty read both ways, and what else moves (the critical path, register dates, contract duties).
 *
 * The plan as it is is worked out by the same function with no change, so every figure reads as a change.
 */
import { z } from 'zod';
import { createCalendar, moveUnfinishedWork, wouldCreateCycle, type Calendar, type MoveInput, type MoveResult, type MoveTaskInput } from '@almodeer/schedule';
import { likelySchedule, type AgileEvidence } from './agile/likelySchedule';
import type { DayOff } from './dayOff';
import { countedDeadline, deadlinesOf } from './deadlines';
import type { Finish } from './finish';
import { keyTaskOf, leadingPlanOf, moveInputOf, openWorkEnds, unlinkedAmong, unlinkedOf, type FinishForecast, type ScheduleEvidence, type ScheduleTaskEvidence } from './forecast';
import { chancesReplayed, replayFinish, type FinishChances } from './replay';
import { contractDatesOf } from './status';
import { isDelivered } from './trouble';
import { dueOf as dueDateOf } from './trouble';
import { addCalendarDays } from './workCalendar';
import { isoDay as isoDate } from './contract';

/** At most this many scenarios are kept per project, and this many compared (E95). */
export const WHAT_IF_LIMITS = { kept: 10, compared: 3, changes: 20, nameLength: 80 } as const;

const id = z.uuid();
const workingDays = z.number().int();

/**
 * The fixed set of changes (section 6.2). Each names the record it changes by id, so the result can
 * say what it rests on. A cost is in minor units of the project's currency, as a string of digits.
 */
export const WhatIfChange = z.discriminatedUnion('kind', [
  /** A task takes longer or shorter: its duration in working days. */
  z.object({ kind: z.literal('duration'), taskId: id, days: workingDays.min(0).max(3650) }),
  /** A task starts later or earlier: a start-no-earlier-than date. */
  z.object({ kind: z.literal('start'), taskId: id, on: isoDate }),
  /** A dependency from the dependency log arrives on a date: the task it is needed for waits for it. */
  z.object({ kind: z.literal('dependency'), entryId: id, on: isoDate }),
  /** An assumption proves wrong: the task resting on it slips by this many working days. */
  z.object({ kind: z.literal('assumption'), entryId: id, days: workingDays.min(1).max(365) }),
  /** A client duty from the contract arrives late: the task that waits on it waits until the date. */
  z.object({ kind: z.literal('duty'), itemId: id, taskId: id, on: isoDate }),
  /**
   * Run two tasks side by side: a finish-to-start link into a task becomes start-to-start from the
   * task named (the link's own predecessor, or work before it), starting when that one is this share done.
   */
  z.object({ kind: z.literal('overlap'), linkId: id, fromTaskId: id, percent: z.number().int().min(0).max(100) }),
  /** Days off, as typed: every date from one to the other. */
  z.object({ kind: z.literal('daysOff'), from: isoDate, to: isoDate }).refine((c) => c.from <= c.to && Date.parse(c.to) - Date.parse(c.from) <= 366 * 86_400_000, { message: 'daysOff' }),
  /** A working day more or less in the week: the working weekdays, 0 = Sunday. */
  z.object({
    kind: z.literal('weekdays'),
    workingWeekdays: z
      .array(z.number().int().min(0).max(6))
      .min(1)
      .max(7)
      .refine((d) => new Set(d).size === d.length, { message: 'duplicate' }),
  }),
  /** Move work after go-live: the task is taken out of the network before the key date. */
  z.object({ kind: z.literal('defer'), taskId: id }),
  /** An extra cost on a budget line, in minor units. */
  z.object({ kind: z.literal('cost'), lineId: id, amountMinor: z.string().regex(/^[1-9][0-9]{0,15}$/) }),
]);
export type WhatIfChange = z.infer<typeof WhatIfChange>;
export type WhatIfChangeKind = WhatIfChange['kind'];

export const WhatIfChanges = z.array(WhatIfChange).max(WHAT_IF_LIMITS.changes);

/** "If the rest goes to plan" (step 3c's earliest) or "At the pace so far" (its likely). */
export const WHAT_IF_BASES = ['plan', 'pace'] as const;
export type WhatIfBase = (typeof WHAT_IF_BASES)[number];

/** The changes that write to the Schedule and the project calendar when applied; the rest go through their own routes (E96). */
export const APPLIES_TO_SCHEDULE: ReadonlySet<WhatIfChangeKind> = new Set(['duration', 'start', 'dependency', 'assumption', 'duty', 'overlap', 'daysOff', 'weekdays']);

/** Everything What if reads of a project, as the managers read it. Names are the records' own. */
export interface WhatIfPlan {
  today: string;
  schedule: ScheduleEvidence;
  /** The sprints or continuous flow of the project, with its releases and its backlog; null when its work runs step by step. */
  agile: AgileEvidence | null;
  /** When the project finishes, as every page reads it (`finishOf` of the status's forecast): what the plan as it is says. Once it has finished, no scenario is offered. */
  finish: Finish;
  /** The pace so far from step 3c, over the plan as it is (its step-by-step work, beside sprints): days of work done (hundredths) and planned. Null: no likely date. */
  pace: { doneHundredths: number; plannedDays: number } | null;
  /**
   * The finish forecast's chances on the plan as it is (section 5), from the progress history: the
   * stretches a scenario is replayed at. Null on work in sprints or continuous flow, whose releases'
   * chances What if does not replay.
   */
  chances: FinishChances | null;
  /** Each leaf task's people and the party it is owed to, for the commitments. */
  people: Readonly<Record<string, { owners: string[]; owedTo: string | null }>>;
  /** The contract's own day behind each due date that stands for a day off, by its task: both are said. */
  off?: Readonly<Record<string, DayOff>>;
  /** Confirmed dependencies we wait for, with the task each is needed for. */
  dependencies: readonly { id: string; title: string; taskId: string | null; neededBy: string | null }[];
  /** Confirmed assumptions, with the task each rests on. */
  assumptions: readonly { id: string; title: string; taskId: string | null; verifyBy: string | null }[];
  /** The contract's duties owed to us by the client, confirmed. */
  clientDuties: readonly { id: string; label: string; clause: string | null }[];
  /** Instalments: each confirmed payment term with a share of the fee and the milestone it is paid on, when the records say. */
  payments: readonly { id: string; label: string; clause: string | null; amountMinor: string; taskId: string }[];
  /** How long the client has to pay an invoice, from "About the contract". */
  payPeriod: { days: number; unit: 'calendar_days' | 'working_days'; clause: string | null } | null;
  /** The project's money: its currency and minor digits, and step 3c's forecast to completion. */
  money: { currency: string; digits: number; forecastMinor: string | null } | null;
  /** Budget lines, for a typed extra cost. */
  lines: readonly { id: string; name: string; plannedMinor: string }[];
  /** What of the money the records are too few for, and why. */
  unread?: WhatIfUnread;
  /** Confirmed delay penalties with their rate, base and cap read from the contract, and the milestone a manager named to count from. */
  penalties: readonly WhatIfPenalty[];
  /** The contract's dated duties that follow a task's start or finish. */
  duties: readonly { id: string; label: string; clause: string | null; taskId: string; from: 'start' | 'finish'; days: number; unit: 'calendar_days' | 'working_days'; direction: 'before' | 'after' }[];
}

export interface WhatIfPenalty {
  id: string;
  /** Per week, as a share of the base: 0.5 for 0.5%. */
  ratePercent: number;
  /** The base the rate is a share of (the total fee), in minor units. */
  baseMinor: string;
  /** The cap in minor units, when the contract gives one. */
  capMinor: string | null;
  rateClause: string | null;
  capClause: string | null;
  /** The milestones owed to the party it is owed to, as the question lists them. */
  milestoneIds: readonly string[];
  /** The milestone a manager named to count the delay from (penalty_anchor), or null until asked. */
  anchorTaskId: string | null;
}

/**
 * What of the money could not be worked out, each with its reason, so that nothing is said of it: "no
 * payment moves" holds only when every instalment was compared.
 */
export interface WhatIfUnread {
  /** `fee`: the contract's fee is not confirmed; `terms`: no payment term is confirmed; null when the instalments were worked out. */
  payments: 'fee' | 'terms' | null;
  /** The instalments the records give no milestone or no share of the fee for, or whose milestone no work leads to, by the contract's own words. */
  instalments: readonly string[];
  /** `fee`: the contract's fee is not confirmed; `none`: no delay penalty is confirmed that can be read by the week; `unlinked`: no work leads to the milestone it counts from; null when one was worked out. */
  penalties: 'fee' | 'none' | 'unlinked' | null;
}

/** The key date that no work leads to: its milestone, the contract's date for it, and what the plan has instead (`FinishForecast.unlinked`). */
export type WhatIfUnlinked = NonNullable<FinishForecast['unlinked']> & { taskId: string; name: string; contract: string; source: string | null };

/** A date worked out two ways: if the rest goes to plan, and at the pace so far. */
export interface TwoDates {
  earliest: string;
  likely: string | null;
}

/** A date the contract sets (`isContractDate` in status.ts), whatever the length of its work, with when it is reached in a scenario and in the plan as it is. */
export interface WhatIfMilestone {
  taskId: string;
  name: string;
  /** The earlier of the two while the contract gives two and neither is settled. */
  deadline: string;
  source: string | null;
  other: { date: string; source: string | null } | null;
  owedToParty: boolean;
  /** Its work is done: nothing about it moves, and it is counted with none still to come. */
  done: boolean;
  /** The day it was done; null when none is recorded, and missing from a scenario applied before it was kept. */
  doneOn?: string | null;
  /** The day it was delivered, while it waits for its party (`isDelivered` in trouble.ts): no change makes it late. Its dates below are when it would be done. */
  deliveredOn?: string | null;
  /** No work leads to it, in the plan or once the change is made (`unlinkedAmong` in forecast.ts): it stands on the date it was given, so its dates below say nothing of when it will be met, and nothing is counted by them. */
  unlinked?: true;
  dates: TwoDates;
  asIs: TwoDates;
}

export interface WhatIfCommitment {
  taskId: string;
  name: string;
  owners: string[];
  owedTo: string | null;
  due: string;
  /** The contract's second date while neither is settled; missing from a scenario applied before it was kept. */
  otherDue?: string | null;
  finish: string;
  asIsFinish: string;
}

export interface PenaltyReading {
  /** The date read against the anchor's contract date. */
  at: string;
  /** Calendar days after the contract date. */
  daysLate: number;
  fullWeeks: number;
  /** Minor units: full weeks only; part weeks counted as weeks. Each capped. */
  fullMinor: string;
  partMinor: string;
  capped: boolean;
}

/** A commitment on both bases, with the day it is due. */
export interface CommitmentDates {
  taskId: string;
  name: string;
  due: string;
  dates: TwoDates;
  asIs: TwoDates;
}

export interface WhatIfPenaltyResult {
  penaltyId: string;
  rateMinor: string;
  capMinor: string | null;
  rateClause: string | null;
  capClause: string | null;
  /** Null until a manager says which date the penalty counts from. `deadline`: the contract's own, where that is a day off too. */
  anchor: { taskId: string; name: string; deadline: string } | null;
  /** True when this scenario moves a milestone the penalty could count from, and no anchor is named yet: the question is asked. */
  ask: boolean;
  /** At the earliest and the likely date, when after the contract date; the plan as it is beside them. */
  readings: { earliest: PenaltyReading | null; likely: PenaltyReading | null };
  asIs: { earliest: PenaltyReading | null; likely: PenaltyReading | null };
}

export interface WhatIfResult {
  today: string;
  base: WhatIfBase;
  /**
   * The key date: the milestone due on the project's finish date, or the Schedule's finish. While no work leads to that
   * milestone (`isUnlinked`), in the plan or once the change is made, no change moves it and nothing here is its day: the dates are
   * the end of the open work with no contract date to stand against, as of a project with no such milestone, and `unlinked` names
   * the milestone with the contract's date.
   */
  key: { taskId: string | null; name: string | null; contract: string | null; source: string | null; dates: TwoDates; asIs: TwoDates; unlinked?: WhatIfUnlinked };
  /**
   * The finish forecast's chances (section 6.3): the scenario's Schedule replayed at each of the
   * project's own stretches, and the plan as it is beside it. "Too early" while the project has too few
   * stretches; null when the forecast has no chances to give.
   */
  chances: { now: FinishChances; asIs: FinishChances } | null;
  /** The headline date (the base's), and the plan as it is on the same basis. */
  headline: { date: string; asIs: string } | null;
  milestones: WhatIfMilestone[];
  /** `dates`: all of them but those moved after go-live, on both bases; missing from a scenario applied before it was kept. */
  commitments: { late: WhatIfCommitment[]; backOnDates: WhatIfCommitment[]; asIsLate: number; dates?: CommitmentDates[] };
  money: {
    payments: { id: string; label: string; clause: string | null; amountMinor: string; milestone: string; on: TwoDates; asIs: TwoDates; dueOn: TwoDates | null; asIsDueOn: TwoDates | null }[];
    costs: { lineId: string; name: string; amountMinor: string }[];
    /** Step 3c's forecast to completion, and with the typed costs added. */
    forecastMinor: string | null;
    withCostsMinor: string | null;
    penalties: WhatIfPenaltyResult[];
    /** Missing from a scenario applied before it was kept: what was compared is then not known. */
    unread?: WhatIfUnread;
  };
  moves: {
    critical: { added: { taskId: string; name: string }[]; removed: { taskId: string; name: string }[] };
    registers: { id: string; title: string; kind: 'dependency' | 'assumption'; date: string | null; taskName: string; start: string; asIsStart: string }[];
    duties: { id: string; label: string; clause: string | null; on: string; asIsOn: string }[];
  };
  /** Each leaf task's dates in the scenario's Schedule and in the plan as it is, for the preview and the apply. */
  tasks: { taskId: string; name: string; start: string; finish: string; asIsStart: string; asIsFinish: string; deadline: string | null }[];
  /** Changes that name a record the plan no longer holds: skipped, and said. */
  skipped: number[];
}

/**
 * Why a change that writes to the Schedule can no longer be applied, on the plan as it is now: the task
 * it names has gone, or has tasks under it now, or turned from a milestone into a task or back; the link
 * it runs side by side has gone or is no longer finish to start (or would loop); the register entry it
 * holds is no longer open and confirmed, or is linked to no task.
 */
export interface Unappliable {
  /** The change's place in the scenario. */
  index: number;
  reason: 'gone' | 'summary' | 'kind' | 'link' | 'entry';
  taskId: string | null;
  entryId: string | null;
}

/** The edits a scenario makes to the Schedule's own fields, as applying writes them (section 6.7). */
export interface ScheduleEdits {
  tasks: { taskId: string; duration?: number; constraint?: { type: 'SNET'; date: string }; manualStart?: string }[];
  links: { linkId: string; predecessorId: string; type: 'SS'; lag: number; lagUnit: '%' }[];
  calendar: { workingWeekdays: number[]; holidays: string[] } | null;
}

/** Every date from one to the other, inclusive. */
function datesFrom(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addCalendarDays(d, 1)) out.push(d);
  return out;
}

/** The calendar copy: the project's, with the scenario's days off and working weekdays. */
export function scenarioCalendar(plan: Pick<WhatIfPlan, 'schedule'>, changes: readonly WhatIfChange[]): { workingWeekdays: number[]; holidays: string[] } {
  let weekdays = [...plan.schedule.calendar.workingWeekdays];
  const holidays = new Set(plan.schedule.calendar.holidays);
  for (const c of changes) {
    if (c.kind === 'daysOff') for (const d of datesFrom(c.from, c.to)) holidays.add(d);
    if (c.kind === 'weekdays') weekdays = [...c.workingWeekdays].sort((a, b) => a - b);
  }
  return { workingWeekdays: weekdays, holidays: [...holidays].sort() };
}

/**
 * The edits a scenario makes to the Schedule's own fields, from the plan it was worked out on: what
 * applying writes. Holds keep the later of a start-no-earlier-than date the task already has and the
 * scenario's; a manual task's start moves instead. Work moved after go-live and typed costs write
 * nothing here: they go through a change request and the budget form.
 */
export function scheduleEdits(plan: Pick<WhatIfPlan, 'today' | 'schedule' | 'dependencies' | 'assumptions'>, changes: readonly WhatIfChange[]): ScheduleEdits & { skipped: number[]; unappliable: Unappliable[] } {
  const tasks = new Map(plan.schedule.tasks.map((t) => [t.id, t]));
  const parents = new Set(plan.schedule.tasks.map((t) => t.parentId).filter((p): p is string => p !== null));
  const links = new Map(plan.schedule.links.map((l) => [l.id, l]));
  const edits = new Map<string, ScheduleEdits['tasks'][number]>();
  const linkEdits = new Map<string, ScheduleEdits['links'][number]>();
  const skipped: number[] = [];
  const unappliable: Unappliable[] = [];
  const leaf = (taskId: string | null): ScheduleTaskEvidence | null => {
    const t = taskId ? tasks.get(taskId) : undefined;
    return t && !parents.has(t.id) ? t : null;
  };
  /** Skips a change, and says why when it is one that writes to the Schedule. */
  const skip = (index: number, reason: Unappliable['reason'], taskId: string | null, entryId: string | null = null) => {
    skipped.push(index);
    if (APPLIES_TO_SCHEDULE.has(changes[index]!.kind)) unappliable.push({ index, reason, taskId, entryId });
  };
  /** Why a task cannot take a change: gone, or with tasks under it now. */
  const missing = (taskId: string | null): 'gone' | 'summary' => (taskId && tasks.has(taskId) ? 'summary' : 'gone');
  const edit = (t: ScheduleTaskEvidence) => {
    const e = edits.get(t.id) ?? { taskId: t.id };
    edits.set(t.id, e);
    return e;
  };
  const hold = (t: ScheduleTaskEvidence, on: string) => {
    const e = edit(t);
    if (t.mode === 'manual') {
      const now = e.manualStart ?? t.manualStart;
      e.manualStart = now && now > on ? now : on;
      return;
    }
    const now = e.constraint?.date ?? (t.constraintType === 'SNET' ? t.constraintDate : null);
    e.constraint = { type: 'SNET', date: now && now > on ? now : on };
  };
  changes.forEach((c, i) => {
    switch (c.kind) {
      case 'duration': {
        const t = leaf(c.taskId);
        if (!t) return skip(i, missing(c.taskId), c.taskId);
        if ((t.duration === 0) !== (c.days === 0)) return skip(i, 'kind', c.taskId);
        edit(t).duration = c.days;
        return;
      }
      case 'start': {
        const t = leaf(c.taskId);
        if (!t) return skip(i, missing(c.taskId), c.taskId);
        if (t.mode === 'manual') edit(t).manualStart = c.on;
        else edit(t).constraint = { type: 'SNET', date: c.on };
        return;
      }
      case 'dependency': {
        const d = plan.dependencies.find((x) => x.id === c.entryId);
        if (!d?.taskId) return skip(i, 'entry', null, c.entryId);
        const t = leaf(d.taskId);
        if (!t) return skip(i, missing(d.taskId), d.taskId, c.entryId);
        hold(t, c.on);
        return;
      }
      case 'duty': {
        const t = leaf(c.taskId);
        if (!t) return skip(i, missing(c.taskId), c.taskId);
        hold(t, c.on);
        return;
      }
      case 'assumption': {
        const a = plan.assumptions.find((x) => x.id === c.entryId);
        if (!a?.taskId) return skip(i, 'entry', null, c.entryId);
        const t = leaf(a.taskId);
        if (!t) return skip(i, missing(a.taskId), a.taskId, c.entryId);
        if (t.duration === 0) return skip(i, 'kind', a.taskId, c.entryId);
        const e = edit(t);
        e.duration = (e.duration ?? t.duration) + c.days;
        return;
      }
      case 'overlap': {
        const l = links.get(c.linkId);
        if (!l || l.type !== 'FS') return skip(i, 'link', l?.successorId ?? null);
        const from = leaf(c.fromTaskId);
        if (!from) return skip(i, missing(c.fromTaskId), c.fromTaskId);
        if (from.duration === 0) return skip(i, 'kind', c.fromTaskId);
        // The task named must come before the link's successor, never after it, or the plan would loop.
        const others = plan.schedule.links.filter((x) => x.id !== l.id);
        if (c.fromTaskId !== l.predecessorId && (others.some((x) => x.predecessorId === c.fromTaskId && x.successorId === l.successorId) || wouldCreateCycle(others, c.fromTaskId, l.successorId, plan.schedule.tasks)))
          return skip(i, 'link', l.successorId);
        linkEdits.set(l.id, { linkId: l.id, predecessorId: c.fromTaskId, type: 'SS', lag: c.percent, lagUnit: '%' });
        return;
      }
      case 'defer': {
        if (!leaf(c.taskId)) skipped.push(i);
        return;
      }
      default:
        return;
    }
  });
  // "Once it is this share done", for work already under way, counts what is left from today: each is measured on the copy with the changes before it in.
  for (const e of linkEdits.values()) {
    const from = tasks.get(e.predecessorId)!;
    if (from.percentComplete <= 0 || from.percentComplete >= 100) continue;
    const calendar = createCalendar(scenarioCalendar(plan, changes));
    const others = [...linkEdits.values()].slice(0, [...linkEdits.values()].indexOf(e));
    const moved = moveUnfinishedWork(scenarioInput(plan, { tasks: [...edits.values()], links: others }, deferredBy(changes), calendar));
    e.lag = shareAsLag(moved, e.predecessorId, from.percentComplete, e.lag, calendar);
  }
  const touchesCalendar = changes.some((c) => c.kind === 'daysOff' || c.kind === 'weekdays');
  return { tasks: [...edits.values()], links: [...linkEdits.values()], calendar: touchesCalendar ? scenarioCalendar(plan, changes) : null, skipped, unappliable };
}

/** The tasks a scenario moves after go-live: out of the network before the key date. */
const deferredBy = (changes: readonly WhatIfChange[]): Set<string> => new Set(changes.filter((c): c is Extract<WhatIfChange, { kind: 'defer' }> => c.kind === 'defer').map((c) => c.taskId));

/** The copy of the Schedule a scenario moves: the plan's own tasks and links with its edits in, and the deferred work out. */
function scenarioInput(plan: Pick<WhatIfPlan, 'today' | 'schedule'>, edits: Pick<ScheduleEdits, 'tasks' | 'links'>, removed: ReadonlySet<string>, calendar: Calendar): MoveInput {
  const input = moveInputOf(plan.schedule, plan.today, calendar);
  const byEdit = new Map(edits.tasks.map((e) => [e.taskId, e]));
  const byLink = new Map(edits.links.map((e) => [e.linkId, e]));
  const tasks: MoveTaskInput[] = input.tasks
    .filter((t) => !removed.has(t.id))
    .map((t) => {
      const e = byEdit.get(t.id);
      if (!e) return t;
      return { ...t, duration: e.duration ?? t.duration, constraint: e.constraint ? { ...e.constraint } : t.constraint, start: e.manualStart ?? t.start };
    });
  const links = input.links
    .filter((l) => !removed.has(l.predecessorId) && !removed.has(l.successorId))
    .map((l) => {
      const e = byLink.get(l.id);
      return e ? { ...l, predecessorId: e.predecessorId, type: e.type, lag: { value: e.lag, unit: e.lagUnit } } : l;
    });
  return { ...input, calendar, tasks, links };
}

/**
 * The Schedule's lag for "once it is `share`% done" on work under way. A lag is a share of a task's whole
 * length from the day it started, so half of a late task's length can lie weeks behind today while half
 * of its work is still to do. What is done is done by today, and the rest is done evenly from today to its
 * finish: the share it has reached is today, and all of it is its finish.
 */
function shareAsLag(moved: MoveResult, taskId: string, done: number, share: number, calendar: Calendar): number {
  const task = moved.after.tasks.find((t) => t.id === taskId)!;
  const length = task.duration;
  const elapsed = calendar.workdaysBetween(task.start, moved.from);
  const left = length - elapsed;
  const landsAfter = (lag: number) => Math.round((lag * length) / 100);
  if (left <= 0 || (share <= done && landsAfter(share) <= elapsed)) return share;
  const days = elapsed + (share <= done ? 0 : Math.ceil((left * (share - done)) / (100 - done)));
  let lag = Math.max(0, Math.floor((days * 100) / length) - 1);
  while (lag < 100 && landsAfter(lag) < days) lag += 1;
  return lag;
}

/** The working days the remaining work takes at the pace so far, rounded up, worked in whole numbers (as step 3c). */
function neededAt(remaining: number, doneHundredths: number, plannedDays: number): number {
  if (doneHundredths >= plannedDays * 100) return remaining;
  const numerator = remaining * plannedDays * 100;
  return Math.floor(numerator / doneHundredths) + (numerator % doneHundredths === 0 ? 0 : 1);
}

/** Step 3c's likely date for a date the Schedule gives, at the pace so far; null with no pace. */
export function likelyOf(date: string, today: string, calendar: Calendar, pace: WhatIfPlan['pace']): string | null {
  if (!pace || pace.plannedDays === 0 || pace.doneHundredths * 5 < pace.plannedDays * 100) return null;
  const remaining = Math.max(0, calendar.workdaysBetween(today, date));
  return remaining === 0 ? date : calendar.addWorkdays(today, neededAt(remaining, pace.doneHundredths, pace.plannedDays));
}

/** A task's finish on the likely Schedule; with no task named, the last day of all its work. */
function likelyIn(likely: ReadonlyMap<string, string>, taskId: string | null): string | null {
  return taskId ? (likely.get(taskId) ?? null) : ([...likely.values()].sort().at(-1) ?? null);
}

/** Days between two dates, counted in calendar days. */
function calendarDaysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
}

/** The delay penalty at a date against the contract date, read both ways and capped (E97). */
export function penaltyAt(p: Pick<WhatIfPenalty, 'ratePercent' | 'baseMinor' | 'capMinor'>, deadline: string, at: string | null): PenaltyReading | null {
  if (!at || at <= deadline) return null;
  const daysLate = calendarDaysBetween(deadline, at);
  const full = Math.floor(daysLate / 7);
  const part = Math.ceil(daysLate / 7);
  const rate = rateMinor(p);
  const cap = p.capMinor === null ? null : BigInt(p.capMinor);
  const capped = (n: bigint) => (cap !== null && n > cap ? cap : n);
  return {
    at,
    daysLate,
    fullWeeks: full,
    fullMinor: capped(rate * BigInt(full)).toString(),
    partMinor: capped(rate * BigInt(part)).toString(),
    capped: cap !== null && rate * BigInt(part) >= cap,
  };
}

/** A week's penalty in minor units: the rate's share of the base, rounded half up to the smallest unit. */
function rateMinor(p: Pick<WhatIfPenalty, 'ratePercent' | 'baseMinor'>): bigint {
  // The rate in ten-thousandths of a percent, so 0.5% is exact.
  const scaled = BigInt(Math.round(p.ratePercent * 10_000));
  const n = BigInt(p.baseMinor) * scaled;
  const d = 1_000_000n;
  return (n + d / 2n) / d;
}

interface Worked {
  /** The Schedule moved as step 3c moves it, and what it was moved from: what the chances replay. */
  moved: MoveResult;
  input: MoveInput;
  calendar: Calendar;
  dates: Map<string, { start: string; finish: string }>;
  /** Each task's finish at the pace so far, from the likely Schedule of work in sprints or flow; null when a date's likely one is worked out from the pace (`likelyOf`). */
  likely: ReadonlyMap<string, string> | null;
  critical: string[];
  keyId: string | null;
  keyEarliest: string;
  /** There while no work leads to the key date's milestone. */
  unlinked: FinishForecast['unlinked'] | null;
  /** The milestones of the contract that no work leads to, go-live among them. */
  apart: ReadonlySet<string>;
  removed: Set<string>;
  /** Changes that name a record the plan no longer holds. */
  skipped: number[];
}

/**
 * The scenario's Schedule of a project that runs in sprints or continuous flow, laid out as its own Schedule
 * and its finish forecast lay it out (`likelySchedule`): releases from the backlog and the sprints, phases
 * lasting until their releases, and the work after them moving with them.
 */
function workInSprints(plan: WhatIfPlan, agile: AgileEvidence, scenario: MoveInput, cal: { workingWeekdays: number[]; holidays: string[] }, removed: ReadonlySet<string>): Pick<Worked, 'dates' | 'likely' | 'critical' | 'unlinked'> {
  const own = new Map(plan.schedule.tasks.map((t) => [t.id, t]));
  const evidence: ScheduleEvidence = {
    ...plan.schedule,
    calendar: cal,
    tasks: scenario.tasks.map((t): ScheduleTaskEvidence => ({ ...own.get(t.id)!, duration: t.duration, constraintType: t.constraint.type, constraintDate: t.constraint.date ?? null, manualStart: t.start ?? null })),
    links: scenario.links.map((l) => ({ id: l.id, predecessorId: l.predecessorId, successorId: l.successorId, type: l.type, lag: l.lag.value, lagUnit: l.lag.unit })),
  };
  const work = likelySchedule(evidence, { ...agile, items: agile.items.filter((i) => !removed.has(i.id)) }, plan.today, { pace: plan.pace });
  const dates = new Map<string, { start: string; finish: string }>();
  for (const d of work.inSprints) if (d.start && d.finish) dates.set(d.id, { start: d.start, finish: d.finish });
  const likely = work.likely ? new Map(work.likely.tasks.map((t) => [t.id, t])) : null;
  // A team finishing faster than planned brings the likely date before the planned one: the earliest is then the likely one, as the forecast has it.
  for (const t of work.earliest.tasks) {
    const l = likely?.get(t.id);
    dates.set(t.id, l && l.finish < t.finish ? { start: l.start, finish: l.finish } : { start: t.start, finish: t.finish });
  }
  return { dates, likely: likely && new Map([...likely].map(([taskId, t]) => [taskId, t.finish])), critical: work.earliest.criticalPath, unlinked: work.forecast.unlinked ?? null };
}

/** Works out the scenario's Schedule: the copy with every change, moved as step 3c moves it, or laid out in its sprints. */
function workSchedule(plan: WhatIfPlan, changes: readonly WhatIfChange[]): Worked {
  const days = scenarioCalendar(plan, changes);
  const calendar = createCalendar(days);
  const edits = scheduleEdits(plan, changes);
  const removed = deferredBy(changes);
  const input = scenarioInput(plan, edits, removed, calendar);
  const moved = moveUnfinishedWork(input);
  const kept = plan.schedule.tasks.filter((t) => !removed.has(t.id));
  const key = keyTaskOf({ tasks: kept, finishesOn: plan.schedule.finishesOn, goLiveId: plan.schedule.goLiveId }, moved);
  const phases = new Set(kept.map((t) => t.parentId));
  const dated = kept.filter((t) => contractDatesOf({ ...t, summary: phases.has(t.id) }, t.id === key?.id).length > 0).map((t) => t.id);
  const apart = unlinkedAmong(dated, { tasks: kept }, leadingPlanOf({ tasks: kept, links: input.links }, plan.agile ? { ...plan.agile, items: plan.agile.items.filter((i) => !removed.has(i.id)) } : undefined));
  const laid = plan.agile
    ? workInSprints(plan, plan.agile, input, days, removed)
    : {
        dates: new Map(moved.after.tasks.map((t) => [t.id, { start: t.start, finish: t.finish }])),
        likely: null,
        critical: moved.after.criticalPath,
        unlinked: key && apart.has(key.id) ? unlinkedOf({ tasks: kept }, openWorkEnds(moved.after)) : null,
      };
  const last = [...laid.dates.values()].map((d) => d.finish).sort().at(-1);
  return {
    moved,
    input,
    calendar,
    ...laid,
    apart,
    keyId: key?.id ?? null,
    keyEarliest: key ? laid.dates.get(key.id)!.finish : (last ?? moved.after.projectFinish),
    removed,
    skipped: edits.skipped,
  };
}

/** The plan as it is, worked out once and kept by the caller, so each scenario reads against it. */
export type WhatIfBaseline = Worked;

export function workOutPlanAsIs(plan: WhatIfPlan): WhatIfBaseline {
  return workSchedule(plan, []);
}

/**
 * A scenario's result. `asIs` may be passed when the caller has already worked out the plan as it is;
 * the app does, so a drag works out one Schedule, not two. The chances replay the scenario's Schedule
 * once for each of the project's stretch paces: `chances: false` leaves them out (null) where they are
 * not shown, as What if's list does and the app while a control moves.
 */
export function workOutScenario(
  plan: WhatIfPlan,
  changes: readonly WhatIfChange[],
  base: WhatIfBase,
  asIs: WhatIfBaseline = workOutPlanAsIs(plan),
  options: { chances?: boolean } = {},
): WhatIfResult {
  const now = workSchedule(plan, changes);
  const { today } = plan;
  const names = new Map(plan.schedule.tasks.map((t) => [t.id, t.name]));
  const parents = new Set(plan.schedule.tasks.map((t) => t.parentId).filter((p): p is string => p !== null));
  const two = (w: Worked, date: string, taskId: string | null): TwoDates => ({ earliest: date, likely: w.likely ? likelyIn(w.likely, taskId) : likelyOf(date, today, w.calendar, plan.pace) });
  const finishIn = (w: Worked, taskId: string) => w.dates.get(taskId)?.finish ?? null;

  // 1. The key date and the contract's dates, whatever the length of their work.
  const own = now.keyId ? plan.schedule.tasks.find((t) => t.id === now.keyId)! : null;
  // Nothing says when a go-live that no work leads to will be: what a change does to the plan is then read at the end of its open work.
  const alone = own && (now.unlinked || asIs.unlinked) ? own : null;
  // The same of every other milestone of the contract, whose place in the plan is then no day of its own.
  const apart = (taskId: string | null) => taskId !== null && (now.apart.has(taskId) || asIs.apart.has(taskId));
  const workEnd = (w: Worked) => two(w, w.unlinked?.workEnds ?? openWorkEnds(w.moved.after) ?? w.keyEarliest, null);
  const keyDates = alone ? workEnd(now) : two(now, now.keyEarliest, now.keyId);
  const asIsKeyEarliest = now.keyId && asIs.dates.has(now.keyId) ? asIs.dates.get(now.keyId)!.finish : asIs.keyEarliest;
  const keyAsIs = alone ? workEnd(asIs) : two(asIs, asIsKeyEarliest, now.keyId);
  const pick = (d: TwoDates) => (base === 'pace' ? d.likely : d.earliest);
  const headDate = pick(keyDates);
  const headAsIs = pick(keyAsIs);
  const headline = headDate && headAsIs ? { date: headDate, asIs: headAsIs } : null;

  // The chances: the project's own stretches, the past a scenario does not change, each replayed on the scenario's Schedule.
  const chances =
    options.chances !== false && !alone && plan.chances && plan.chances.case !== 'none'
      ? { now: chancesReplayed(plan.chances, now.keyEarliest, (pace) => replayFinish(now.moved, now.input, now.keyId, pace)), asIs: plan.chances }
      : null;

  const milestones: WhatIfMilestone[] = plan.schedule.tasks
    .flatMap((t) => {
      const [first, second] = contractDatesOf({ ...t, summary: parents.has(t.id) }, t.id === now.keyId);
      if (!first || now.removed.has(t.id) || t.id === alone?.id) return [];
      return [
        {
          taskId: t.id,
          name: t.name,
          deadline: first.date,
          source: first.source,
          other: second ?? null,
          owedToParty: t.owedToParty,
          done: t.status === 'done',
          doneOn: t.status === 'done' ? (t.finishedOn ?? null) : null,
          ...(isDelivered(t) ? { deliveredOn: t.deliveredOn! } : {}),
          ...(apart(t.id) ? { unlinked: true as const } : {}),
          dates: two(now, finishIn(now, t.id)!, t.id),
          asIs: two(asIs, finishIn(asIs, t.id)!, t.id),
        },
      ];
    })
    .sort((a, b) => a.deadline.localeCompare(b.deadline) || a.name.localeCompare(b.name));

  // 2. Commitments: assigned, unfinished leaf tasks, but what is delivered and waits for its party, which no change makes late; due as every page has them due: the earlier of the contract's dates, else
  // their baseline's finish, else the day the plan itself gives them, never the day unfinished work would move to.
  const planned = new Map(asIs.moved.before.tasks.map((t) => [t.id, t.finish]));
  const inFlow = new Set(plan.agile?.cadence === 'flow' ? plan.agile.items.map((i) => i.id) : []);
  const inSprint = new Set(plan.agile?.items.flatMap((i) => (i.sprintId ? [i.id] : [])));
  const commitments = plan.schedule.tasks
    .filter((t) => !parents.has(t.id) && !apart(t.id) && t.status !== 'done' && !isDelivered(t) && (plan.people[t.id]?.owners.length ?? 0) > 0 && asIs.dates.has(t.id))
    .flatMap((t): (WhatIfCommitment & { removed: boolean })[] => {
      const asIsFinish = finishIn(asIs, t.id)!;
      const { due } = dueDateOf({
        deadline: t.deadline,
        altDeadline: t.altDeadline,
        baselineFinish: plan.schedule.baseline?.tasks[t.id]?.finish ?? null,
        finish: planned.get(t.id) ?? asIsFinish,
        inSprint: inSprint.has(t.id),
        inProgressSince: inFlow.has(t.id) && t.status === 'in_progress' ? today : null,
      });
      if (due === null) return [];
      const [, second] = deadlinesOf({ deadline: t.deadline, altDeadline: t.altDeadline ? { date: t.altDeadline, source: null } : null });
      return [{
        taskId: t.id,
        name: t.name,
        owners: [...(plan.people[t.id]?.owners ?? [])],
        owedTo: plan.people[t.id]?.owedTo ?? null,
        due,
        otherDue: second?.date ?? null,
        finish: finishIn(now, t.id) ?? asIsFinish,
        asIsFinish,
        removed: now.removed.has(t.id),
      }];
    });
  const byOwed = (a: WhatIfCommitment, b: WhatIfCommitment) => (a.owedTo ? 0 : 1) - (b.owedTo ? 0 : 1) || a.due.localeCompare(b.due) || a.name.localeCompare(b.name);
  const strip = ({ removed: _removed, ...c }: WhatIfCommitment & { removed: boolean }): WhatIfCommitment => c;
  const late = commitments.filter((c) => !c.removed && c.finish > c.due).sort(byOwed).map(strip);
  const backOnDates = commitments.filter((c) => !c.removed && c.asIsFinish > c.due && c.finish <= c.due).sort(byOwed).map(strip);
  const asIsLate = commitments.filter((c) => c.asIsFinish > c.due).length;
  const commitmentDates = commitments.filter((c) => !c.removed).map((c): CommitmentDates => ({ taskId: c.taskId, name: c.name, due: c.due, dates: two(now, c.finish, c.taskId), asIs: two(asIs, c.asIsFinish, c.taskId) }));

  // 3. Money: instalments whose milestone moves, typed costs, and the delay penalty.
  const dueOf = (w: Worked, d: TwoDates): TwoDates | null => {
    const period = plan.payPeriod;
    if (!period) return null;
    const at = (on: string) => (period.unit === 'calendar_days' ? addCalendarDays(on, period.days) : w.calendar.addWorkdays(on, period.days));
    return { earliest: at(d.earliest), likely: d.likely ? at(d.likely) : null };
  };
  const payments = plan.payments
    .filter((p) => !apart(p.taskId) && now.dates.has(p.taskId) && asIs.dates.has(p.taskId))
    .map((p) => {
      const on = two(now, finishIn(now, p.taskId)!, p.taskId);
      const was = two(asIs, finishIn(asIs, p.taskId)!, p.taskId);
      return { id: p.id, label: p.label, clause: p.clause, amountMinor: p.amountMinor, milestone: names.get(p.taskId) ?? '', on, asIs: was, dueOn: dueOf(now, on), asIsDueOn: dueOf(asIs, was) };
    })
    .filter((p) => p.on.earliest !== p.asIs.earliest || p.on.likely !== p.asIs.likely);
  const lineNames = new Map(plan.lines.map((l) => [l.id, l.name]));
  const costs = changes
    .filter((c): c is Extract<WhatIfChange, { kind: 'cost' }> => c.kind === 'cost' && lineNames.has(c.lineId))
    .map((c) => ({ lineId: c.lineId, name: lineNames.get(c.lineId)!, amountMinor: c.amountMinor }));
  const forecastMinor = plan.money?.forecastMinor ?? null;
  const extra = costs.reduce((n, c) => n + BigInt(c.amountMinor), 0n);
  const withCostsMinor = forecastMinor === null ? null : (BigInt(forecastMinor) + extra).toString();

  // A payment on a milestone that no work leads to, and a penalty counted from it, are left out: neither its day nor any delay is known.
  const waits = plan.payments.filter((p) => apart(p.taskId)).map((p) => p.label);
  const counted = plan.penalties.filter((p) => !apart(p.anchorTaskId));
  const unread = plan.unread && {
    ...plan.unread,
    instalments: [...plan.unread.instalments, ...waits],
    penalties: plan.penalties.length > 0 && counted.length === 0 ? ('unlinked' as const) : plan.unread.penalties,
  };

  const penalties: WhatIfPenaltyResult[] = counted.map((p) => {
    const anchor = p.anchorTaskId ? plan.schedule.tasks.find((t) => t.id === p.anchorTaskId && t.deadline) : undefined;
    // The contract counts its penalty from its own date, a day off or not, and never from the working day before it.
    const deadline = anchor && (plan.off?.[anchor.id]?.on ?? countedDeadline(anchor)!);
    const movesOne = p.milestoneIds.some((m) => finishIn(now, m) !== finishIn(asIs, m));
    const read = (w: Worked) => {
      if (!anchor) return { earliest: null, likely: null };
      // How late a milestone was is a fact once it is delivered or done, which no change and no pace moves.
      const landedOn = anchor.status === 'done' ? anchor.finishedOn : anchor.deliveredOn;
      const d = landedOn ? { earliest: landedOn, likely: landedOn } : two(w, finishIn(w, anchor.id) ?? w.keyEarliest, anchor.id);
      return { earliest: penaltyAt(p, deadline!, d.earliest), likely: penaltyAt(p, deadline!, d.likely) };
    };
    return {
      penaltyId: p.id,
      rateMinor: rateMinor(p).toString(),
      capMinor: p.capMinor,
      rateClause: p.rateClause,
      capClause: p.capClause,
      anchor: anchor ? { taskId: anchor.id, name: anchor.name, deadline: deadline! } : null,
      ask: !anchor && movesOne,
      readings: read(now),
      asIs: read(asIs),
    };
  });

  // 4. What else moves.
  const asIsCritical = new Set(asIs.critical);
  const nowCritical = new Set(now.critical);
  const named = (taskId: string) => ({ taskId, name: names.get(taskId) ?? '' });
  // A task that is done holds nothing any more, whatever its days say.
  const left = new Set(plan.schedule.tasks.filter((t) => t.percentComplete < 100 && !parents.has(t.id)).map((t) => t.id));
  const startIn = (w: Worked, taskId: string) => w.dates.get(taskId)?.start ?? null;
  const registers = [
    ...plan.dependencies.map((d) => ({ id: d.id, title: d.title, kind: 'dependency' as const, date: d.neededBy, taskId: d.taskId })),
    ...plan.assumptions.map((a) => ({ id: a.id, title: a.title, kind: 'assumption' as const, date: a.verifyBy, taskId: a.taskId })),
  ]
    .filter((r) => r.taskId && startIn(now, r.taskId) && startIn(asIs, r.taskId) && startIn(now, r.taskId) !== startIn(asIs, r.taskId))
    .map((r) => ({ id: r.id, title: r.title, kind: r.kind, date: r.date, taskName: names.get(r.taskId!) ?? '', start: startIn(now, r.taskId!)!, asIsStart: startIn(asIs, r.taskId!)! }));
  const dutyOn = (w: Worked, d: WhatIfPlan['duties'][number]): string | null => {
    const at = d.from === 'start' ? startIn(w, d.taskId) : finishIn(w, d.taskId);
    if (!at) return null;
    const n = d.direction === 'before' ? -d.days : d.days;
    return d.unit === 'calendar_days' ? addCalendarDays(at, n) : w.calendar.addWorkdays(at, n);
  };
  const duties = plan.duties
    .filter((d) => !apart(d.taskId))
    .map((d) => ({ id: d.id, label: d.label, clause: d.clause, on: dutyOn(now, d), asIsOn: dutyOn(asIs, d) }))
    .filter((d): d is { id: string; label: string; clause: string | null; on: string; asIsOn: string } => !!d.on && !!d.asIsOn && d.on !== d.asIsOn);

  const leafTasks = plan.schedule.tasks
    .filter((t) => !parents.has(t.id) && asIs.dates.has(t.id))
    .map((t) => {
      const a = asIs.dates.get(t.id)!;
      const n = now.dates.get(t.id) ?? a;
      return { taskId: t.id, name: t.name, start: n.start, finish: n.finish, asIsStart: a.start, asIsFinish: a.finish, deadline: countedDeadline(t) };
    });

  return {
    today,
    base,
    key: alone
      ? { taskId: null, name: null, contract: null, source: null, dates: keyDates, asIs: keyAsIs, unlinked: { ...(now.unlinked ?? asIs.unlinked)!, taskId: alone.id, name: alone.name, contract: countedDeadline(alone)!, source: alone.deadlineSource } }
      : { taskId: own?.id ?? null, name: own?.name ?? null, contract: (own && countedDeadline(own)) ?? plan.schedule.finishesOn, source: own?.deadlineSource ?? null, dates: keyDates, asIs: keyAsIs },
    chances,
    headline,
    milestones,
    commitments: { late, backOnDates, asIsLate, dates: commitmentDates },
    money: { payments, costs, forecastMinor, withCostsMinor, penalties, unread },
    moves: {
      // Which work holds go-live is told of two plans whose work both leads there.
      critical: {
        added: now.critical.filter((t) => !alone && left.has(t) && !asIsCritical.has(t)).map(named),
        removed: asIs.critical.filter((t) => !alone && left.has(t) && !nowCritical.has(t) && !now.removed.has(t)).map(named),
      },
      registers,
      duties,
    },
    tasks: leafTasks,
    skipped: now.skipped,
  };
}

/**
 * What a comparison's sentence names, in facts (section 6.6): the scenario that finishes the key date
 * first, and the one that keeps the most commitments on their dates. Ties name the first in the
 * order given. Never a ranking and never a pick.
 */
export function compareFacts(results: readonly { id: string; result: WhatIfResult }[]): { first: { id: string; date: string } | null; keepsMost: { id: string; late: number } | null } {
  let first: { id: string; date: string } | null = null;
  let keepsMost: { id: string; late: number } | null = null;
  for (const { id: rid, result } of results) {
    // With no work that leads to go-live, its date is the end of the work, which is no sooner a go-live.
    const date = result.key.unlinked ? null : (result.headline?.date ?? null);
    if (date && (!first || date < first.date)) first = { id: rid, date };
    const late = result.commitments.late.length;
    if (!keepsMost || late < keepsMost.late) keepsMost = { id: rid, late };
  }
  return { first, keepsMost };
}
