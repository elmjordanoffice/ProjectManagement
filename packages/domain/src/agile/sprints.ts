/**
 * Sprints (docs/delivery-and-agile.md section 7; decision E50): fixed time boxes of one to four weeks,
 * at most one active at a time, never overlapping. A sprint starts on the first working day of a week
 * and ends on the last working day of its last week (`laySprints`). This module says which sprint is
 * current and which is next, guides planning against the last three sprints, and prepares the close,
 * which moves each unfinished item to the next sprint unless the team lead sends it back.
 */
import { laySprints, weekStartOnOrAfter, type Calendar, type SprintDates, type SprintState } from '@almodeer/schedule';
import { addCalendarDays } from '../workCalendar';
import { amountOf, countUnit, oneDecimal, tally, wholeOf, type ColumnCategory, type CountUnit, type EstimateMode, type SprintTotals } from './model';

/** The limits on a sprint's words (section 7). */
export const SPRINT_LIMITS = { name: 80, goal: 300, cancelReason: 500 } as const;

/** A sprint's row, as the agile modules read it. */
export interface SprintRow {
  id: string;
  /** Its number in the project: "Sprint 4". */
  number: number;
  startsOn: string;
  endsOn: string;
  state: SprintState;
  /** The phase that runs in sprints it sits in, on a Mixed project. */
  phaseId: string | null;
  /** What it held when it started and what was done at its close, as `app.start_sprint` and `app.close_sprint` record them. */
  planned: SprintTotals | null;
  done: SprintTotals | null;
}

const byStart = <T extends { startsOn: string; number: number }>(a: T, b: T) => a.startsOn.localeCompare(b.startsOn) || a.number - b.number;

/** The active sprint, if any (one at most, decision E50). */
export function activeSprint<T extends Pick<SprintRow, 'state'>>(sprints: readonly T[]): T | null {
  return sprints.find((s) => s.state === 'active') ?? null;
}

/**
 * The next sprint: the first planned sprint after the active one, or the first planned sprint when
 * none is active. Planning it is offered from the day before the current one ends (section 7.2).
 */
export function nextSprint<T extends Pick<SprintRow, 'state' | 'startsOn' | 'endsOn' | 'number'>>(sprints: readonly T[]): T | null {
  const active = activeSprint(sprints);
  return [...sprints].sort(byStart).find((s) => s.state === 'planned' && (!active || s.startsOn > active.endsOn)) ?? null;
}

/** The closed sprints, the latest last. */
export function closedSprints<T extends Pick<SprintRow, 'state' | 'startsOn' | 'number'>>(sprints: readonly T[]): T[] {
  return [...sprints].filter((s) => s.state === 'closed').sort(byStart);
}

/**
 * The sprints still to come, in order, `count` of them: the planned sprints after the active one,
 * then sprints laid out back to back at the project's sprint length on its calendar, from the week
 * after the last sprint (or after today, when the last sprint ended before it). The release forecast
 * counts from the first of these (section 12.3, step 4).
 */
export function sprintsAhead(sprints: readonly Pick<SprintRow, 'state' | 'startsOn' | 'endsOn' | 'number'>[], count: number, weeks: number, today: string, calendar: Calendar): SprintDates[] {
  const active = activeSprint(sprints);
  const planned = [...sprints].sort(byStart).filter((s) => s.state === 'planned' && (!active || s.startsOn > active.endsOn));
  const out: SprintDates[] = planned.slice(0, count).map((s) => ({ startsOn: s.startsOn, endsOn: s.endsOn }));
  if (out.length < count) {
    const last = [...sprints].filter((s) => s.state !== 'cancelled').map((s) => s.endsOn).sort().at(-1) ?? null;
    const after = last && last >= today ? addCalendarDays(last, 1) : today;
    out.push(...laySprints(weekStartOnOrAfter(after, calendar), count - out.length, weeks, calendar));
  }
  return out;
}

/** Working days from today to a sprint's last day, both counted: "with 2 working days to go" on the day before the last. */
export function workingDaysToGo(today: string, endsOn: string, calendar: Calendar): number {
  if (today > endsOn) return 0;
  const from = calendar.isWorkday(today) ? today : calendar.nextWorkday(today);
  return from > endsOn ? 0 : calendar.workdaysBetween(from, endsOn) + 1;
}

/** An item as planning and the close read it. */
export interface SprintItem {
  id: string;
  estimateTenths: number | null;
  category: ColumnCategory;
}

/**
 * The planning guide (section 7.2): what is chosen against the last three sprints. Velocity guides the
 * team and never limits it: planning more than the best of the last three is said in words, and
 * starting the sprint is never refused.
 */
export interface PlanningGuide {
  unit: CountUnit;
  /** What is chosen so far, in the unit. */
  chosen: number;
  /** Items chosen with no estimate. */
  unestimated: number;
  /** The average and the best of the last three closed sprints, in the same unit; null before three have closed or when they were counted in the other unit. */
  average: number | null;
  best: number | null;
  /** "More than any of the last three sprints finished." */
  moreThanBest: boolean;
}

export function planningGuide(chosen: readonly SprintItem[], lastThree: readonly SprintTotals[], mode: EstimateMode): PlanningGuide {
  const unit = countUnit(chosen, mode);
  const done = lastThree.length === 3 ? lastThree.map((t) => (unit === 'items' ? t.items : t.pointsTenths)) : [];
  const known = done.length === 3 && done.every((d): d is number => d !== null);
  const whole = wholeOf(chosen, unit);
  const best = known ? Math.max(...(done as number[])) : null;
  return {
    unit,
    chosen: amountOf(whole, unit),
    unestimated: chosen.filter((i) => i.estimateTenths === null).length,
    average: known ? oneDecimal(amountOf((done as number[]).reduce((a, b) => a + b, 0), unit) / 3) : null,
    best: best === null ? null : amountOf(best, unit),
    moreThanBest: best !== null && whole > best,
  };
}

/** What may come over from the sprint that runs when it closes: its unfinished items, in points when each has an estimate. */
export interface ComingOver {
  /** The running sprint's number. */
  from: number;
  items: number;
  unit: CountUnit;
  amount: number;
}

export function comingOver(running: { number: number; items: readonly SprintItem[] } | null, mode: EstimateMode): ComingOver | null {
  const left = running?.items.filter((i) => i.category !== 'done') ?? [];
  if (!running || left.length === 0) return null;
  const { unit, amount } = tally(left, mode);
  return { from: running.number, items: left.length, unit, amount };
}

/**
 * What a release still waits for, in two counts that are never added together: items not finished, and
 * items finished that the product owner has not accepted.
 */
export interface ReleaseLeft {
  notDone: number;
  waiting: number;
}

export function releaseLeft(items: readonly { done: boolean; accepted: boolean }[]): ReleaseLeft {
  return { notDone: items.filter((i) => !i.done).length, waiting: items.filter((i) => i.done && !i.accepted).length };
}

/**
 * The backlog's first items up to the last three sprints' average, in order: what planning offers as
 * chosen, and what the planning moment checks (section 11.1). An item with no estimate adds nothing
 * to the sum and is listed among the first; `filled` says the estimated ones reach the average.
 */
export function firstItemsUpTo<T extends { estimateTenths: number | null }>(ordered: readonly T[], averageTenths: number): { items: T[]; unestimated: number; filled: boolean } {
  const items: T[] = [];
  let sum = 0;
  for (const item of ordered) {
    if (sum >= averageTenths) break;
    items.push(item);
    sum += item.estimateTenths ?? 0;
  }
  return { items, unestimated: items.filter((i) => i.estimateTenths === null).length, filled: sum >= averageTenths };
}

/** Where each unfinished item goes when a sprint closes (D7): the next sprint, or back to the backlog. */
export type CloseChoice = 'next' | 'backlog';

export interface CloseSheet {
  /** Each unfinished item with its choice prepared: the next sprint when there is one, otherwise the backlog. */
  unfinished: { itemId: string; choice: CloseChoice }[];
  /** Done items the product owner has neither accepted nor returned: listed, and they stay done. */
  waitingForAnswer: string[];
  /** The sprint the unfinished items go to, if one is planned. */
  nextSprintId: string | null;
  /** What closing records: the points or items done, and what the sprint held. */
  done: SprintTotals;
  held: SprintTotals;
  /** A sprint closes on or after its last day. */
  canClose: boolean;
}

/** The close sheet, prepared so one tap closes the sprint (section 7.3). */
export function closeSheet(sprint: Pick<SprintRow, 'endsOn'>, items: readonly (SprintItem & { answered: boolean })[], next: Pick<SprintRow, 'id'> | null, today: string): CloseSheet {
  const done = items.filter((i) => i.category === 'done');
  const totals = (list: readonly SprintItem[]): SprintTotals => ({ pointsTenths: list.every((i) => i.estimateTenths !== null) ? wholeOf(list, 'points') : null, items: list.length });
  return {
    unfinished: items.filter((i) => i.category !== 'done').map((i) => ({ itemId: i.id, choice: next ? 'next' : 'backlog' })),
    waitingForAnswer: done.filter((i) => !i.answered).map((i) => i.id),
    nextSprintId: next?.id ?? null,
    done: totals(done),
    held: totals(items),
    canClose: today >= sprint.endsOn,
  };
}

/** The day after a sprint's last day on which, still open, it shows on the team lead's Today as "Close Sprint {n}" (section 7.3). */
export function closeOverdueFrom(sprint: Pick<SprintRow, 'endsOn'>, calendar: Calendar): string {
  return calendar.nextWorkday(sprint.endsOn);
}

/** A sprint's state as the Schedule's sprint lane draws it (section 17.1). */
export function laneStyle(state: SprintState): 'link' | 'ink' | 'inkMuted' | null {
  return state === 'active' ? 'link' : state === 'closed' ? 'ink' : state === 'planned' ? 'inkMuted' : null;
}
