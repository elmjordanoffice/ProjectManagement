/**
 * The charts of continuous flow (docs/delivery-and-agile.md sections 14.2 and 14.3; docs/design-system.md
 * section 14.5; decision E60), one layout each, shared by the app and the exports:
 *
 * - Flow over time: one stacked bar per working day, its parts the board's columns from done at the
 *   base upward, with 2 px gaps between parts. Each column keeps one tone on every bar: the column the
 *   title names in `ink` (done when the title names none), every other in `ink-muted`; both reach 3:1
 *   against the card in either appearance. It is the cumulative flow diagram drawn as bars, because the
 *   visual language draws no filled areas. Each column's name and count sit at the end of its part on
 *   the last bar. The axis starts on the first day of continuous flow, names the first working day of
 *   each week, and marks today with the blue today line.
 * - Item age: one bar per item in progress, oldest first, labelled with its working days and its
 *   column; once ten items have finished, a reference line at the age by which 85 of every 100 were
 *   done, and an item older than that has its part past the line in amber. Bars are items, never people.
 *
 * Time and growth run with the reading direction, so right to left the same marks are mirrored; upward
 * stays upward. Every value comes from packages/domain; nothing here counts.
 */
import { mirrorSpan, mirrorX, round } from './geometry';
import { MARK, type Dir, type Drawing, type Role } from './sizes';

/** The heights each chart aims for, by drawing (section 14). */
export const FLOW_HEIGHTS = {
  overTime: { phone: 160, tablet: 200, desktop: 240 },
} as const;

/** How many weeks of flow over time each drawing shows: two on a phone, four on a tablet, eight on a desktop. */
export const FLOW_WEEKS: Readonly<Record<Drawing, number>> = { phone: 2, tablet: 4, desktop: 8 };

/** Bars 8 wide on a phone; wider screens give each day what the width allows, up to 16. */
const BAR_WIDTH = { phone: 8, max: 16 } as const;

// ---------------------------------------------------------------------------------------------
// Flow over time
// ---------------------------------------------------------------------------------------------

export interface FlowOverTimeInput {
  /** The board's columns in their order, each with its category. */
  columns: readonly { id: string; category: 'not_started' | 'in_progress' | 'done' }[];
  /** Each working day drawn, first to last: what each column held at its end, in the columns' order. */
  days: readonly { day: string; counts: readonly number[] }[];
  /** The column the title names, drawn in ink; null or absent when the title names none. */
  emphasis?: string | null;
  /** The first day of continuous flow: the axis names it, as it names the first day of each week. */
  since?: string | null;
}

export interface FlowOverTimeLayout {
  width: number;
  height: number;
  dir: Dir;
  plot: { x: number; y: number; width: number; height: number };
  max: number;
  barWidth: number;
  /** Each day's bar: its parts from the base upward, each with its column, count, place and colour role. */
  bars: { day: string; x: number; parts: { columnId: string; count: number; y: number; height: number; role: Role }[] }[];
  /** Each column's name and count beside its part of the last bar, spread so no two overlap. */
  labels: { columnId: string; count: number; x: number; y: number; anchor: 'start' | 'end' }[];
  /** The days named under the axis: the first day of each week, the first day of flow, and today. */
  ticks: { day: string; x: number; today: boolean }[];
  /** The today line, at the middle of today's bar; null when today is not a day drawn. */
  today: { x: number; y1: number; y2: number } | null;
}

/**
 * The colour of each column's part, the same on every bar: `ink` for the column the title names (done
 * when it names none), `ink-muted` for every other. Both reach 3:1 against the card in light and dark
 * appearance, where `fill` does not, and the 2 px gaps in the card's colour keep neighbours apart.
 */
export function flowRoles(columns: FlowOverTimeInput['columns'], emphasis: string | null = null): Map<string, Role> {
  const named = emphasis !== null && columns.some((c) => c.id === emphasis);
  return new Map(columns.map((c) => [c.id, (named ? c.id === emphasis : c.category === 'done') ? 'ink' : 'inkMuted'] as const));
}

const PAD = { top: 8, bottom: 20, side: 4 } as const;

/**
 * Flow over time, for the width it is given. `labelWidth` is the widest of the column labels, which the
 * layout keeps room for beside the last bar; `labelHeight` the height of one.
 */
export function layoutFlowOverTime(
  o: FlowOverTimeInput & { width: number; drawing: Drawing; dir?: Dir; height?: number; labelWidth?: number; labelHeight?: number; today?: string },
): FlowOverTimeLayout {
  const dir = o.dir ?? 'ltr';
  const height = o.height ?? FLOW_HEIGHTS.overTime[o.drawing];
  const room = (o.labelWidth ?? 0) + 2 * MARK.labelGap;
  const plot = { x: PAD.side, y: PAD.top, width: Math.max(1, o.width - 2 * PAD.side - room), height: height - PAD.top - PAD.bottom };
  const slots = Math.max(1, o.days.length);
  const slot = plot.width / slots;
  const barWidth = round(o.drawing === 'phone' ? Math.min(BAR_WIDTH.phone, slot) : Math.min(BAR_WIDTH.max, Math.max(BAR_WIDTH.phone, slot * 0.6)));
  const max = Math.max(1, ...o.days.map((d) => d.counts.reduce((a, b) => a + b, 0)));
  const unit = (plot.height - MARK.gap * Math.max(0, o.columns.length - 1)) / max;
  const roles = flowRoles(o.columns, o.emphasis ?? null);
  // From the base: done first, then the columns before it, last to first.
  const order = o.columns.map((c, i) => ({ c, i })).reverse();
  const bars = o.days.map((d, n) => {
    const x = mirrorSpan(plot.x + slot * n + (slot - barWidth) / 2, barWidth, o.width, dir);
    let base = plot.y + plot.height;
    const parts: FlowOverTimeLayout['bars'][number]['parts'] = [];
    for (const { c, i } of order) {
      const count = d.counts[i] ?? 0;
      if (count === 0) continue;
      const h = round(count * unit);
      if (parts.length > 0) base -= MARK.gap;
      parts.push({ columnId: c.id, count, y: round(base - h), height: h, role: roles.get(c.id)! });
      base -= h;
    }
    return { day: d.day, x, parts };
  });

  // The last bar's labels, each at the middle of its part, pushed apart from the base upward so none overlaps the one below.
  const last = bars.at(-1);
  const lineHeight = o.labelHeight ?? 16;
  const labels: FlowOverTimeLayout['labels'] = [];
  if (last) {
    const endX = dir === 'rtl' ? last.x - MARK.labelGap : last.x + barWidth + MARK.labelGap;
    let floor = plot.y + plot.height + lineHeight / 2;
    for (const p of last.parts) {
      const y = Math.min(p.y + p.height / 2, floor - lineHeight);
      labels.push({ columnId: p.columnId, count: p.count, x: round(endX), y: round(Math.max(plot.y, y)), anchor: dir === 'rtl' ? 'end' : 'start' });
      floor = y;
    }
  }

  // The axis names the first working day of each week, so its ticks fall a week apart, the first day of
  // continuous flow where the axis starts with it, and today.
  const at = (n: number) => round(mirrorX(plot.x + slot * n + slot / 2, o.width, dir));
  const todayAt = o.today === undefined ? -1 : o.days.findIndex((d) => d.day === o.today);
  const named = (n: number) =>
    n === todayAt || (n === 0 ? o.since != null && o.days[0]!.day === o.since : o.days[n - 1] !== undefined && weekBreak(o.days[n - 1]!.day, o.days[n]!.day));
  const ticks = o.days.map((d, n) => ({ day: d.day, n })).filter(({ n }) => named(n)).map(({ day, n }) => ({ day, x: at(n), today: n === todayAt }));
  const today = todayAt < 0 ? null : { x: at(todayAt), y1: plot.y, y2: plot.y + plot.height };
  return { width: o.width, height, dir, plot, max, barWidth, bars, labels, ticks: spaced(ticks, o.drawing === 'phone' ? 64 : 48), today };
}

/** Whether a gap of more than one day lies between two working days: a weekend, so a new week starts. */
function weekBreak(a: string, b: string): boolean {
  return Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`) > 86_400_000;
}

/** Ticks kept apart by at least `gap`: today's first, then the others from the first on. */
function spaced<T extends { x: number; today: boolean }>(ticks: readonly T[], gap: number): T[] {
  const kept: T[] = ticks.filter((t) => t.today);
  for (const t of ticks) if (!t.today && kept.every((k) => Math.abs(k.x - t.x) >= gap)) kept.push(t);
  return ticks.filter((t) => kept.includes(t));
}

// ---------------------------------------------------------------------------------------------
// Item age
// ---------------------------------------------------------------------------------------------

export interface ItemAgeInput {
  /** The items in progress, oldest first: each one's working days in progress and whether it is older than most. */
  items: readonly { id: string; days: number; olderThanMost: boolean }[];
  /** The age by which 85 of every 100 finished items were done; null before ten have finished. */
  line: number | null;
}

export interface ItemAgeLayout {
  width: number;
  height: number;
  dir: Dir;
  thickness: number;
  /** Where each row starts: its item's name above its bar. */
  rows: {
    id: string;
    nameY: number;
    barY: number;
    /** The part up to the reference line, in `ink`, and the part past it, in amber; physical x and width. */
    ink: { x: number; width: number };
    amber: { x: number; width: number } | null;
    /** The value's label, at the bar's end. */
    label: { x: number; anchor: 'start' | 'end' };
  }[];
  /** The reference line across every row, and where its label sits. */
  line: { x: number; y1: number; y2: number; labelY: number; anchor: 'start' | 'end' } | null;
}

/**
 * Item age, for the width it is given. `valueWidth` is the widest of the bars' labels, which the layout
 * keeps room for at the end; `nameHeight` the height of an item's name above its bar.
 */
export function layoutItemAge(
  o: ItemAgeInput & { width: number; drawing: Drawing; dir?: Dir; valueWidth?: number; nameHeight?: number; lineLabelHeight?: number; lineLabelWidth?: number },
): ItemAgeLayout {
  const dir = o.dir ?? 'ltr';
  const thickness = o.drawing === 'phone' ? 12 : 16;
  const nameHeight = o.nameHeight ?? 18;
  const lineLabel = o.line !== null ? (o.lineLabelHeight ?? 32) + MARK.labelGap : 0;
  const room = (o.valueWidth ?? 0) + MARK.labelGap;
  const span = Math.max(1, o.width - room);
  const max = Math.max(1, ...o.items.map((i) => i.days), o.line ?? 0);
  const x = (days: number) => (span * days) / max;
  const row = nameHeight + thickness + MARK.labelLine + MARK.labelGap;
  const rows = o.items.map((item, n) => {
    const top = lineLabel + n * row;
    const full = x(item.days);
    const cut = o.line !== null && item.olderThanMost ? x(o.line) : full;
    const end = full + MARK.labelGap;
    return {
      id: item.id,
      nameY: round(top),
      barY: round(top + nameHeight),
      ink: { x: mirrorSpan(0, cut, o.width, dir), width: round(cut) },
      amber: cut < full ? { x: mirrorSpan(cut, full - cut, o.width, dir), width: round(full - cut) } : null,
      label: { x: mirrorX(end, o.width, dir), anchor: (dir === 'rtl' ? 'end' : 'start') as 'start' | 'end' },
    };
  });
  const height = lineLabel + Math.max(1, o.items.length) * row;
  // The line's label runs from the line in the reading direction where it fits, else back from it.
  const lineX = o.line === null ? 0 : mirrorX(x(o.line), o.width, dir);
  const labelW = o.lineLabelWidth ?? 0;
  const forward: 'start' | 'end' = dir === 'rtl' ? 'end' : 'start';
  const fits = dir === 'rtl' ? lineX - labelW >= 0 : lineX + labelW <= o.width;
  const line = o.line === null ? null : { x: lineX, y1: lineLabel, y2: height - MARK.labelGap, labelY: 0, anchor: fits ? forward : forward === 'start' ? ('end' as const) : ('start' as const) };
  return { width: o.width, height, dir, thickness, rows, line };
}
