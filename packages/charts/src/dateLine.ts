/**
 * Date lines (docs/design-system.md section 14.4, register visuals): the decision log's "decide by"
 * and look-back dates, Run → Decisions, and the change log's requests still being assessed, on one
 * time axis with today marked. Decided items are filled ink dots, open ones ink rings; a date passed
 * with the item still open is red, with "Late". Dots on the same or nearby days stack into rows, so
 * every dot stays a whole target. Time runs right to left in Arabic.
 */
import { round } from './geometry';
import { MARK, type Dir } from './sizes';
import { dayNumber, monthStarts } from './time';

export interface DateMarkInput {
  id: string;
  /** ISO date. */
  on: string;
  /** Filled when done or decided; a ring while open. */
  filled: boolean;
  /** Passed with the item still open: red, with "Late". */
  late: boolean;
}

export interface PlacedDateMark extends DateMarkInput {
  /** Physical centre, mirrored for right to left. */
  x: number;
  row: number;
}

export interface DateLineLayout {
  width: number;
  from: number;
  to: number;
  inset: number;
  marks: PlacedDateMark[];
  rows: number;
  today: { x: number };
  /** Month starts, thinned so their labels never crowd. */
  ticks: { day: number; x: number }[];
}

/** The size of a dot on a line (section 14.2). */
export const DATE_DOT = 8;

export function layoutDateLine({
  marks,
  today,
  width,
  dir = 'ltr',
  target = MARK.minTarget,
  tickWidth = 40,
}: {
  marks: readonly DateMarkInput[];
  today: string;
  width: number;
  dir?: Dir;
  /** The width a dot's target takes, so two dots closer than that share no row. */
  target?: number;
  /** How wide a month label is, so ticks are thinned to fit. */
  tickWidth?: number;
}): DateLineLayout {
  const days = [...marks.map((m) => dayNumber(m.on)), dayNumber(today)];
  // A little room either side of the first and last dates, at least a week, so dots never sit on the edge.
  const span = Math.max(...days) - Math.min(...days);
  const pad = Math.max(7, Math.round(span * 0.08));
  const from = Math.min(...days) - pad;
  const to = Math.max(...days) + pad;
  const inset = target / 2;
  const usable = Math.max(1, width - inset * 2);
  const at = (day: number) => {
    const fromStart = inset + ((day - from) / Math.max(1, to - from)) * usable;
    return round(dir === 'rtl' ? width - fromStart : fromStart);
  };
  const sorted = [...marks].sort((a, b) => (a.on < b.on ? -1 : a.on > b.on ? 1 : a.id < b.id ? -1 : 1));
  // Each row remembers where its last dot ends, measured from the reading start.
  const rowEnds: number[] = [];
  const placed = sorted.map((m): PlacedDateMark => {
    const x = at(dayNumber(m.on));
    const fromStart = dir === 'rtl' ? width - x : x;
    let row = rowEnds.findIndex((end) => fromStart - target / 2 >= end);
    if (row < 0) {
      row = rowEnds.length;
      rowEnds.push(0);
    }
    rowEnds[row] = fromStart + target / 2;
    return { ...m, x, row };
  });
  const ticks: { day: number; x: number }[] = [];
  let lastEnd = -Infinity;
  for (const day of monthStarts(from, to)) {
    const x = at(day);
    const fromStart = dir === 'rtl' ? width - x : x;
    if (fromStart - lastEnd < tickWidth) continue;
    ticks.push({ day, x });
    lastEnd = fromStart;
  }
  return { width, from, to, inset, marks: placed, rows: Math.max(1, rowEnds.length), today: { x: at(dayNumber(today)) }, ticks };
}
