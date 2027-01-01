import type { Role } from '@almodeer/tokens';
import { round } from '../geometry';
import { yearsSaid } from '../time';

/**
 * What a drawing of the house style is made of (docs/ui/house-style.md section 6). Every place is counted from the
 * reading side: `x` grows from the start edge in both languages, and the app turns the whole picture over for
 * Arabic. That is safe because no shape holds words: a drawing's words are labels, placed over it as real text.
 *
 * What a mark is drawn with while it travels is worked out frame by frame on the thread that moves it, so these are worklets.
 */
export interface Shape {
  /** An SVG path. */
  d: string;
  /** A colour by its job. `ground` is the page's own ground where the drawing stands. */
  fill?: Role | 'ground';
  line?: Role;
  width?: number;
  dash?: string;
  /** Round ends; flat where it isn't said. */
  round?: boolean;
  /** For a thin line that only ties two marks together, and must stand back behind them. */
  opacity?: number;
}

/** A level line. */
export function across(from: number, to: number, y: number): string {
  'worklet';
  return `M${round(from)} ${round(y)}H${round(to)}`;
}

/** An upright line. */
export function down(x: number, from: number, to: number): string {
  'worklet';
  return `M${round(x)} ${round(from)}V${round(to)}`;
}

/**
 * A level line in whole dashes, because a crumb of a dash would read as a mark of its own: as many as come nearest to
 * filling it. The dashes and the gaps share what is over or short, so none is seen to differ. One or two can't share it
 * unseen: they keep their gap and stand in the middle, as clear of what is before them as of what is after.
 */
export function dashes(from: number, to: number, y: number, [long, gap]: readonly [long: number, gap: number], look: Omit<Shape, 'd'>): Shape[] {
  const room = to - from;
  const count = Math.round((room + gap) / (long + gap));
  if (count < 1) return [];
  const k = room / (count * (long + gap) - gap);
  const [on, off] = count > 2 ? [long * k, gap * k] : [Math.min(long, (room - gap * (count - 1)) / count), gap];
  const start = from + (room - count * (on + off) + off) / 2;
  return [{ ...look, d: Array.from({ length: count }, (_, i) => across(start + i * (on + off), start + i * (on + off) + on, y)).join('') }];
}

/** The stretches of a line that are clear of the marks standing on it, by as much as `by` from the middle of each. A mark on glass has no ground that could hide a line under it. */
export function clearOf(marks: readonly number[], from: number, to: number, by: number, least = 6): [from: number, to: number][] {
  const out: [number, number][] = [];
  let at = from;
  for (const x of [...marks].sort((a, b) => a - b)) {
    out.push([at, Math.min(to, x - by)]);
    at = Math.max(at, x + by);
  }
  out.push([at, to]);
  return out.filter(([a, b]) => b - a >= least);
}

/**
 * The marks of an axis with their names beside them: every one while all of them have room, else every second or third,
 * always evenly. `w` is a name's width, and `from` is one that is always among them.
 */
export function evenly<T extends { x: number; w: number }>(all: readonly T[], from = 0): T[] {
  return thinned((each) => all.filter((_, i) => i % each === from % each));
}

/** The first of them, from every one to every fourth, whose names stand clear of each other. */
function thinned<T extends { x: number; w: number }>(every: (each: number) => T[]): T[] {
  const fits = (kept: T[]) => kept.every(({ x, w }, i) => i + 1 >= kept.length || x + 5 + w + 8 <= kept[i + 1]!.x);
  return [1, 2, 3, 4].map(every).find(fits) ?? every(6);
}

/** A month named on an axis: its first day, where that stands, how wide its name is there, and whether that says its year. */
export interface NamedMonth {
  on: number;
  x: number;
  w: number;
  year: boolean;
}

/** The months of an axis as `evenly` names them, each new year said where a name would come again. `wide` is how wide a name is, with its year or without, and `said` another rule for the years. */
export function namedMonths(days: readonly number[], at: (day: number) => number, wide: (day: number, year: boolean) => number, said = yearsSaid): NamedMonth[] {
  return thinned((each) => {
    const kept = days.filter((_, i) => i % each === 0);
    const years = said(kept);
    return kept.map((on, i) => ({ on, x: at(on), w: wide(on, years[i]!), year: years[i]! }));
  });
}

/** A box with round corners, as one path. */
export function box(x: number, y: number, w: number, h: number, r: number): string {
  const c = round(Math.min(r, w / 2, h / 2));
  const arc = (dx: number, dy: number) => `a${c} ${c} 0 0 1 ${dx * c} ${dy * c}`;
  return `M${round(x + c)} ${round(y)}h${round(w - 2 * c)}${arc(1, 1)}v${round(h - 2 * c)}${arc(-1, 1)}h${round(2 * c - w)}${arc(-1, -1)}v${round(2 * c - h)}${arc(1, -1)}Z`;
}

export interface DayScale {
  /** A day's length. */
  per: number;
  at: (day: number) => number;
}

/** From days to points. One day is always as long as another, so what is drawn between two dates is the days the label says. */
export function dayScale(from: number, to: number, start: number, end: number): DayScale {
  const per = (end - start) / (to - from);
  return { per, at: (day) => start + (day - from) * per };
}

type At = readonly [along: number, value: number];

interface Piece {
  from: At;
  run: number;
  /** The line's own height at the two points that hold it, a third and two thirds of the way along. */
  hold: readonly [number, number];
  to: At;
}

/** A smooth line through points that never passes beyond one of them (monotone cubic), piece by piece. */
function pieces(points: readonly At[]): Piece[] {
  'worklet';
  const steps = points.slice(1).map((to, i) => {
    const from = points[i]!;
    return { from, to, run: to[0] - from[0], slope: (to[1] - from[1]) / (to[0] - from[0] || 1e-6) };
  });
  // The tangent at each point: flat where the line turns, else the two slopes weighed by their lengths. Where two points share
  // a place the line goes straight from one to the other, and leaves them as steeply as it may without passing the next.
  const tangents = points.map((_, i) => {
    const before = steps[i - 1];
    const after = steps[i];
    if (!before || !after) return (before ?? after)?.slope ?? 0;
    if (before.slope * after.slope <= 0) return 0;
    if (before.run === 0 || after.run === 0) return before.run === after.run ? 0 : 3 * (before.run === 0 ? after : before).slope;
    return (3 * (before.run + after.run)) / ((2 * after.run + before.run) / before.slope + (after.run + 2 * before.run) / after.slope);
  });
  return steps.map(({ from, to, run }, i) => ({ from, to, run, hold: [from[1] + (tangents[i]! * run) / 3, to[1] - (tangents[i + 1]! * run) / 3] }));
}

/** A smooth line through dated points that never passes beyond one of them. */
export function bend(points: readonly At[]): string {
  'worklet';
  const all = pieces(points);
  if (all.length === 0) return '';
  const start = all[0]!.from;
  const put = ({ from, to, run, hold }: Piece) => `C${round(from[0] + run / 3)} ${round(hold[0])} ${round(to[0] - run / 3)} ${round(hold[1])} ${round(to[0])} ${round(to[1])}`;
  return `M${round(start[0])} ${round(start[1])}${all.map(put).join('')}`;
}

/** The same line standing up: time runs down and the value across. The points are still [time, value]. */
export function bendDown(points: readonly At[]): string {
  'worklet';
  const all = pieces(points);
  if (all.length === 0) return '';
  const start = all[0]!.from;
  const put = ({ from, to, run, hold }: Piece) => `C${round(hold[0])} ${round(from[0] + run / 3)} ${round(hold[1])} ${round(to[0] - run / 3)} ${round(to[1])} ${round(to[0])}`;
  return `M${round(start[1])} ${round(start[0])}${all.map(put).join('')}`;
}

/** Says where that line stands at a place along it, so that words can keep clear of it. Nothing before its first point or after its last. */
export function bendAt(points: readonly At[]): (along: number) => number | null {
  const all = pieces(points);
  return (along) => {
    const piece = all.find(({ from, to }) => along >= from[0] && along <= to[0]);
    if (!piece) return null;
    const { from, to, run, hold } = piece;
    // The points that hold a piece stand at even thirds, so the way along it is the curve's own parameter.
    const t = run > 0 ? (along - from[0]) / run : 1;
    const u = 1 - t;
    return u * u * u * from[1] + 3 * u * u * t * hold[0] + 3 * u * t * t * hold[1] + t * t * t * to[1];
  };
}
