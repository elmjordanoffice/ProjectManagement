/**
 * The timeline's geometry: which days it covers at each zoom, where a date sits on screen (mirrored
 * for Arabic, where time runs right to left), the labels above it, and the elbows of link arrows.
 * Pure functions, so they are tested without a screen.
 */
import { intlTag, shortMonths, type Locale } from '@almodeer/i18n';

export type Zoom = 'weeks' | 'months' | 'quarters';

export const PX_PER_DAY: Record<Zoom, number> = { weeks: 28, months: 7, quarters: 2.4 };
export const ROW_HEIGHT = 36;
export const HEADER_HEIGHT = 52;
export const BAR_HEIGHT = 18;

const DAY_MS = 86_400_000;

export function dayNumber(iso: string): number {
  return Math.round(Date.parse(`${iso}T00:00:00Z`) / DAY_MS);
}

export function isoOf(day: number): string {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

function utc(day: number): Date {
  return new Date(day * DAY_MS);
}

/** The first day of the unit the date falls in, for aligning the timeline's edges. */
function startOfUnit(day: number, zoom: Zoom, weekStart: number): number {
  const d = utc(day);
  if (zoom === 'weeks') return day - ((d.getUTCDay() - weekStart + 7) % 7);
  const month = zoom === 'quarters' ? d.getUTCMonth() - (d.getUTCMonth() % 3) : d.getUTCMonth();
  return Math.round(Date.UTC(d.getUTCFullYear(), month, 1) / DAY_MS);
}

function addMonths(day: number, months: number): number {
  const d = utc(day);
  return Math.round(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1) / DAY_MS);
}

export interface Scale {
  zoom: Zoom;
  /** Day number of the first day drawn. */
  first: number;
  days: number;
  px: number;
  width: number;
  rtl: boolean;
  /** Where a day begins on screen; when time runs right to left, that is its right-hand edge. */
  edge(day: number): number;
  /** The screen span of the days from start to finish, both included. */
  span(startIso: string, finishIso: string): { x: number; width: number };
  /** The centre of a day. */
  centre(iso: string): number;
  /** The day under a point on screen. */
  dayAt(x: number): number;
  /** Logical (time-ordered) position to screen position. */
  physical(logicalX: number): number;
}

/**
 * Covers from a week before the earliest date to three weeks after the latest, widened to whole
 * weeks, months or quarters, so the edges fall on the labels above them.
 */
export function makeScale({ zoom, from, to, rtl, weekStart }: { zoom: Zoom; from: string; to: string; rtl: boolean; weekStart: number }): Scale {
  const first = startOfUnit(dayNumber(from) - 7, zoom, weekStart);
  const lastUnit = startOfUnit(dayNumber(to) + 21, zoom, weekStart);
  const end = zoom === 'weeks' ? lastUnit + 7 : addMonths(lastUnit, zoom === 'quarters' ? 3 : 1);
  const days = end - first;
  const px = PX_PER_DAY[zoom];
  const width = Math.round(days * px);
  const physical = (lx: number) => (rtl ? width - lx : lx);
  const logical = (day: number) => (day - first) * px;
  return {
    zoom,
    first,
    days,
    px,
    width,
    rtl,
    physical,
    edge: (day) => physical(logical(day)),
    span(startIso, finishIso) {
      const a = logical(dayNumber(startIso));
      const b = logical(dayNumber(finishIso) + 1);
      return { x: rtl ? width - b : a, width: Math.max(b - a, 0) };
    },
    centre: (iso) => physical(logical(dayNumber(iso)) + px / 2),
    dayAt: (x) => first + Math.floor((rtl ? width - x : x) / px),
  };
}

export interface Tick {
  /** Screen position of the tick's left edge, and its width. */
  x: number;
  width: number;
  label: string;
  day: number;
}

function fmt(locale: Locale, day: number, options: Intl.DateTimeFormatOptions): string {
  const text = new Intl.DateTimeFormat(intlTag(locale), { ...options, timeZone: 'UTC' }).format(utc(day));
  return options.month === 'short' ? shortMonths(locale, text) : text;
}

function units(scale: Scale, next: (day: number) => number, label: (day: number) => string, start = scale.first): Tick[] {
  const ticks: Tick[] = [];
  const last = scale.first + scale.days;
  for (let day = start; day < last; ) {
    const after = Math.min(next(day), last);
    const from = Math.max(day, scale.first);
    const a = (from - scale.first) * scale.px;
    const b = (after - scale.first) * scale.px;
    ticks.push({ x: scale.rtl ? scale.width - b : a, width: b - a, label: label(day), day: from });
    day = after;
  }
  return ticks;
}

/**
 * The two rows of labels above the timeline: weeks over days, months over weeks, or years over
 * months. The upper unit is always narrower than the screen, so a label is in view wherever it scrolls.
 */
export function ticks(scale: Scale, locale: Locale, weekStart: number): { top: Tick[]; bottom: Tick[] } {
  const monthStart = (day: number) => addMonths(day, 0);
  const nextMonth = (day: number) => addMonths(day, 1);
  if (scale.zoom === 'weeks') {
    return {
      top: units(scale, (d) => d + 7, (d) => fmt(locale, d, { day: 'numeric', month: 'long', year: 'numeric' })),
      bottom: units(scale, (d) => d + 1, (d) => fmt(locale, d, { day: 'numeric' })),
    };
  }
  if (scale.zoom === 'months') {
    const firstWeek = startOfUnit(scale.first, 'weeks', weekStart);
    return {
      top: units(scale, nextMonth, (d) => fmt(locale, d, { month: 'long', year: 'numeric' }), monthStart(scale.first)),
      bottom: units(scale, (d) => d + 7, (d) => fmt(locale, Math.max(d, scale.first), { day: 'numeric' }), firstWeek),
    };
  }
  const yearStart = Math.round(Date.UTC(utc(scale.first).getUTCFullYear(), 0, 1) / DAY_MS);
  return {
    top: units(scale, (d) => Math.round(Date.UTC(utc(d).getUTCFullYear() + 1, 0, 1) / DAY_MS), (d) => fmt(locale, d, { year: 'numeric' }), yearStart),
    bottom: units(scale, nextMonth, (d) => fmt(locale, d, { month: 'short' }), monthStart(scale.first)),
  };
}

export type LinkKind = 'FS' | 'SS' | 'FF' | 'SF';
export type Point = [number, number];

/**
 * The elbows of a link arrow in time order (logical x grows with time), from the predecessor's
 * edge to the successor's. The arrow always enters the successor's start from before it, or its
 * finish from after it, stepping around the bars when they overlap.
 */
export function route(
  type: LinkKind,
  pred: { start: number; end: number; y: number },
  succ: { start: number; end: number; y: number },
  rowHeight: number,
): Point[] {
  const gap = 8;
  const between = succ.y > pred.y ? pred.y + rowHeight / 2 : pred.y - rowHeight / 2;
  const fromEnd = type === 'FS' || type === 'FF';
  const toEnd = type === 'FF' || type === 'SF';
  const x0 = fromEnd ? pred.end : pred.start;
  const x1 = toEnd ? succ.end : succ.start;
  const out = fromEnd ? x0 + gap : x0 - gap;
  const into = toEnd ? x1 + gap : x1 - gap;
  if (type === 'SS') {
    const x = Math.min(x0, x1) - gap;
    return [[x0, pred.y], [x, pred.y], [x, succ.y], [x1, succ.y]];
  }
  if (type === 'FF') {
    const x = Math.max(x0, x1) + gap;
    return [[x0, pred.y], [x, pred.y], [x, succ.y], [x1, succ.y]];
  }
  // FS enters the start from before it; SF enters the finish from after it.
  const clear = toEnd ? out >= into : out <= into;
  if (clear) return [[x0, pred.y], [out, pred.y], [out, succ.y], [x1, succ.y]];
  return [[x0, pred.y], [out, pred.y], [out, between], [into, between], [into, succ.y], [x1, succ.y]];
}

/** An SVG path through the points, and an arrowhead at the last one pointing along the last segment. */
export function arrowPath(points: Point[], head = 5): { line: string; head: string } {
  const line = points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const [x, y] = points[points.length - 1]!;
  const [px, py] = points[points.length - 2] ?? [x - 1, y];
  const dx = Math.sign(x - px);
  const dy = Math.sign(y - py);
  const tip =
    dx !== 0
      ? `M${x} ${y} L${x - dx * head} ${y - head * 0.8} L${x - dx * head} ${y + head * 0.8} Z`
      : `M${x} ${y} L${x - head * 0.8} ${y - dy * head} L${x + head * 0.8} ${y - dy * head} Z`;
  return { line, head: tip };
}
