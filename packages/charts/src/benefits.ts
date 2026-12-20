/**
 * Benefits after go-live (docs/closure-and-portfolio.md section 5.6; docs/design-system.md section 14.4):
 *
 * - Benefit progress: one row per benefit, a track from its starting value, on the start side, to its
 *   target, on the end side, whichever way is better, with the latest value as an ink dot. Met, the dot
 *   sits at the track's end. A benefit with no starting value or no target has no track. While it is too
 *   early to say which way a benefit is moving, the dot sits on an un-inked track, as its own chart draws
 *   the value as a dot alone (E120). Phone: 8 thick; tablet and desktop: 12 thick, with the starting value
 *   and the target labelled at the track's ends.
 * - A benefit's values over time: one time axis from the starting value's period to the later of its
 *   target date and today, its months named with their year at each January and at both ends; the
 *   starting value as a ring, when measuring started as a muted line, each value as an 8 px dot joined
 *   by a line only from three values, the target as a reference line ending at its date, and today
 *   marked. Upward stays upward. Nothing is drawn between or beyond the values a person recorded: no
 *   smoothing, no forecast.
 *
 * Time and progress run in the reading direction, right to left in Arabic.
 */
import { clamp, round } from './geometry';
import { monthGridlines, type MonthTick } from './milestones';
import { MARK, type Dir, type Drawing } from './sizes';
import { dayNumber } from './time';

// ---------------------------------------------------------------------------------------------
// Benefit progress.

export interface BenefitTrackInput {
  /** The starting value, the latest value and the target, as numbers; null where not known. */
  from: number | null;
  latest: number | null;
  to: number | null;
  /** Whether the latest value meets the target: the dot sits at the track's end. */
  met: boolean;
  /**
   * Whether the run from the starting value to the latest value is inked. Not while it is too early to
   * say which way the benefit is moving: one value is a dot, never a trend (E120). Inked unless said.
   */
  run?: boolean;
}

export interface BenefitTrackLayout {
  width: number;
  thickness: number;
  /** No track: no starting value, no target, or no value yet. The state is said in words alone. */
  track: { x: number; width: number; y: number } | null;
  /** The run from the start to the latest value, inked; none while it is too early to say. */
  inked: { x: number; width: number } | null;
  dot: { cx: number; cy: number; r: number } | null;
  /** The x of the track's start (the starting value) and end (the target), for their labels. */
  startX: number;
  endX: number;
  height: number;
}

/** Track thickness by drawing (section 5.6). */
export const BENEFIT_TRACK = { phone: 8, tablet: 12, desktop: 12 } as const;

/**
 * Where the latest value sits along the track from the starting value to the target, 0 to 1, whichever
 * way is better: a value past the target sits at the end, one that moved away from the target at the start.
 */
export function trackPosition(t: BenefitTrackInput): number | null {
  if (t.met) return 1;
  if (t.from === null || t.to === null || t.latest === null) return null;
  if (t.to === t.from) return 0;
  return clamp((t.latest - t.from) / (t.to - t.from), 0, 1);
}

export function layoutBenefitTrack({ input, width, drawing, dir = 'ltr' }: { input: BenefitTrackInput; width: number; drawing: Drawing; dir?: Dir }): BenefitTrackLayout {
  const thickness = BENEFIT_TRACK[drawing];
  const r = thickness / 2 + 2;
  const inset = Math.max(r, MARK.minTarget / 4);
  const startX = round(dir === 'rtl' ? width - inset : inset);
  const endX = round(dir === 'rtl' ? inset : width - inset);
  const cy = Math.max(r, MARK.minTarget / 2);
  const height = cy * 2;
  const p = trackPosition(input);
  const drawn = input.from !== null && input.to !== null && p !== null;
  if (!drawn) return { width, thickness, track: null, inked: null, dot: null, startX, endX, height };
  const x = round(startX + (endX - startX) * p);
  return {
    width,
    thickness,
    track: { x: Math.min(startX, endX), width: round(Math.abs(endX - startX)), y: cy },
    inked: input.run === false ? null : { x: Math.min(startX, x), width: round(Math.abs(x - startX)) },
    dot: { cx: x, cy, r },
    startX,
    endX,
    height,
  };
}

/** A label of `w` centred on `x`, kept inside the drawing. */
export function labelAt(x: number, w: number, width: number): number {
  return round(clamp(x - w / 2, 0, Math.max(0, width - w)));
}

/** A label's box, or a mark's, in the drawing. */
export interface LabelBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** How much of `b` lies within `a` grown by `gap` on every side. */
function covered(a: LabelBox, b: LabelBox, gap: number): number {
  const w = Math.min(a.x + a.width + gap, b.x + b.width) - Math.max(a.x - gap, b.x);
  const h = Math.min(a.y + a.height + gap, b.y + b.height) - Math.max(a.y - gap, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

/**
 * Of a label's places, most wanted first, the first that stays inside `within` and comes no nearer than
 * `gap` to any label or mark already placed; when each comes nearer, the one that covers least. Places
 * outside `within` are taken only when none is inside, the first of them then held inside. `at` is the
 * place's index, for a label whose words differ by place.
 */
export function placeLabel(places: readonly LabelBox[], taken: readonly LabelBox[], within: { top: number; bottom: number; width: number }, gap: number = MARK.labelGap): LabelBox & { at: number } {
  const fits = (p: LabelBox) => p.x >= 0 && p.x + p.width <= within.width && p.y >= within.top && p.y + p.height <= within.bottom;
  const inside = places.map((p, at) => ({ ...p, at })).filter(fits);
  if (inside.length === 0) {
    const p = places[0]!;
    return { ...p, x: round(clamp(p.x, 0, Math.max(0, within.width - p.width))), y: round(clamp(p.y, within.top, Math.max(within.top, within.bottom - p.height))), at: 0 };
  }
  let best = inside[0]!;
  let least = Infinity;
  for (const p of inside) {
    const cover = taken.reduce((sum, t) => sum + covered(p, t, gap), 0);
    if (cover === 0) return p;
    if (cover < least) {
      least = cover;
      best = p;
    }
  }
  return best;
}

// ---------------------------------------------------------------------------------------------
// A benefit's values over time.

export interface BenefitPointInput {
  id: string;
  /** The period's last day, or the date when measured "when recorded". */
  on: string;
  value: number;
}

export interface BenefitValuesInput {
  starting: BenefitPointInput | null;
  values: readonly BenefitPointInput[];
  target: number | null;
  targetDate: string | null;
  /** When measuring started. */
  startedOn: string | null;
  today: string;
}

export interface PlacedBenefitPoint extends BenefitPointInput {
  cx: number;
  cy: number;
  latest: boolean;
}

export interface BenefitValuesLayout {
  width: number;
  height: number;
  plot: { top: number; bottom: number; left: number; right: number };
  /** From the starting value's period to the later of the target date and today, as day numbers. */
  from: number;
  to: number;
  starting: PlacedBenefitPoint | null;
  points: PlacedBenefitPoint[];
  /** The values joined, from three values only (E120); null with fewer. */
  line: string | null;
  target: { y: number; x1: number; x2: number } | null;
  start: { x: number } | null;
  today: { x: number };
  /** Month gridlines, each with its name's box beside it, the year named at each January and at both ends when the axis runs past a year. */
  ticks: MonthTick[];
  /** The y of a value, for gridline labels. */
  y: (value: number) => number;
}

/** Plot heights by drawing (section 5.6). */
export const BENEFIT_VALUES_HEIGHT = { phone: 120, tablet: 140, desktop: 160 } as const;

/** The dot of a value over time (section 5.6). */
export const VALUE_DOT = 8;

export function layoutBenefitValues({
  input,
  width,
  drawing,
  dir = 'ltr',
  top = 0,
  bottom = 0,
  monthWidth,
}: {
  input: BenefitValuesInput;
  width: number;
  drawing: Drawing;
  dir?: Dir;
  /** Room kept above the plot and below it, for labels. */
  top?: number;
  bottom?: number;
  /** How wide a month's name is, with its year or without; without it the gridlines carry no names. */
  monthWidth?: (day: number, withYear: boolean) => number;
}): BenefitValuesLayout {
  const plotHeight = BENEFIT_VALUES_HEIGHT[drawing];
  const pad = VALUE_DOT;
  const days = [input.starting?.on, ...input.values.map((v) => v.on), input.targetDate, input.startedOn, input.today].filter((d): d is string => !!d).map(dayNumber);
  // From the first day of the starting value's period (or the first value's), to the later of the target date and today.
  const firstOn = input.starting?.on ?? input.values[0]?.on ?? input.startedOn ?? input.today;
  const firstDay = dayNumber(`${firstOn.slice(0, 7)}-01`);
  const from = Math.min(firstDay, ...days);
  const to = Math.max(from + 1, ...days);
  const left = pad;
  const right = width - pad;
  const x = (day: number) => {
    const at = left + ((day - from) / (to - from)) * (right - left);
    return round(dir === 'rtl' ? width - at : at);
  };
  const values = [input.starting?.value, ...input.values.map((v) => v.value), input.target].filter((v): v is number => v !== null && v !== undefined);
  let lo = Math.min(...values);
  let hi = Math.max(...values);
  if (!Number.isFinite(lo)) {
    lo = 0;
    hi = 1;
  }
  if (hi === lo) {
    hi += Math.abs(hi) * 0.1 || 1;
    lo -= Math.abs(lo) * 0.1 || 1;
  }
  const margin = (hi - lo) * 0.08;
  const vLo = lo - margin;
  const vHi = hi + margin;
  const plotTop = top + pad;
  const plotBottom = top + plotHeight - pad;
  // Upward stays upward: higher values are drawn higher, whichever way is better.
  const y = (v: number) => round(plotBottom - ((v - vLo) / (vHi - vLo)) * (plotBottom - plotTop));
  const place = (p: BenefitPointInput, latest: boolean): PlacedBenefitPoint => ({ ...p, cx: x(dayNumber(p.on)), cy: y(p.value), latest });
  const sorted = [...input.values].sort((a, b) => a.on.localeCompare(b.on));
  const points = sorted.map((p, i) => place(p, i === sorted.length - 1));
  const line = points.length >= 3 ? points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.cx} ${p.cy}`).join(' ') : null;
  const target =
    input.target === null
      ? null
      : (() => {
          const end = x(input.targetDate ? dayNumber(input.targetDate) : to);
          const start = x(from);
          return { y: y(input.target), x1: Math.min(start, end), x2: Math.max(start, end) };
        })();
  // Month starts, thinned so their names never crowd, each January and both ends named with their year where the axis runs past one,
  // as the portfolio's axis names them (docs/design-system.md section 14.5).
  const ticks = monthGridlines({ from, to, scale: x, width, dir, monthWidth, years: true });
  return {
    width,
    height: top + plotHeight + bottom,
    plot: { top: plotTop, bottom: plotBottom, left, right },
    from,
    to,
    starting: input.starting ? place(input.starting, false) : null,
    points,
    line,
    target,
    start: input.startedOn ? { x: x(dayNumber(input.startedOn)) } : null,
    today: { x: x(dayNumber(input.today)) },
    ticks,
    y,
  };
}
