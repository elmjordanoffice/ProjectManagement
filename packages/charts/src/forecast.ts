/**
 * The finish forecast (docs/design-system.md section 14.4; docs/reports-and-sponsor.md section 6.2):
 * one time axis with today marked; the contract date as a fixed reference line; the forecast as a
 * band from its earliest to its latest date; the likely date as a dot. The part of the band past the
 * contract date is amber; when the likely date itself is past it, the dot and that part are red.
 * Dates are positioned by day; the axis runs in the reading direction.
 */
import { dayNumber } from './time';
import { monthTicks } from './milestones';
import { round, type Point } from './geometry';
import type { Dir, Role } from './sizes';

export interface ForecastLayoutInput {
  today: string;
  earliest: string;
  /** Null when no likely date is given (too little data, or a pace below 0.2). */
  likely: string | null;
  latest: string | null;
  contract: string | null;
  width: number;
  dir?: Dir;
  /** Room for a month label, so ticks never crowd. */
  minTickGap?: number;
}

export interface ForecastLayout {
  width: number;
  /** Physical x of each mark. */
  todayX: number;
  contractX: number | null;
  earliestX: number;
  likelyX: number | null;
  /** The band from the earliest to the latest date, from its physical start; zero wide with one date. */
  band: { x: number; width: number };
  /** The part of the band past the contract date: amber, or red when the likely date is past it. */
  past: { x: number; width: number; role: Role } | null;
  /** The likely dot's colour: ink, or red past the contract date. */
  dotRole: Role;
  /** Whether the likely date is past the contract date: "Likely to miss the contract date". */
  likelyToMiss: boolean;
  /** Month ticks: the physical x and the first day of each month shown. */
  ticks: { x: number; on: string }[];
}

/** The forecast on its axis. The axis reaches a little before the first date and after the last, so no mark sits on the edge. */
export function layoutFinishForecast({ today, earliest, likely, latest, contract, width, dir = 'ltr', minTickGap = 64 }: ForecastLayoutInput): ForecastLayout {
  const days = [today, earliest, likely, latest, contract].filter((d): d is string => d !== null).map(dayNumber);
  const lo = Math.min(...days);
  const hi = Math.max(...days);
  const pad = Math.max(7, Math.round((hi - lo) * 0.06));
  const from = lo - pad;
  const to = hi + pad;
  const scale = (day: number) => ((day - from) / (to - from)) * width;
  const x = (iso: string) => round(dir === 'rtl' ? width - scale(dayNumber(iso)) : scale(dayNumber(iso)));
  const span = (a: string, b: string) => {
    const xa = x(a);
    const xb = x(b);
    return { x: Math.min(xa, xb), width: round(Math.abs(xb - xa)) };
  };
  const end = latest ?? likely ?? earliest;
  const likelyToMiss = likely !== null && contract !== null && likely > contract;
  const past = contract !== null && end > contract ? { ...span(contract > earliest ? contract : earliest, end), role: (likelyToMiss ? 'red' : 'amber') as Role } : null;
  const ticks = monthTicks(from, to, scale, minTickGap).map((day) => {
    const on = new Date(day * 86_400_000).toISOString().slice(0, 10);
    return { x: x(on), on };
  });
  return {
    width,
    todayX: x(today),
    contractX: contract ? x(contract) : null,
    earliestX: x(earliest),
    likelyX: likely ? x(likely) : null,
    band: span(earliest, end),
    past,
    dotRole: likelyToMiss ? 'red' : 'ink',
    likelyToMiss,
    ticks,
  };
}

/**
 * The project's confidence trend (docs/design-system.md section 14.4): one point a week, how many
 * commitments' latest check-in is at risk or will miss, on a count axis that starts at 0 with
 * gridlines at whole numbers, the weeks running in the reading direction.
 */
export interface TrendLayout {
  width: number;
  height: number;
  points: (Point & { count: number })[];
  /** The line through the points, as an SVG path. */
  path: string;
  /** Gridlines at whole numbers from 0, with the y of each. */
  grid: { value: number; y: number }[];
}

export function layoutTrend({ counts, width, height, dir = 'ltr', inset = 8 }: { counts: readonly number[]; width: number; height: number; dir?: Dir; inset?: number }): TrendLayout {
  const top = Math.max(1, ...counts);
  // Whole-number gridlines, at most five, from 0 up to the largest count.
  const step = Math.max(1, Math.ceil(top / 4));
  const max = Math.ceil(top / step) * step;
  const y = (v: number) => round(inset + (1 - v / max) * (height - inset * 2));
  const n = counts.length;
  const xAt = (i: number) => {
    const at = n <= 1 ? width / 2 : inset + (i / (n - 1)) * (width - inset * 2);
    return round(dir === 'rtl' ? width - at : at);
  };
  const points = counts.map((count, i) => ({ x: xAt(i), y: y(count), count }));
  const grid: TrendLayout['grid'] = [];
  for (let v = 0; v <= max; v += step) grid.push({ value: v, y: y(v) });
  return { width, height, points, path: points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x} ${p.y}`).join(' '), grid };
}
