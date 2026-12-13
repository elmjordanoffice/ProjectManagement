/**
 * The charts of work in sprints (docs/delivery-and-agile.md section 12; docs/design-system.md section
 * 14): the sprint burndown, done per sprint and the release's progress (the burnup), one layout each,
 * shared by the app and the exports. Lines, bars, dots and reference lines only: the visual language
 * draws no filled areas. Time and order run with the reading direction, so right to left the same
 * marks are mirrored; upward stays upward. Every value comes from packages/domain; nothing here counts.
 */
import { packLabels, type PlacedLabel } from './milestones';
import { labelRoom, mirrorSpan, mirrorX, polyline, round, type Point } from './geometry';
import { MARK, type Dir, type Drawing } from './sizes';
import { dayNumber } from './time';

/** The heights each chart aims for, by drawing (section 12). */
export const AGILE_HEIGHTS = {
  burndown: { phone: 160, tablet: 200, desktop: 240 },
  burnup: { phone: 140, tablet: 160, desktop: 200 },
  velocity: { phone: 160, tablet: 180, desktop: 200 },
} as const;

/** A plot's box inside the chart, with room for labels around it. */
export interface PlotBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

const yScale = (plot: PlotBox, max: number) => (v: number) => round(plot.y + plot.height * (1 - (max === 0 ? 0 : v / max)));

// ---------------------------------------------------------------------------------------------
// The sprint burndown
// ---------------------------------------------------------------------------------------------

export interface BurndownInput {
  /** The sprint's working days, first to last. */
  days: readonly string[];
  /** Working days after the last day, up to today, while the sprint is past its last day and not closed. */
  after?: readonly string[];
  /** What the sprint held at its start. */
  start: number;
  /** What was left at the end of each working day so far. */
  left: readonly { day: string; left: number }[];
  /** What is left now, and today, while the sprint runs or is past its last day; null once closed. */
  now: number | null;
  today: string | null;
  /** Additions after the start, by day. */
  added: readonly { day: string; amount: number }[];
  /** Past its last day, not closed, with work left: the line past the last day is red. */
  late: boolean;
}

export interface BurndownLayout {
  width: number;
  height: number;
  dir: Dir;
  plot: PlotBox;
  /** The largest value on the scale: the start with every addition, or more. */
  max: number;
  /** Physical x of the start of each day of the axis, and of the end of the last. */
  dayX: number[];
  /** What is left, as a path, up to the sprint's last day; the part past it is `latePath`, red. */
  path: string;
  latePath: string | null;
  /** The straight line from the start to nought at the end of the last day, dashed; a reference, never a plan. */
  ideal: { x1: number; y1: number; x2: number; y2: number };
  /** Each addition: a step up at the start of its day, with its label's place. */
  steps: { day: string; amount: number; x: number; y1: number; y2: number; label: PlacedLabel | null }[];
  /** The end of each working day so far, for touch: each opens what was done or added that day. */
  points: { day: string; value: number; x: number; y: number }[];
  start: { value: number; x: number; y: number };
  now: { value: number; x: number; y: number } | null;
  /** Today's line, in the middle of today's slot. */
  today: { x: number } | null;
  /** The end of the sprint's last day. */
  lastDay: { x: number };
  /** The days named under the axis: first, today and last on a phone; every day wider. */
  ticks: { day: string; x: number }[];
}

/** Room above the plot for the addition labels and below it for the day names. */
const BURNDOWN_PAD = { top: 20, bottom: 20, side: 8 } as const;

export function layoutBurndown(o: BurndownInput & { width: number; drawing: Drawing; dir?: Dir; height?: number; labelWidths?: { added?: (amount: number, day: string) => number } }): BurndownLayout {
  const dir = o.dir ?? 'ltr';
  const height = o.height ?? AGILE_HEIGHTS.burndown[o.drawing];
  const axis = [...o.days, ...(o.after ?? [])];
  const plot: PlotBox = { x: BURNDOWN_PAD.side, y: BURNDOWN_PAD.top, width: o.width - 2 * BURNDOWN_PAD.side, height: height - BURNDOWN_PAD.top - BURNDOWN_PAD.bottom };
  const slots = Math.max(1, axis.length);
  const at = (slot: number) => plot.x + (plot.width * slot) / slots;
  const max = Math.max(1, o.start + o.added.reduce((a, s) => a + s.amount, 0), ...o.left.map((l) => l.left), o.now ?? 0);
  const y = yScale(plot, max);
  const index = new Map(axis.map((d, i) => [d, i]));
  const addedOn = new Map(o.added.map((a) => [a.day, a.amount]));

  // From the start of the first day: each day ends at its value, an addition stepping up at its day's start.
  const line: Point[] = [{ x: at(0), y: y(o.start) }];
  let current = o.start;
  for (const l of o.left) {
    const i = index.get(l.day);
    if (i === undefined) continue;
    const add = addedOn.get(l.day) ?? 0;
    if (add > 0) line.push({ x: at(i), y: y(current + add) });
    line.push({ x: at(i + 1), y: y(l.left) });
    current = l.left;
  }
  const todayIndex = o.today ? index.get(o.today) : undefined;
  let now: BurndownLayout['now'] = null;
  if (o.now !== null && todayIndex !== undefined) {
    const add = o.today ? (addedOn.get(o.today) ?? 0) : 0;
    if (add > 0) line.push({ x: at(todayIndex), y: y(current + add) });
    now = { value: o.now, x: mirrorX(at(todayIndex + 0.5), o.width, dir), y: y(o.now) };
    line.push({ x: at(todayIndex + 0.5), y: now.y });
  }
  const lastX = at(o.days.length);
  const within = line.filter((p) => p.x <= lastX + 1e-9);
  const beyond = line.filter((p) => p.x > lastX + 1e-9);
  const late = o.late && beyond.length > 0 ? polyline([within.at(-1)!, ...beyond], o.width, dir) : null;

  const room = (amount: number, day: string) => labelRoom(o.labelWidths?.added?.(amount, day) ?? 0);
  const labels = packLabels(
    o.added.filter((a) => index.has(a.day) && room(a.amount, a.day) > 0).map((a) => ({ id: a.day, center: mirrorX(at(index.get(a.day)!), o.width, dir), width: room(a.amount, a.day) })),
    o.width,
    1,
  );
  let before = o.start;
  const steps: BurndownLayout['steps'] = [];
  for (const l of o.left) {
    const add = addedOn.get(l.day);
    if (add) steps.push({ day: l.day, amount: add, x: mirrorX(at(index.get(l.day)!), o.width, dir), y1: y(before), y2: y(before + add), label: labels.get(l.day) ?? null });
    before = l.left;
  }

  const named = (i: number) => o.drawing !== 'phone' || i === 0 || i === o.days.length - 1 || i === todayIndex;
  return {
    width: o.width,
    height,
    dir,
    plot,
    max,
    dayX: Array.from({ length: slots + 1 }, (_, i) => mirrorX(at(i), o.width, dir)),
    path: polyline(within, o.width, dir),
    latePath: late,
    ideal: { x1: mirrorX(at(0), o.width, dir), y1: y(o.start), x2: mirrorX(lastX, o.width, dir), y2: y(0) },
    steps,
    points: o.left.filter((l) => index.has(l.day)).map((l) => ({ day: l.day, value: l.left, x: mirrorX(at(index.get(l.day)! + 1), o.width, dir), y: y(l.left) })),
    start: { value: o.start, x: mirrorX(at(0), o.width, dir), y: y(o.start) },
    now,
    today: todayIndex === undefined ? null : { x: mirrorX(at(todayIndex + 0.5), o.width, dir) },
    lastDay: { x: mirrorX(lastX, o.width, dir) },
    ticks: axis.map((day, i) => ({ day, i })).filter(({ i }) => named(i)).map(({ day, i }) => ({ day, x: mirrorX(at(i + 0.5), o.width, dir) })),
  };
}

// ---------------------------------------------------------------------------------------------
// Done per sprint
// ---------------------------------------------------------------------------------------------

export interface VelocityInput {
  /** The closed sprints drawn, the oldest first: what each held at its start (null when not recorded) and what was done at its close. */
  sprints: readonly { number: number; planned: number | null; done: number }[];
  /** The average of the last three, the reference line; null before three have closed. */
  average: number | null;
}

export interface VelocityLayout {
  width: number;
  height: number;
  dir: Dir;
  plot: PlotBox;
  max: number;
  /** Bar thickness: 12 on a phone, 16 wider. */
  thickness: number;
  groups: {
    number: number;
    /** The group's middle, where its sprint is named. */
    x: number;
    planned: { x: number; y: number; height: number; value: number } | null;
    done: { x: number; y: number; height: number; value: number };
  }[];
  /** The reference line at the average, labelled "Average of the last three: {avg}". */
  average: { y: number; value: number } | null;
}

/** Room above the bars for their values, and below for the sprints' names (and dates on a desktop). */
const VELOCITY_PAD = { top: 18, bottom: 20, side: 8 } as const;

export function layoutVelocity(o: VelocityInput & { width: number; drawing: Drawing; dir?: Dir; height?: number }): VelocityLayout {
  const dir = o.dir ?? 'ltr';
  const height = o.height ?? AGILE_HEIGHTS.velocity[o.drawing] + (o.drawing === 'desktop' ? 16 : 0);
  const shown = o.drawing === 'phone' ? o.sprints.slice(-3) : o.sprints.slice(-6);
  const thickness = o.drawing === 'phone' ? 12 : 16;
  const bottom = VELOCITY_PAD.bottom + (o.drawing === 'desktop' ? 16 : 0);
  const plot: PlotBox = { x: VELOCITY_PAD.side, y: VELOCITY_PAD.top, width: o.width - 2 * VELOCITY_PAD.side, height: height - VELOCITY_PAD.top - bottom };
  const max = Math.max(1, ...shown.flatMap((s) => [s.planned ?? 0, s.done]), o.average ?? 0);
  const y = yScale(plot, max);
  const slot = plot.width / Math.max(1, shown.length);
  const gap = 2;
  const groups = shown.map((s, i) => {
    const middle = plot.x + slot * (i + 0.5);
    const bar = (value: number, side: -1 | 1) => {
      const start = side === -1 ? middle - gap / 2 - thickness : middle + gap / 2;
      return { x: mirrorSpan(start, thickness, o.width, dir), y: y(value), height: round(plot.y + plot.height - y(value)), value };
    };
    return { number: s.number, x: mirrorX(middle, o.width, dir), planned: s.planned === null ? null : bar(s.planned, -1), done: bar(s.done, 1) };
  });
  return { width: o.width, height, dir, plot, max, thickness, groups, average: o.average === null ? null : { y: y(o.average), value: o.average } };
}

// ---------------------------------------------------------------------------------------------
// The release's progress (the burnup)
// ---------------------------------------------------------------------------------------------

export interface BurnupInput {
  /** Sprint by sprint, then today: the release's scope and what of it was done. */
  points: readonly { day: string; scope: number; done: number; today: boolean }[];
  /** The likely date; null with too little data. */
  likely: string | null;
  /** The release's planned date, a tick on the axis. */
  planned: string | null;
  /** Its milestone's due date, a reference line. */
  due: string | null;
}

export interface BurnupLayout {
  width: number;
  height: number;
  dir: Dir;
  plot: PlotBox;
  max: number;
  /** The scope as a step line, muted. */
  scope: string;
  /** What was done, to today. */
  done: string;
  /** The forecast, dashed, from today's done to the scope at the likely date: the part up to the due date, and the part past it in red. */
  forecast: { path: string; latePath: string | null } | null;
  /**
   * The likely date's dot, and where its words go: under the dot, held on the side away from the edge
   * it would cross, and low enough to clear the dashed forecast where they run back over it, as on a
   * phone, where the forecast climbs steeply to the dot; above the dot when there is no room under it.
   */
  likely: { x: number; y: number; red: boolean; label: { y: number } } | null;
  planned: { x: number } | null;
  due: { x: number } | null;
  today: { x: number } | null;
  /** Each point, for touch: each opens the release's items. */
  points: { day: string; x: number; scopeY: number; doneY: number }[];
}

const BURNUP_PAD = { top: 18, bottom: 20, side: 8 } as const;

/**
 * The top of the likely date's words, in the drawing's own coordinates, worked out before the drawing
 * is mirrored for Arabic, where the same holds on the other side. The words hang under the dot. Held on
 * their end side, past the middle, they run back towards today, over the dashed forecast that climbs
 * from today's points done to the dot; they then go down until the forecast passes above them across
 * their whole width. With no room for them above the axis there, they go above the dot instead.
 */
function likelyLabelY(today: Point, dot: Point, width: number, plot: PlotBox, label: { width: number; height: number } | undefined): number {
  const under = dot.y + MARK.labelLine;
  if (!label || dot.x <= width / 2 || dot.x <= today.x) return under;
  const reach = Math.max(today.x, dot.x - label.width);
  const forecastY = dot.y + ((today.y - dot.y) * (dot.x - reach)) / (dot.x - today.x);
  const clear = Math.max(under, forecastY + MARK.labelGap);
  return clear + label.height <= plot.y + plot.height - MARK.labelGap ? clear : dot.y - MARK.labelLine - label.height;
}

export function layoutBurnup(
  o: BurnupInput & { width: number; drawing: Drawing; dir?: Dir; height?: number; likelyLabel?: { width: number; height: number } },
): BurnupLayout {
  const dir = o.dir ?? 'ltr';
  const height = o.height ?? AGILE_HEIGHTS.burnup[o.drawing];
  const plot: PlotBox = { x: BURNUP_PAD.side, y: BURNUP_PAD.top, width: o.width - 2 * BURNUP_PAD.side, height: height - BURNUP_PAD.top - BURNUP_PAD.bottom };
  const dates = [...o.points.map((p) => p.day), o.likely, o.planned, o.due].filter((d): d is string => !!d).map(dayNumber);
  const from = Math.min(...dates);
  const to = Math.max(from + 1, ...dates);
  const xOf = (iso: string) => plot.x + (plot.width * (dayNumber(iso) - from)) / (to - from);
  const max = Math.max(1, ...o.points.flatMap((p) => [p.scope, p.done]));
  const y = yScale(plot, max);

  const scope: Point[] = [];
  o.points.forEach((p, i) => {
    if (i > 0) scope.push({ x: xOf(p.day), y: y(o.points[i - 1]!.scope) });
    scope.push({ x: xOf(p.day), y: y(p.scope) });
  });
  const last = o.points.at(-1);
  if (last && o.likely && dayNumber(o.likely) > dayNumber(last.day)) scope.push({ x: xOf(o.likely), y: y(last.scope) });
  const todayPoint = o.points.find((p) => p.today) ?? null;

  let forecast: BurnupLayout['forecast'] = null;
  let likely: BurnupLayout['likely'] = null;
  if (todayPoint && o.likely) {
    const red = o.due !== null && o.likely > o.due;
    const a = { x: xOf(todayPoint.day), y: y(todayPoint.done) };
    const b = { x: xOf(o.likely), y: y(todayPoint.scope) };
    if (red && o.due! > todayPoint.day) {
      const t = (xOf(o.due!) - a.x) / (b.x - a.x);
      const split = { x: xOf(o.due!), y: a.y + (b.y - a.y) * t };
      forecast = { path: polyline([a, split], o.width, dir), latePath: polyline([split, b], o.width, dir) };
    } else forecast = red ? { path: '', latePath: polyline([a, b], o.width, dir) } : { path: polyline([a, b], o.width, dir), latePath: null };
    likely = { x: mirrorX(b.x, o.width, dir), y: b.y, red, label: { y: likelyLabelY(a, b, o.width, plot, o.likelyLabel) } };
  }
  return {
    width: o.width,
    height,
    dir,
    plot,
    max,
    scope: polyline(scope, o.width, dir),
    done: polyline(
      o.points.map((p) => ({ x: xOf(p.day), y: y(p.done) })),
      o.width,
      dir,
    ),
    forecast,
    likely,
    planned: o.planned ? { x: mirrorX(xOf(o.planned), o.width, dir) } : null,
    due: o.due ? { x: mirrorX(xOf(o.due), o.width, dir) } : null,
    today: todayPoint ? { x: mirrorX(xOf(todayPoint.day), o.width, dir) } : null,
    points: o.points.map((p) => ({ day: p.day, x: mirrorX(xOf(p.day), o.width, dir), scopeY: y(p.scope), doneY: y(p.done) })),
  };
}
