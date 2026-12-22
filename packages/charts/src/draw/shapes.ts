import type { Role } from '@almodeer/tokens';
import { round } from '../geometry';

/**
 * What a drawing of the house style is made of (docs/ui/house-style.md section 6). Every place is counted from the
 * reading side: `x` grows from the start edge in both languages, and the app turns the whole picture over for
 * Arabic. That is safe because no shape holds words: a drawing's words are labels, placed over it as real text.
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
}

/** A level line. */
export function across(from: number, to: number, y: number): string {
  return `M${round(from)} ${round(y)}H${round(to)}`;
}

/** An upright line. */
export function down(x: number, from: number, to: number): string {
  return `M${round(x)} ${round(from)}V${round(to)}`;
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

/** A smooth line through dated points that never passes beyond one of them (monotone cubic). */
export function bend(points: readonly At[]): string {
  return cubic(points, (along, value) => `${round(along)} ${round(value)}`);
}

/** The same line standing up: time runs down and the value across. The points are still [time, value]. */
export function bendDown(points: readonly At[]): string {
  return cubic(points, (along, value) => `${round(value)} ${round(along)}`);
}

function cubic(points: readonly At[], put: (along: number, value: number) => string): string {
  const [first, ...rest] = points;
  if (!first || rest.length === 0) return '';
  const steps = rest.map((to, i) => {
    const from = points[i]!;
    return { from, to, run: to[0] - from[0], slope: (to[1] - from[1]) / (to[0] - from[0] || 1e-6) };
  });
  // The tangent at each point: flat where the line turns, else the two slopes weighed by their lengths.
  const tangents = points.map((_, i) => {
    const before = steps[i - 1];
    const after = steps[i];
    if (!before || !after) return (before ?? after)!.slope;
    if (before.slope * after.slope <= 0) return 0;
    return (3 * (before.run + after.run)) / ((2 * after.run + before.run) / before.slope + (after.run + 2 * before.run) / after.slope);
  });
  const parts = steps.map(({ from, to, run }, i) => `C${put(from[0] + run / 3, from[1] + (tangents[i]! * run) / 3)} ${put(to[0] - run / 3, to[1] - (tangents[i + 1]! * run) / 3)} ${put(to[0], to[1])}`);
  return `M${put(first[0], first[1])}${parts.join('')}`;
}
