/**
 * Dates as dots on a time axis (docs/design-system.md section 14.4): the date line of the assumption
 * log's verify-by dates and of lessons, and the lanes of the communication plan, one row per
 * audience over the next eight weeks. Time runs in the reading direction and today is marked. Dots
 * that would touch are stacked, so none hides another.
 */
import { dayNumber, isoOfDay, monthStarts } from './time';
import { round } from './geometry';
import type { Dir } from './sizes';

/** A dot is 8 across (section 14.2). */
export const DOT = 8;

export interface DateMark {
  id: string;
  /** ISO date. */
  on: string;
  /** Verified, decided or applied: filled in ink; otherwise an ink ring. */
  filled: boolean;
  /** A date passed with the item still open: red, with "Late". */
  late: boolean;
}

export interface PlacedDot extends DateMark {
  cx: number;
  cy: number;
}

export interface Tick {
  x: number;
  day: number;
}

/** A position on the axis for a day, mirrored for right to left; `pad` keeps a dot at either end inside the box. */
export function axisX(day: number, from: number, to: number, width: number, pad: number, dir: Dir): number {
  const span = Math.max(1, to - from);
  const x = pad + ((day - from) / span) * (width - 2 * pad);
  return round(dir === 'rtl' ? width - x : x);
}

export interface DateDotsLayout {
  width: number;
  height: number;
  /** Where the axis runs; dots sit on it and stack upward from it. */
  axisY: number;
  dots: PlacedDot[];
  today: number | null;
  ticks: Tick[];
  from: number;
  to: number;
}

/**
 * One line of dated dots between `from` and `to` (the window shown), today marked when it falls in
 * it. `label` is the height kept above the axis for "Today" and below it for month names.
 */
export function layoutDateDots({
  marks,
  from,
  to,
  today,
  width,
  label,
  dir = 'ltr',
  pad = DOT,
}: {
  marks: readonly DateMark[];
  from: string;
  to: string;
  today: string;
  width: number;
  label: number;
  dir?: Dir;
  pad?: number;
}): DateDotsLayout {
  const f = dayNumber(from);
  const t = Math.max(f + 1, dayNumber(to));
  const sorted = [...marks].sort((a, b) => a.on.localeCompare(b.on) || a.id.localeCompare(b.id));
  const step = DOT + 4;
  // Each dot takes the lowest level where it touches no dot already placed.
  const levels: { x: number; level: number }[] = [];
  const placedX = sorted.map((m) => {
    const x = axisX(Math.min(t, Math.max(f, dayNumber(m.on))), f, t, width, pad, dir);
    let level = 0;
    while (levels.some((p) => p.level === level && Math.abs(p.x - x) < step)) level += 1;
    levels.push({ x, level });
    return { x, level };
  });
  const highest = Math.max(0, ...placedX.map((p) => p.level));
  const axisY = label + 4 + highest * step + DOT / 2;
  const dots = sorted.map((m, i) => ({ ...m, cx: placedX[i]!.x, cy: round(axisY - placedX[i]!.level * step) }));
  const day = dayNumber(today);
  return {
    width,
    height: round(axisY + DOT / 2 + 4 + label),
    axisY: round(axisY),
    dots,
    today: day >= f && day <= t ? axisX(day, f, t, width, pad, dir) : null,
    // The window's first day is named too when it starts a month, so the axis says where it begins.
    ticks: [...(isoOfDay(f).endsWith('-01') ? [f] : []), ...monthStarts(f, t)].map((d) => ({ x: axisX(d, f, t, width, pad, dir), day: d })),
    from: f,
    to: t,
  };
}

/** The window a date line shows: from the earliest of its dates and today to the latest, widened to whole months. */
export function dateWindow(dates: readonly string[], today: string): { from: string; to: string } {
  const all = [...dates, today].sort();
  const first = all[0]!;
  const last = all[all.length - 1]!;
  const start = `${first.slice(0, 7)}-01`;
  const [y, m] = last.slice(0, 7).split('-').map(Number);
  const next = new Date(Date.UTC(y!, m!, 1)).toISOString().slice(0, 10);
  return { from: start, to: next };
}

export interface LaneInput {
  key: string;
  marks: readonly { id: string; on: string }[];
}

export interface LanesLayout {
  width: number;
  height: number;
  row: number;
  /** Where the lanes' dates start, after the room for their names on the start side. */
  plotX: number;
  plotWidth: number;
  lanes: { key: string; y: number; marks: { id: string; on: string; cx: number; cy: number }[] }[];
  today: number;
  /** A tick at the start of each week of the window. */
  weeks: Tick[];
}

/**
 * Lanes for the next `weeks` weeks from today, one row per audience, each dated message a dot on its
 * date; the names sit on the start side in `nameWidth`. Dates outside the window are left to the list.
 */
export function layoutLanes({
  lanes,
  today,
  width,
  row,
  nameWidth,
  weeks = 8,
  dir = 'ltr',
}: {
  lanes: readonly LaneInput[];
  today: string;
  width: number;
  row: number;
  nameWidth: number;
  weeks?: number;
  dir?: Dir;
}): LanesLayout {
  const f = dayNumber(today);
  const t = f + weeks * 7;
  const plotWidth = Math.max(DOT * 4, width - nameWidth);
  const plotX = dir === 'rtl' ? 0 : nameWidth;
  const x = (day: number) => round(plotX + axisX(day, f, t, plotWidth, DOT, dir));
  return {
    width,
    height: lanes.length * row,
    row,
    plotX,
    plotWidth,
    lanes: lanes.map((lane, i) => ({
      key: lane.key,
      y: i * row,
      marks: lane.marks
        .filter((m) => dayNumber(m.on) >= f && dayNumber(m.on) <= t)
        .map((m) => ({ id: m.id, on: m.on, cx: x(dayNumber(m.on)), cy: i * row + row / 2 })),
    })),
    today: x(f),
    weeks: Array.from({ length: weeks }, (_, w) => ({ x: x(f + w * 7), day: f + w * 7 })),
  };
}
