/**
 * The time machine's key date (docs/foresight.md sections 6.3 and 6.6; docs/design-system.md section
 * 14.4, drawn as the finish forecast draws it): one row per option, the plan as it is first, on one
 * time axis with today marked and the contract date as a reference line through every row. Each row is
 * a band from its date if the rest goes to plan to its date at the pace so far, with 1 px muted edges,
 * and the later date an ink dot; the part of the band past the contract date is amber, and red with the
 * dot when the dot itself is past it. Without a date at the pace so far, the earlier date alone, as a
 * hollow dot. Today and the contract date are labelled above the rows, each in the first row of labels
 * where it overlaps nothing; months are named under them. Time runs right to left in Arabic.
 */
import { monthGridlines, packLabels, trackX, type MonthTick, type PlacedLabel } from './milestones';
import { labelRoom, round } from './geometry';
import type { ForecastState } from './forecast';
import { type Dir } from './sizes';
import { dayNumber, isoOfDay } from './time';

export interface KeyDateRowInput {
  id: string;
  /** If the rest goes to plan. */
  earliest: string;
  /** At the pace so far; null when it gives no date yet. */
  likely: string | null;
}

export interface KeyDateRowLayout {
  id: string;
  earliest: number;
  likely: number | null;
  /** From the earliest to the likely date, physical start and width; null without a likely date. */
  band: { x: number; width: number } | null;
  /** The part of the band past the contract date: amber, or red when the likely date is past it. */
  past: { x: number; width: number; red: boolean } | null;
  /** Where the row's dot falls against the contract date: its likely date's, else its earliest's. */
  state: ForecastState;
}

export interface KeyDatesLayout {
  width: number;
  dir: Dir;
  from: number;
  to: number;
  inset: number;
  today: { x: number; label: PlacedLabel | null };
  contract: { x: number; label: PlacedLabel | null } | null;
  rows: KeyDateRowLayout[];
  /** Rows of labels above the bands: today and the contract date. */
  topRows: number;
  /** Month starts, thinned so their names never crowd, each with its name's box where it fits. */
  ticks: MonthTick[];
}

/** Room at either end of the axis, so a dot there is whole. */
const INSET = 8;

function span(a: number, b: number): { x: number; width: number } {
  return { x: round(Math.min(a, b)), width: round(Math.abs(b - a)) };
}

export function layoutKeyDates({
  rows,
  today,
  contract,
  width,
  dir = 'ltr',
  labelWidths = {},
  minTickGap = 56,
  monthWidth,
}: {
  rows: readonly KeyDateRowInput[];
  today: string;
  contract: string | null;
  width: number;
  dir?: Dir;
  /** How wide today's and the contract date's labels are, by their estimate; a label with no width is not placed. */
  labelWidths?: { today?: number; contract?: number };
  minTickGap?: number;
  monthWidth?: (day: number) => number;
}): KeyDatesLayout {
  const days = [today, contract, ...rows.flatMap((r) => [r.earliest, r.likely])].filter((d): d is string => !!d).map(dayNumber);
  const from = Math.min(...days);
  const to = Math.max(...days);
  const axis = { width, dir, from, to, inset: INSET };
  const at = (iso: string) => trackX(axis, iso);
  const contractDay = contract ? dayNumber(contract) : null;
  const placed = rows.map((r): KeyDateRowLayout => {
    const end = r.likely ?? r.earliest;
    const d = contractDay === null ? null : dayNumber(end) - contractDay;
    const state: ForecastState = d === null ? 'unknown' : d < 0 ? 'before' : d === 0 ? 'on' : 'after';
    const band = r.likely ? span(at(r.earliest), at(r.likely)) : null;
    let past: KeyDateRowLayout['past'] = null;
    if (band && r.likely && contractDay !== null && dayNumber(r.likely) > contractDay) {
      const startDay = Math.max(dayNumber(r.earliest), contractDay);
      past = { ...span(at(isoOfDay(startDay)), at(r.likely)), red: state === 'after' };
    }
    return { id: r.id, earliest: at(r.earliest), likely: r.likely ? at(r.likely) : null, band, past, state };
  });
  const xToday = at(today);
  const xContract = contract ? at(contract) : null;
  const room = (n: number | undefined) => (n === undefined ? undefined : labelRoom(n));
  const w = { today: room(labelWidths.today), contract: room(labelWidths.contract) };
  const top = packLabels(
    [...(xContract !== null && w.contract ? [{ id: 'contract', center: xContract, width: w.contract }] : []), ...(w.today ? [{ id: 'today', center: xToday, width: w.today }] : [])],
    width,
    2,
  );
  const topRows = [...top.values()].reduce((n, l) => (l ? Math.max(n, l.row + 1) : n), 0);
  return {
    width,
    dir,
    from,
    to,
    inset: INSET,
    today: { x: xToday, label: top.get('today') ?? null },
    contract: xContract === null ? null : { x: xContract, label: top.get('contract') ?? null },
    rows: placed,
    topRows,
    ticks: monthGridlines({ from, to, scale: (day) => trackX(axis, isoOfDay(day)), width, dir, minGap: minTickGap, monthWidth }),
  };
}
