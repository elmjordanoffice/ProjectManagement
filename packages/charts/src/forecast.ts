/**
 * The finish forecast (docs/design-system.md section 14.4; docs/reports-and-sponsor.md section 6.2):
 * one time axis with today marked, the contract date as a reference line, the forecast as a band
 * from its earliest to its latest date, and the likely date as a dot. The part of the band past the
 * contract date is amber, or red with the dot when the likely date itself is past it. Labels for
 * today and the contract date sit above the axis, those for the likely and earliest dates below it,
 * each in the first row where it overlaps nothing, given room enough to be drawn whole; a label is
 * never cut short. Each month's name sits beside its gridline, and gridlines are thinned so every
 * name shown fits. Time runs right to left in Arabic.
 *
 * The app and the exports draw from this one layout: the app's FinishForecast with react-native-svg
 * and measured label widths, the exports through `finishForecastSvg` with estimated ones. Below it,
 * the project's confidence trend.
 */
import { monthGridlines, packLabels, trackX, type MonthTick, type PlacedLabel } from './milestones';
import { labelRoom, round, type Point } from './geometry';
import { type Dir } from './sizes';
import { dayNumber, isoOfDay } from './time';

/** Where the likely date falls against the contract date; `unknown` without a likely date or a contract date. */
export type ForecastState = 'before' | 'on' | 'after' | 'unknown';

export interface FinishForecastInput {
  /** ISO dates. */
  today: string;
  /** If the rest goes to plan. */
  earliest: string;
  /** At the pace so far; null when the forecast has too little data (section 6.3), which draws no band and no dot. */
  likely: string | null;
  /** The band's far end: the likely date, or with the chances the slowest stretch's date (docs/foresight.md section 5.2). */
  latest?: string | null;
  /** The contract date, drawn as a reference line; null when there is none to measure against. */
  contract: string | null;
}

export interface FinishForecastLayout {
  width: number;
  dir: Dir;
  from: number;
  to: number;
  inset: number;
  today: { x: number; label: PlacedLabel | null };
  earliest: { x: number; label: PlacedLabel | null };
  likely: { x: number; label: PlacedLabel | null } | null;
  contract: { x: number; label: PlacedLabel | null } | null;
  /** The band's far end named, "Slowest · {date}", when a width is given for it and it is past the likely date. */
  slowest: { x: number; label: PlacedLabel | null } | null;
  /** The band from the earliest to the latest date, physical start and width. Null without a likely date. */
  band: { x: number; width: number } | null;
  /** The part of the band past the contract date: amber, or red when the likely date is past it. */
  past: { x: number; width: number; red: boolean } | null;
  state: ForecastState;
  /** Rows of labels above the axis (today, contract) and below it (likely, earliest). */
  topRows: number;
  bottomRows: number;
  /** Month starts, thinned so their names never crowd, each with its name's box where it fits. */
  ticks: MonthTick[];
}

/**
 * The likely date's dot: wider than the band it sits on, so it reads as one mark, the ink dot (red past
 * the contract date), whether it ends the band or sits inside one of its own colour (docs/design-system.md
 * section 14.4).
 */
export function likelyRadius(thickness: number): number {
  return Math.round(thickness / 2 + 3);
}

/** Room at either end of the axis, so a dot or line there is whole: the likely date's dot, on the widest band, is 11 across its middle. */
const INSET = 12;

/** A physical span between two x positions. */
function span(a: number, b: number): { x: number; width: number } {
  return { x: round(Math.min(a, b)), width: round(Math.abs(b - a)) };
}

export function layoutFinishForecast({
  today,
  earliest,
  likely,
  latest,
  contract,
  width,
  dir = 'ltr',
  labelWidths = {},
  minTickGap = 56,
  monthWidth,
}: FinishForecastInput & {
  width: number;
  dir?: Dir;
  /**
   * How wide each label is, by its estimate, to place them; a label with no width is not placed. Each
   * is given a little more room than its estimate, so it is drawn whole.
   */
  labelWidths?: { today?: number; contract?: number; likely?: number; earliest?: number; slowest?: number };
  minTickGap?: number;
  /** How wide a month's name is, with its year or without, to place it beside its gridline. */
  monthWidth?: (day: number, withYear: boolean) => number;
}): FinishForecastLayout {
  const far = latest ?? likely;
  const days = [today, earliest, likely, far, contract].filter((d): d is string => !!d).map(dayNumber);
  const from = Math.min(...days);
  const to = Math.max(...days);
  const axis = { width, dir, from, to, inset: INSET };
  const at = (iso: string) => trackX(axis, iso);
  const xToday = at(today);
  const xEarliest = at(earliest);
  const xLikely = likely ? at(likely) : null;
  const xFar = far ? at(far) : null;
  const xContract = contract ? at(contract) : null;

  let state: ForecastState = 'unknown';
  if (likely && contract) {
    const d = dayNumber(likely) - dayNumber(contract);
    state = d < 0 ? 'before' : d === 0 ? 'on' : 'after';
  }
  const band = xFar !== null ? span(xEarliest, xFar) : null;
  let past: FinishForecastLayout['past'] = null;
  if (band && far && contract && dayNumber(far) > dayNumber(contract)) {
    const startDay = Math.max(dayNumber(earliest), dayNumber(contract));
    past = { ...span(at(isoOfDay(startDay)), xFar!), red: state === 'after' };
  }

  const room = (n: number | undefined) => (n === undefined ? undefined : labelRoom(n));
  const w = { today: room(labelWidths.today), contract: room(labelWidths.contract), likely: room(labelWidths.likely), earliest: room(labelWidths.earliest), slowest: room(labelWidths.slowest) };
  // The band's far end is named only where it runs past the likely date: with the chances, at the slowest stretch's date.
  const slowestShown = !!(w.slowest && xFar !== null && far && likely && dayNumber(far) > dayNumber(likely));
  const top = packLabels(
    [
      ...(contract && w.contract ? [{ id: 'contract', center: xContract!, width: w.contract }] : []),
      ...(w.today ? [{ id: 'today', center: xToday, width: w.today }] : []),
    ],
    width,
    2,
  );
  const bottom = packLabels(
    [
      ...(likely && w.likely ? [{ id: 'likely', center: xLikely!, width: w.likely }] : []),
      ...(slowestShown ? [{ id: 'slowest', center: xFar!, width: w.slowest! }] : []),
      // The earliest date is named on its own only when it is not the likely date.
      ...(w.earliest && (!likely || likely !== earliest) ? [{ id: 'earliest', center: xEarliest, width: w.earliest }] : []),
    ],
    width,
    slowestShown ? 3 : 2,
  );
  const rows = (placed: Map<string, PlacedLabel | null>) => [...placed.values()].reduce((n, l) => (l ? Math.max(n, l.row + 1) : n), 0);
  return {
    width,
    dir,
    from,
    to,
    inset: INSET,
    today: { x: xToday, label: top.get('today') ?? null },
    earliest: { x: xEarliest, label: bottom.get('earliest') ?? null },
    likely: xLikely === null ? null : { x: xLikely, label: bottom.get('likely') ?? null },
    contract: xContract === null ? null : { x: xContract, label: top.get('contract') ?? null },
    slowest: slowestShown ? { x: xFar!, label: bottom.get('slowest') ?? null } : null,
    band,
    past,
    state,
    topRows: rows(top),
    bottomRows: rows(bottom),
    ticks: monthGridlines({ from, to, scale: (day) => trackX(axis, isoOfDay(day)), width, dir, minGap: minTickGap, monthWidth, years: true }),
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
