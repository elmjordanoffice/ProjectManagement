/**
 * The charts of work in sprints (docs/delivery-and-agile.md section 12; docs/design-system.md section
 * 14): the sprint burndown, done per sprint and the release's progress (the burnup), one layout each,
 * shared by the app and the exports. Lines, bars, dots and reference lines only: the visual language
 * draws no filled areas. Time and order run with the reading direction, so right to left the same
 * marks are mirrored; upward stays upward. Every value comes from packages/domain; nothing here counts.
 *
 * Each layout places its words as well as its marks, from the widths the caller measures and the
 * height of a line of labels, so the app and a report's files put every label in the same place: a
 * label sits 4 from its mark, with 8 between rows of labels (docs/design-system.md section 14.2).
 */
import { packLabels } from './milestones';
import { clamp, labelRoom, mirrorSpan, mirrorX, polyline, round, type Point } from './geometry';
import { MARK, type Dir, type Drawing } from './sizes';
import { dayNumber } from './time';

/** The heights each chart aims for, by drawing (section 12): its plot with a row of words over it and one under it. */
export const AGILE_HEIGHTS = {
  burndown: { phone: 160, tablet: 200, desktop: 240 },
  burnup: { phone: 140, tablet: 160, desktop: 200 },
  velocity: { phone: 160, tablet: 180, desktop: 200 },
} as const;

/** The height of a line of labels when the caller gives none: `caption` in the exports. */
const LINE = 16;

/** A plot's box inside the chart, with room for labels around it. */
export interface PlotBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Where a label goes: `x` is physical, and `anchor` says which of the label's edges is held there, as
 * an SVG text anchor does (start is its left edge, end its right, middle its centre); `y` is its top.
 */
export interface ChartLabel {
  x: number;
  y: number;
  anchor: 'start' | 'middle' | 'end';
}

const yScale = (plot: PlotBox, max: number) => (v: number) => round(plot.y + plot.height * (1 - (max === 0 ? 0 : v / max)));

/** The span a label takes across the chart, held at x by its anchor. */
const spanOf = (label: ChartLabel, width: number) =>
  label.anchor === 'start' ? { from: label.x, to: label.x + width } : label.anchor === 'end' ? { from: label.x - width, to: label.x } : { from: label.x - width / 2, to: label.x + width / 2 };

/** Whether two labels' boxes, each `line` high, overlap, or come closer across than `gap`. */
function clash(a: { label: ChartLabel; width: number }, b: { label: ChartLabel; width: number }, line: number, gap: number = MARK.labelGap): boolean {
  const sa = spanOf(a.label, a.width);
  const sb = spanOf(b.label, b.width);
  return sa.from < sb.to + gap && sb.from < sa.to + gap && a.label.y < b.label.y + line && b.label.y < a.label.y + line;
}

/**
 * Labels centred on their marks, most important first, each held inside the width and put in the first
 * of `rows` rows where it overlaps nothing, 8 apart; one with no room in any row is left out, its mark
 * keeping its place. A label pushed against either edge is held by that edge.
 */
function rowsOf(items: readonly { id: string; center: number; width: number }[], width: number, rows: number): Map<string, { anchor: ChartLabel['anchor']; x: number; row: number }> {
  const packed = packLabels(items, width, rows);
  const out = new Map<string, { anchor: ChartLabel['anchor']; x: number; row: number }>();
  for (const item of items) {
    const p = packed.get(item.id);
    if (!p) continue;
    if (p.align === 'left') out.set(item.id, { anchor: 'start', x: p.x, row: p.row });
    else if (p.align === 'right') out.set(item.id, { anchor: 'end', x: round(p.x + p.width), row: p.row });
    else out.set(item.id, { anchor: 'middle', x: round(p.x + p.width / 2), row: p.row });
  }
  return out;
}

/** The top of row `row` of labels, rows `line` high with 8 between them. */
const rowTop = (row: number, line: number) => row * (line + MARK.labelLine);
/** The height of `rows` rows of labels. */
const rowsHeight = (rows: number, line: number) => (rows <= 0 ? 0 : rows * line + (rows - 1) * MARK.labelLine);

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

/** The widths of the burndown's words, as the caller measures them. */
export interface BurndownLabelWidths {
  /** "+2 added 3 Mar". */
  added?: (amount: number, day: string) => number;
  /** "Today". */
  today?: number;
  /** A day under the axis: its date in full ("28 Feb"), or the number of its date alone ("1"). */
  day?: (day: string, full: boolean) => number;
  /** A value on the line: "19". */
  value?: (value: number) => number;
}

export interface BurndownLayout {
  width: number;
  /** The whole drawing, its words included. */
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
  /** Each addition: a step up at the start of its day, with its words over the plot where they have room. */
  steps: { day: string; amount: number; x: number; y1: number; y2: number; label: ChartLabel | null }[];
  /** The end of each working day so far, for touch: each opens what was done or added that day. */
  points: { day: string; value: number; x: number; y: number }[];
  start: { value: number; x: number; y: number };
  now: { value: number; x: number; y: number } | null;
  /** On a sprint no longer running, its last day's value: what it closed with. */
  end: { value: number; x: number; y: number } | null;
  /** The values written on the line, each over its point: at the start, at today, and at the close. */
  values: { at: 'start' | 'now' | 'end'; value: number; x: number; y: number; label: ChartLabel }[];
  /** "Late", under today's value, while the line past the last day is red. */
  late: ChartLabel | null;
  /** Today's line, in the middle of today's slot, from under its words "Today" down to the axis. */
  today: { x: number; y1: number; label: ChartLabel | null } | null;
  /** The end of the sprint's last day. */
  lastDay: { x: number };
  /**
   * The days named under the axis, in full or by their date's number. A phone names the first day,
   * today and the last, in full, on two rows where they would touch; a tablet names every day by its
   * date's number, with the month on the first day and on today; a desktop names every day in full.
   * A day whose words would touch a more important day's is left unnamed, keeping its place.
   */
  ticks: { day: string; x: number; full: boolean; label: ChartLabel }[];
}

/** The plot's height: the drawing's target less a row of words over it and one under it. */
const BURNDOWN_PAD = { top: 20, bottom: 20, side: 8 } as const;

export function layoutBurndown(
  o: BurndownInput & { width: number; drawing: Drawing; dir?: Dir; height?: number; line?: number; valueLine?: number; labelWidths?: BurndownLabelWidths },
): BurndownLayout {
  const dir = o.dir ?? 'ltr';
  const line = o.line ?? LINE;
  const valueLine = o.valueLine ?? line;
  const target = o.height ?? AGILE_HEIGHTS.burndown[o.drawing];
  const plotHeight = target - BURNDOWN_PAD.top - BURNDOWN_PAD.bottom;
  const axis = [...o.days, ...(o.after ?? [])];
  const slots = Math.max(1, axis.length);
  const plotWidth = o.width - 2 * BURNDOWN_PAD.side;
  const at = (slot: number) => BURNDOWN_PAD.side + (plotWidth * slot) / slots;
  const index = new Map(axis.map((d, i) => [d, i]));
  const addedOn = new Map(o.added.map((a) => [a.day, a.amount]));
  const todayIndex = o.today ? index.get(o.today) : undefined;
  const max = Math.max(1, o.start + o.added.reduce((a, s) => a + s.amount, 0), ...o.left.map((l) => l.left), o.now ?? 0);
  const room = (w: number | undefined) => labelRoom(w ?? 0);
  const valueWidth = (v: number) => labelRoom(o.labelWidths?.value?.(v) ?? String(v).length * 8);

  // Over the plot: "Today" first, then each addition's words, in up to two rows.
  const todayWidth = room(o.labelWidths?.today);
  const addedWidth = (a: { amount: number; day: string }) => room(o.labelWidths?.added?.(a.amount, a.day));
  const band = rowsOf(
    [
      ...(todayIndex !== undefined && todayWidth > 0 ? [{ id: 'today', center: mirrorX(at(todayIndex + 0.5), o.width, dir), width: todayWidth }] : []),
      ...o.added.filter((a) => index.has(a.day) && addedWidth(a) > 0).map((a) => ({ id: a.day, center: mirrorX(at(index.get(a.day)!), o.width, dir), width: addedWidth(a) })),
    ],
    o.width,
    2,
  );
  const bandRows = Math.max(0, ...[...band.values()].map((b) => b.row + 1));
  const bandLabel = (id: string): ChartLabel | null => {
    const b = band.get(id);
    return b ? { x: b.x, y: rowTop(b.row, line), anchor: b.anchor } : null;
  };
  const bandLabels = [...band.keys()].map((id) => ({ label: bandLabel(id)!, width: id === 'today' ? todayWidth : addedWidth(o.added.find((a) => a.day === id)!) }));

  const drawAt = (plotY: number) => {
    const plot: PlotBox = { x: BURNDOWN_PAD.side, y: plotY, width: plotWidth, height: plotHeight };
    const y = yScale(plot, max);
    const point = (slot: number, value: number) => ({ value, x: mirrorX(at(slot), o.width, dir), y: y(value) });
    const start = point(0, o.start);
    const now = o.now !== null && todayIndex !== undefined ? point(todayIndex + 0.5, o.now) : null;
    const lastLeft = [...o.left].reverse().find((l) => index.has(l.day));
    const end = now === null && o.today === null && lastLeft ? point(index.get(lastLeft.day)! + 1, lastLeft.left) : null;
    // A value sits over its point, held on the side away from the edge it would cross.
    const values = [{ ...start, at: 'start' as const }, ...(now ? [{ ...now, at: 'now' as const }] : []), ...(end && end.x !== start.x ? [{ ...end, at: 'end' as const }] : [])].map((p) => ({
      ...p,
      label: { x: p.x, y: round(p.y - MARK.labelGap - valueLine), anchor: p.x > o.width / 2 ? 'end' : 'start' } as ChartLabel,
    }));
    return { plot, y, start, now, end, values };
  };
  // The plot starts under the words over it, and lower still where a value's words would meet them.
  const first = drawAt(bandRows > 0 ? rowsHeight(bandRows, line) + MARK.labelGap : 0);
  const lower = Math.max(
    0,
    ...first.values.map((v) => {
      const meets = bandLabels.some((b) => clash({ label: v.label, width: valueWidth(v.value) }, b, Math.max(line, valueLine), MARK.labelLine));
      return (meets ? rowsHeight(bandRows, line) + MARK.labelLine : 0) - v.label.y;
    }),
  );
  const { plot, y, start, now, end, values } = lower > 0 ? drawAt(first.plot.y + lower) : first;
  const floor = plot.y + plot.height;

  // From the start of the first day: each day ends at its value, an addition stepping up at its day's start.
  const left: Point[] = [{ x: at(0), y: y(o.start) }];
  let current = o.start;
  for (const l of o.left) {
    const i = index.get(l.day);
    if (i === undefined) continue;
    const add = addedOn.get(l.day) ?? 0;
    if (add > 0) left.push({ x: at(i), y: y(current + add) });
    left.push({ x: at(i + 1), y: y(l.left) });
    current = l.left;
  }
  if (now && todayIndex !== undefined) {
    const add = addedOn.get(o.today!) ?? 0;
    if (add > 0) left.push({ x: at(todayIndex), y: y(current + add) });
    left.push({ x: at(todayIndex + 0.5), y: now.y });
  }
  const lastX = at(o.days.length);
  const within = left.filter((p) => p.x <= lastX + 1e-9);
  const beyond = left.filter((p) => p.x > lastX + 1e-9);
  const latePath = o.late && beyond.length > 0 ? polyline([within.at(-1)!, ...beyond], o.width, dir) : null;

  let before = o.start;
  const steps: BurndownLayout['steps'] = [];
  for (const l of o.left) {
    const add = addedOn.get(l.day);
    if (add) steps.push({ day: l.day, amount: add, x: mirrorX(at(index.get(l.day)!), o.width, dir), y1: y(before), y2: y(before + add), label: bandLabel(l.day) });
    before = l.left;
  }

  // Under the axis, most important first: today, the first and the last day, then the rest in order.
  const named = (i: number) => o.drawing !== 'phone' || i === 0 || i === o.days.length - 1 || i === todayIndex;
  const full = (i: number) => o.drawing !== 'tablet' || i === 0 || i === todayIndex;
  const rank = (i: number) => (i === todayIndex ? 0 : i === 0 || i === o.days.length - 1 ? 1 : 2);
  const candidates = axis
    .map((day, i) => ({ day, i }))
    .filter(({ i }) => named(i))
    .sort((a, b) => rank(a.i) - rank(b.i) || a.i - b.i);
  const dayWidth = (day: string, isFull: boolean) => labelRoom(o.labelWidths?.day?.(day, isFull) ?? (isFull ? 40 : 14));
  const placed = rowsOf(
    candidates.map(({ day, i }) => ({ id: day, center: mirrorX(at(i + 0.5), o.width, dir), width: dayWidth(day, full(i)) })),
    o.width,
    o.drawing === 'phone' ? 2 : 1,
  );
  const axisTop = round(floor + MARK.labelGap);
  const ticks = axis.flatMap((day, i) => {
    const p = placed.get(day);
    return p ? [{ day, x: mirrorX(at(i + 0.5), o.width, dir), full: full(i), label: { x: p.x, y: round(axisTop + rowTop(p.row, line)), anchor: p.anchor } as ChartLabel }] : [];
  });
  const axisRows = Math.max(1, ...[...placed.values()].map((p) => p.row + 1));

  const todayLabel = bandLabel('today');
  return {
    width: o.width,
    height: round(axisTop + rowsHeight(axisRows, line)),
    dir,
    plot,
    max,
    dayX: Array.from({ length: slots + 1 }, (_, i) => mirrorX(at(i), o.width, dir)),
    path: polyline(within, o.width, dir),
    latePath,
    ideal: { x1: start.x, y1: start.y, x2: mirrorX(lastX, o.width, dir), y2: y(0) },
    steps,
    points: o.left.filter((l) => index.has(l.day)).map((l) => ({ day: l.day, value: l.left, x: mirrorX(at(index.get(l.day)! + 1), o.width, dir), y: y(l.left) })),
    start,
    now,
    end,
    values,
    late: latePath && now ? { x: now.x, y: round(now.y + MARK.labelGap), anchor: now.x > o.width / 2 ? 'end' : 'start' } : null,
    today:
      todayIndex === undefined
        ? null
        : { x: mirrorX(at(todayIndex + 0.5), o.width, dir), y1: todayLabel ? round(todayLabel.y + line) : round(plot.y - MARK.labelGap), label: todayLabel },
    lastDay: { x: mirrorX(lastX, o.width, dir) },
    ticks,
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

/** The widths of done per sprint's words, as the caller measures them. */
export interface VelocityLabelWidths {
  /** A bar's value: naming its bar over the first sprint's on a tablet or desktop ("Planned 16", "Done 13"), a number elsewhere. */
  value?: (value: number, bar: 'planned' | 'done', named: boolean) => number;
  /** "Average of the last three: 16". */
  average?: number;
  /** "Planned · Done", under the first sprint on a phone. */
  key?: number;
}

export interface VelocityLayout {
  width: number;
  /** The whole drawing, its words included. */
  height: number;
  dir: Dir;
  plot: PlotBox;
  max: number;
  /** Bar thickness: 12 on a phone, 16 wider. */
  thickness: number;
  /**
   * Each sprint's two bars: what it held at its start, drawn as an outline, and what was done, filled,
   * so the two differ by shape and not by shade alone; planned on the start side.
   */
  groups: {
    number: number;
    /** The group's middle, where its sprint is named. */
    x: number;
    planned: { x: number; y: number; height: number; value: number } | null;
    done: { x: number; y: number; height: number; value: number };
  }[];
  /**
   * Each bar's value over it, centred on the bar. Over the first sprint's bars on a tablet or desktop
   * the words name the bar ("Planned 16", "Done 13"). Where a sprint's two would touch, the taller
   * bar's go a row higher.
   */
  values: { key: string; bar: 'planned' | 'done'; value: number; named: boolean; label: ChartLabel }[];
  /** The reference line at the average, its words at the line's end, or over the chart where a value is in their way. */
  average: { y: number; value: number; label: ChartLabel } | null;
  /** Each sprint's name under its bars, with its dates under the name on a desktop. */
  names: { number: number; label: ChartLabel }[];
  /** "Planned · Done", under the first sprint's name on a phone, whose bars are too narrow to name. */
  key: ChartLabel | null;
}

/** The plot's height: the drawing's target less a row of words over it and one under it. */
const VELOCITY_PAD = { top: 18, bottom: 20, side: 8 } as const;

export function layoutVelocity(o: VelocityInput & { width: number; drawing: Drawing; dir?: Dir; height?: number; line?: number; labelWidths?: VelocityLabelWidths }): VelocityLayout {
  const dir = o.dir ?? 'ltr';
  const line = o.line ?? LINE;
  const target = o.height ?? AGILE_HEIGHTS.velocity[o.drawing] + (o.drawing === 'desktop' ? 16 : 0);
  const shown = o.drawing === 'phone' ? o.sprints.slice(-3) : o.sprints.slice(-6);
  const thickness = o.drawing === 'phone' ? 12 : 16;
  const nameLines = o.drawing === 'desktop' ? 2 : 1;
  const plotHeight = target - VELOCITY_PAD.top - VELOCITY_PAD.bottom - (nameLines - 1) * 16;
  const max = Math.max(1, ...shown.flatMap((s) => [s.planned ?? 0, s.done]), o.average ?? 0);

  const drawAt = (plotY: number) => {
    const plot: PlotBox = { x: VELOCITY_PAD.side, y: plotY, width: o.width - 2 * VELOCITY_PAD.side, height: plotHeight };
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
    // Each value over its bar; a sprint's two a row apart where they would touch.
    const values = groups.flatMap((g, i) => {
      const named = o.drawing !== 'phone' && i === 0;
      const pair = (['planned', 'done'] as const).flatMap((bar) => {
        const b = g[bar];
        if (!b) return [];
        const width = labelRoom(o.labelWidths?.value?.(b.value, bar, named) ?? String(b.value).length * 8);
        return [{ key: `${g.number}${bar}`, bar, value: b.value, named, width, label: { x: round(b.x + thickness / 2), y: round(b.y - MARK.labelGap - line), anchor: 'middle' } as ChartLabel }];
      });
      const [a, b] = pair;
      if (a && b) {
        // Words wider than their bar that reach over the other bar go over that bar's top as well, so no bar runs into them.
        for (const [mine, other] of [
          [a, g.done],
          [b, g.planned!],
        ] as const) {
          const span = spanOf(mine.label, mine.width);
          const over = Math.min(span.to, other.x + thickness) - Math.max(span.from, other.x);
          if (over > 2) mine.label = { ...mine.label, y: round(Math.min(mine.label.y, other.y - MARK.labelGap - line)) };
        }
        if (clash(a, b, line + MARK.labelLine)) {
          const [higher, lower] = a.label.y <= b.label.y ? [a, b] : [b, a];
          higher.label = { ...higher.label, y: round(lower.label.y - line - MARK.labelLine) };
        }
      }
      return pair;
    });
    // The average's words at the end of its line, or over everything where a value is in their way.
    let average: VelocityLayout['average'] = null;
    if (o.average !== null) {
      const ay = y(o.average);
      const width = labelRoom(o.labelWidths?.average ?? 0);
      const at: ChartLabel = { x: dir === 'rtl' ? plot.x : plot.x + plot.width, y: round(ay - MARK.labelGap - line), anchor: dir === 'rtl' ? 'start' : 'end' };
      const blocked = width > 0 && values.some((v) => clash({ label: at, width }, v, line));
      const highest = Math.min(...values.map((v) => v.label.y));
      average = { y: ay, value: o.average, label: blocked ? { ...at, y: round(highest - line - MARK.labelLine) } : at };
    }
    return { plot, groups, values, average };
  };
  const first = drawAt(VELOCITY_PAD.top);
  const top = Math.min(0, ...first.values.map((v) => v.label.y), first.average?.label.y ?? 0);
  const { plot, groups, values, average } = top < 0 ? drawAt(VELOCITY_PAD.top - top) : first;
  const floor = plot.y + plot.height;
  const names = groups.map((g) => ({ number: g.number, label: { x: g.x, y: round(floor + MARK.labelGap), anchor: 'middle' } as ChartLabel }));
  const keyWidth = labelRoom(o.labelWidths?.key ?? 0);
  const firstGroup = groups[0];
  const key: ChartLabel | null =
    o.drawing === 'phone' && firstGroup && keyWidth > 0
      ? { x: round(clamp(firstGroup.x, keyWidth / 2, o.width - keyWidth / 2)), y: round(floor + MARK.labelGap + nameLines * line + MARK.labelLine), anchor: 'middle' }
      : null;
  return {
    width: o.width,
    height: round(key ? key.y + line : floor + MARK.labelGap + nameLines * line),
    dir,
    plot,
    max,
    thickness,
    groups,
    values: values.map(({ key: k, bar, value, named, label }) => ({ key: k, bar, value, named, label })),
    average,
    names,
    key,
  };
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
  /** The sprints' last days, the axis's marks: the sprints held and planned, then those the forecast lays out to the likely date. */
  sprints?: readonly { number: number; endsOn: string }[];
}

/** The widths of the release progress chart's words, as the caller measures them. */
export interface BurnupLabelWidths {
  /** "29 Apr 2027 · Clause 3.2". */
  due?: number;
  /** "Today". */
  today?: number;
  /** "96 points", at the scope line's end. */
  scope?: number;
  /** "60", what was done by today. */
  done?: number;
  /** "Sprint 4", under its last day. */
  sprint?: (number: number) => number;
}

export interface BurnupLayout {
  width: number;
  /** The whole drawing, its words included. */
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
   * phone, where the forecast climbs steeply to the dot. With no room for them there above the axis,
   * they go over the scope line beside the dot, and the scope's words to the line's start.
   */
  likely: { x: number; y: number; red: boolean; label: ChartLabel } | null;
  /** The planned date's tick on the axis, its words under the sprints' names. */
  planned: { x: number; label: ChartLabel } | null;
  /** The due date's line, from under its words, over the plot, down to the axis. */
  due: { x: number; y1: number; label: ChartLabel } | null;
  /** Today's line, from under "Today", in the link blue, down to the axis. */
  today: { x: number; y1: number; label: ChartLabel | null } | null;
  /** "96 points", over the scope line at its end. */
  scopeLabel: ChartLabel | null;
  /** What was done by today, over today's point, running back along the line done. */
  doneLabel: ChartLabel | null;
  /**
   * The sprints' last days on the axis, each a tick, named under it: on a phone only the first sprint,
   * today's and the likely one; wider, every sprint whose name has room, those three first.
   */
  sprints: { number: number; x: number; label: ChartLabel | null }[];
  /** Each point, for touch: each opens the release's items. */
  points: { day: string; x: number; scopeY: number; doneY: number }[];
}

/** The plot's height: the drawing's target less a row of words over it and one under it. */
const BURNUP_PAD = { top: 18, bottom: 20, side: 8 } as const;

/**
 * The top of the likely date's words, in the drawing's own coordinates, worked out before the drawing
 * is mirrored for Arabic, where the same holds on the other side. The words hang under the dot. Held on
 * their end side, past the middle, they run back towards today, over the dashed forecast that climbs
 * from today's points done to the dot; they then go down until the forecast passes above them across
 * their whole width. Null when that leaves them no room above the axis.
 */
function likelyLabelY(today: Point, dot: Point, width: number, plot: PlotBox, label: { width: number; height: number } | undefined): number | null {
  const under = dot.y + MARK.labelLine;
  if (!label || dot.x <= width / 2 || dot.x <= today.x) return under;
  const reach = Math.max(today.x, dot.x - label.width);
  const forecastY = dot.y + ((today.y - dot.y) * (dot.x - reach)) / (dot.x - today.x);
  const clear = Math.max(under, forecastY + MARK.labelGap);
  return clear + label.height <= plot.y + plot.height - MARK.labelGap ? clear : null;
}

export function layoutBurnup(
  o: BurnupInput & { width: number; drawing: Drawing; dir?: Dir; height?: number; line?: number; likelyLabel?: { width: number; height: number }; labelWidths?: BurnupLabelWidths },
): BurnupLayout {
  const dir = o.dir ?? 'ltr';
  const line = o.line ?? LINE;
  const target = o.height ?? AGILE_HEIGHTS.burnup[o.drawing];
  const plotWidth = o.width - 2 * BURNUP_PAD.side;
  const dates = [...o.points.map((p) => p.day), o.likely, o.planned, o.due].filter((d): d is string => !!d).map(dayNumber);
  const from = Math.min(...dates);
  const to = Math.max(from + 1, ...dates);
  const xOf = (iso: string) => BURNUP_PAD.side + (plotWidth * (dayNumber(iso) - from)) / (to - from);
  const phys = (x: number) => mirrorX(x, o.width, dir);
  const max = Math.max(1, ...o.points.flatMap((p) => [p.scope, p.done]));
  const room = (w: number | undefined) => labelRoom(w ?? 0);
  const todayPoint = o.points.find((p) => p.today) ?? null;
  const last = o.points.at(-1);
  /** Words held at x running back towards the start (in the drawing's own coordinates), or forwards where they would cross the edge. */
  const backFrom = (x: number, width: number, y: number): ChartLabel => {
    const back = x - width >= 0;
    return { x: phys(x), y: round(y), anchor: back === (dir === 'ltr') ? 'end' : 'start' };
  };
  /** Words beside a mark, on the side away from the edge they would cross, as the exports' drawings choose it. */
  const beside = (x: number, y: number): ChartLabel => ({ x: phys(x), y: round(y), anchor: phys(x) > o.width / 2 ? 'end' : 'start' });

  // Over the plot: "Today" over today's line and the due date's words at its line, a row apart where they would touch.
  const todayX = todayPoint ? xOf(todayPoint.day) : null;
  const dueX = o.due ? xOf(o.due) : null;
  const overItems: { id: 'today' | 'due'; label: ChartLabel; width: number }[] = [];
  const todayWidth = room(o.labelWidths?.today);
  const dueWidth = room(o.labelWidths?.due);
  if (todayX !== null && todayWidth > 0) overItems.push({ id: 'today', label: { x: round(clamp(phys(todayX), todayWidth / 2, o.width - todayWidth / 2)), y: 0, anchor: 'middle' }, width: todayWidth });
  if (dueX !== null) overItems.push({ id: 'due', label: beside(dueX, 0), width: dueWidth });
  const over = new Map<'today' | 'due', ChartLabel>();
  for (const item of overItems) {
    let row = 0;
    const taken = (r: number) => overItems.some((other) => over.has(other.id) && clash({ label: { ...item.label, y: rowTop(r, line) }, width: item.width }, { label: over.get(other.id)!, width: other.width }, line, MARK.labelLine));
    while (taken(row)) row++;
    over.set(item.id, { ...item.label, y: rowTop(row, line) });
  }
  const overRows = Math.max(0, ...[...over.values()].map((l) => Math.round(l.y / (line + MARK.labelLine)) + 1));
  // Then a row for the scope's words, just over the plot.
  const plotY = (overRows > 0 ? rowsHeight(overRows, line) + MARK.labelLine : 0) + line + MARK.labelGap;
  const plot: PlotBox = { x: BURNUP_PAD.side, y: plotY, width: plotWidth, height: target - BURNUP_PAD.top - BURNUP_PAD.bottom };
  const y = yScale(plot, max);
  const floor = plot.y + plot.height;

  const scope: Point[] = [];
  o.points.forEach((p, i) => {
    if (i > 0) scope.push({ x: xOf(p.day), y: y(o.points[i - 1]!.scope) });
    scope.push({ x: xOf(p.day), y: y(p.scope) });
  });
  if (last && o.likely && dayNumber(o.likely) > dayNumber(last.day)) scope.push({ x: xOf(o.likely), y: y(last.scope) });

  // The scope's words over the line's end, clear of the likely date's dot there.
  const scopeEnd = scope.at(-1) ?? null;
  const scopeWidth = room(o.labelWidths?.scope);
  let scopeLabel: ChartLabel | null = scopeEnd && scopeWidth > 0 ? backFrom(scopeEnd.x - MARK.labelGap - 2, scopeWidth, scopeEnd.y - MARK.labelGap - line) : null;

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
    const under = likelyLabelY(a, b, o.width, plot, o.likelyLabel);
    let label: ChartLabel;
    if (under !== null) label = beside(b.x, under);
    else {
      label = backFrom(b.x, o.likelyLabel?.width ?? 0, b.y - MARK.labelGap - (o.likelyLabel?.height ?? line));
      if (scopeLabel) scopeLabel = { x: phys(plot.x), y: scopeLabel.y, anchor: dir === 'ltr' ? 'start' : 'end' };
    }
    likely = { x: phys(b.x), y: b.y, red, label };
  }

  const doneWidth = room(o.labelWidths?.done);
  let doneLabel: ChartLabel | null = todayPoint && todayX !== null && doneWidth > 0 ? backFrom(todayX - MARK.labelGap, doneWidth, y(todayPoint.done) - MARK.labelGap - line) : null;
  if (doneLabel && scopeLabel && clash({ label: doneLabel, width: doneWidth }, { label: scopeLabel, width: scopeWidth }, line)) doneLabel = null;

  // Under the axis: the sprints' names, the first, today's and the likely one first; then the planned date.
  const inRange = (o.sprints ?? []).filter((s) => dayNumber(s.endsOn) >= from && dayNumber(s.endsOn) <= to);
  const todaySprint = todayPoint ? inRange.find((s) => s.endsOn >= todayPoint.day) : undefined;
  const likelySprint = o.likely ? inRange.find((s) => s.endsOn >= o.likely!) : undefined;
  const key = new Set([inRange[0]?.number, todaySprint?.number, likelySprint?.number]);
  const sprintWidth = (n: number) => room(o.labelWidths?.sprint?.(n));
  const named = rowsOf(
    inRange
      .filter((s) => sprintWidth(s.number) > 0 && (o.drawing !== 'phone' || key.has(s.number)))
      .sort((a, b) => Number(!key.has(a.number)) - Number(!key.has(b.number)) || a.number - b.number)
      .map((s) => ({ id: String(s.number), center: phys(xOf(s.endsOn)), width: sprintWidth(s.number) })),
    o.width,
    1,
  );
  const axisTop = round(floor + MARK.labelGap);
  const sprints = inRange.map((s) => {
    const n = named.get(String(s.number));
    return { number: s.number, x: phys(xOf(s.endsOn)), label: n ? ({ x: n.x, y: axisTop, anchor: n.anchor } as ChartLabel) : null };
  });
  const nameRows = sprints.some((s) => s.label) ? 1 : 0;
  const planned = o.planned ? { x: phys(xOf(o.planned)), label: beside(xOf(o.planned), axisTop + rowTop(nameRows, line)) } : null;

  const dueLabel = over.get('due');
  const todayLabel = over.get('today') ?? null;
  return {
    width: o.width,
    height: round(axisTop + rowsHeight(Math.max(1, nameRows + (planned ? 1 : 0)), line)),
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
    planned,
    due: dueX === null || !dueLabel ? null : { x: phys(dueX), y1: dueWidth > 0 ? round(dueLabel.y + line) : plot.y, label: dueLabel },
    today: todayX === null ? null : { x: phys(todayX), y1: todayLabel ? round(todayLabel.y + line) : plot.y, label: todayLabel },
    scopeLabel,
    doneLabel,
    sprints,
    points: o.points.map((p) => ({ day: p.day, x: phys(xOf(p.day)), scopeY: y(p.scope), doneY: y(p.done) })),
  };
}
