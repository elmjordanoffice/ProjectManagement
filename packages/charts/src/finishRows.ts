/**
 * The portfolio's visual, finish against the contract date «الانتهاء مقابل موعد العقد»
 * (docs/closure-and-portfolio.md section 6.2; docs/design-system.md section 14.4): one row per project,
 * worst first.
 *
 * On a tablet and a desktop the rows share one time axis, with today marked. Each row draws its
 * contract date as a 1.5 `ink-muted` tick and its likely finish as an ink dot; the stretch between them
 * is red when the likely date is after the contract date, and a thin `ink-muted` line when it is before.
 * A project whose key date's milestone is done draws a diamond at the day it was done, red past its
 * contract date. A project with no likely finish draws its tick alone. Months are named under the rows.
 *
 * On a phone there is no shared axis: each card draws a short bar from its contract date to its likely
 * finish, on a scale of days from the contract date shared by every card, so a bar's length says how far
 * the finish falls from its contract date and can be compared from card to card. Red past it.
 *
 * Time runs right to left in Arabic.
 */
import { monthGridlines, trackX, type MonthTick } from './milestones';
import { round } from './geometry';
import type { Dir } from './sizes';
import { dayNumber, isoOfDay } from './time';

export interface FinishRowInput {
  id: string;
  contract: string | null;
  likely: string | null;
  /** The day the milestone carrying the contract date was done; drawn in place of the likely finish. */
  doneOn: string | null;
}

/** Where the finish falls against the contract date; `unknown` with no contract date or no finish to place. */
export type FinishState = 'before' | 'on' | 'after' | 'unknown';

export interface FinishRowLayout {
  id: string;
  /** The contract date's tick, physical x; null with no contract date. */
  contract: number | null;
  /** The likely finish's dot, or the done day's diamond; null with neither. */
  mark: { x: number; kind: 'likely' | 'done' } | null;
  /** From the contract date to the mark: red when after, a thin muted line when before. */
  stretch: { x: number; width: number; after: boolean } | null;
  state: FinishState;
}

export interface FinishRowsLayout {
  width: number;
  dir: Dir;
  from: number;
  to: number;
  inset: number;
  today: number;
  rows: FinishRowLayout[];
  /** Month starts, thinned so their names never crowd, each with its name's box where it fits. */
  ticks: MonthTick[];
}

/** Room at either end of the axis, so a dot or a diamond there is whole. */
const INSET = 10;

function span(a: number, b: number): { x: number; width: number } {
  return { x: round(Math.min(a, b)), width: round(Math.abs(b - a)) };
}

/**
 * The date a row places, and where it falls against its contract date: once done, the day it was done, whatever its
 * likely date says, as the status rule reads a finished project (E132; packages/domain `portfolioFinish`).
 */
function finishOf(r: FinishRowInput): { at: string | null; kind: 'likely' | 'done'; state: FinishState } {
  const at = r.doneOn ?? r.likely;
  const kind = r.doneOn ? 'done' : 'likely';
  if (!at || !r.contract) return { at, kind, state: 'unknown' };
  return { at, kind, state: at === r.contract ? 'on' : at < r.contract ? 'before' : 'after' };
}

/** The rows on one time axis shared by every row, today marked. */
export function layoutFinishRows({
  rows,
  today,
  width,
  dir = 'ltr',
  minTickGap = 56,
  monthWidth,
}: {
  rows: readonly FinishRowInput[];
  today: string;
  width: number;
  dir?: Dir;
  minTickGap?: number;
  monthWidth?: (day: number, withYear: boolean) => number;
}): FinishRowsLayout {
  const days = [today, ...rows.flatMap((r) => [r.contract, r.doneOn ?? r.likely])].filter((d): d is string => !!d).map(dayNumber);
  const from = Math.min(...days);
  const to = Math.max(...days);
  const axis = { width, dir, from, to, inset: INSET };
  const at = (iso: string) => trackX(axis, iso);
  const placed = rows.map((r): FinishRowLayout => {
    const f = finishOf(r);
    const contract = r.contract ? at(r.contract) : null;
    const mark = f.at ? { x: at(f.at), kind: f.kind } : null;
    const stretch = contract !== null && mark && f.state !== 'on' ? { ...span(contract, mark.x), after: f.state === 'after' } : null;
    return { id: r.id, contract, mark, stretch, state: f.state };
  });
  return {
    width,
    dir,
    from,
    to,
    inset: INSET,
    today: at(today),
    rows: placed,
    ticks: monthGridlines({ from, to, scale: (day) => trackX(axis, isoOfDay(day)), width, dir, minGap: minTickGap, monthWidth, years: true }),
  };
}

export interface FinishBarLayout {
  id: string;
  /** The contract date's tick, physical x, at the same place on every card. */
  contract: number;
  /** The bar from the contract date to the finish; null with no finish or no contract date to place it against. */
  bar: { x: number; width: number; after: boolean } | null;
  /** The finish's mark at the bar's far end. */
  mark: { x: number; kind: 'likely' | 'done' } | null;
  state: FinishState;
}

/**
 * The phone's short bars: each card's contract date at the same place, its bar running by the days from
 * the contract date to its finish, on one scale for every card, before it toward the reading start and
 * after it toward the end. A bar never shrinks below `minBar`, so a finish a day from its contract date
 * still shows.
 */
export function layoutFinishBars({ rows, width, dir = 'ltr', minBar = 8 }: { rows: readonly FinishRowInput[]; width: number; dir?: Dir; minBar?: number }): FinishBarLayout[] {
  const diffs = rows.map((r) => {
    const f = finishOf(r);
    return f.at && r.contract ? dayNumber(f.at) - dayNumber(r.contract) : null;
  });
  const before = Math.max(0, ...diffs.map((d) => (d !== null && d < 0 ? -d : 0)));
  const after = Math.max(0, ...diffs.map((d) => (d !== null && d > 0 ? d : 0)));
  const span_ = Math.max(1, before + after);
  const inner = Math.max(0, width - 2 * INSET);
  // The contract date sits where the days before it end; with none before, at the reading start.
  const along = (days: number) => INSET + (inner * (before + days)) / span_;
  const x = (logical: number) => round(dir === 'rtl' ? width - logical : logical);
  const contractAlong = before + after === 0 ? INSET : along(0);
  return rows.map((r, i): FinishBarLayout => {
    const f = finishOf(r);
    const d = diffs[i];
    if (d === null || d === undefined || !f.at) return { id: r.id, contract: x(contractAlong), bar: null, mark: null, state: f.state };
    let end = along(d);
    if (Math.abs(end - contractAlong) < minBar && d !== 0) end = contractAlong + Math.sign(d) * minBar;
    const a = x(contractAlong);
    const b = x(end);
    return {
      id: r.id,
      contract: a,
      bar: d === 0 ? null : { ...span(a, b), after: d > 0 },
      mark: { x: b, kind: f.kind },
      state: f.state,
    };
  });
}
