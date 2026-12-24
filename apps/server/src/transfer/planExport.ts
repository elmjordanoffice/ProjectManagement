/**
 * The Project plan as a file (UX-41): a PDF of the task list beside the timeline, for the dates,
 * timescale and language the person chose, with the critical path and the baseline when asked; or
 * an Excel file with every row of the plan. Both are made from the plan as the person sees it, so a
 * file never shows more than the screen does. The PDF is printed by the same headless Chromium as
 * the plan documents, with IBM Plex Sans Arabic embedded; in Arabic the page and the timeline run
 * right to left.
 */
import { writeXlsx, type WriteCell } from '@almodeer/documents';
import type { Finish } from '@almodeer/domain';
import { createCalendar } from '@almodeer/schedule';
import { crimson } from '@almodeer/tokens';
import { expectedText, finishLine, formatDate, formatNumber, interpolate, messages, pluralise, shortMonths, textDirection, type Locale } from '@almodeer/i18n';
import type { PlanSnapshot, PlanTaskView } from '../plan/snapshot';
import { fonts } from '../exports/render';

export const PLAN_FORMATS = ['pdf', 'xlsx'] as const;
export type PlanFormat = (typeof PLAN_FORMATS)[number];
export const ZOOMS = ['weeks', 'months', 'quarters'] as const;
export type Zoom = (typeof ZOOMS)[number];

export const PLAN_MEDIA_TYPES: Record<PlanFormat, string> = {
  pdf: 'application/pdf',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

export interface PlanPdfOptions {
  language: Locale;
  /** The first and last day shown; null for the whole plan. */
  from: string | null;
  to: string | null;
  zoom: Zoom;
  critical: boolean;
  baseline: boolean;
}

export interface PlanExportSource {
  snapshot: PlanSnapshot;
  project: { name: string; code: string; client: string | null };
  /** Unfinished tasks still planned before today: the dates then assume that work catches up. */
  lateWork: number;
  /** When the project is expected to finish, as every page says it; null for someone who may not read it. */
  finish: Finish | null;
}

const DAY_MS = 86_400_000;
const dayNumber = (iso: string) => Math.round(Date.parse(`${iso}T00:00:00Z`) / DAY_MS);
const isoOf = (day: number) => new Date(day * DAY_MS).toISOString().slice(0, 10);
const utc = (day: number) => new Date(day * DAY_MS);
const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** "Tariq H." for the timeline, as the screen labels bars. */
const shortName = (name: string) => {
  const parts = name.trim().split(/\s+/);
  return parts.length < 2 ? name : `${parts[0]} ${parts[parts.length - 1]!.charAt(0)}.`;
};

/** The whole plan's dates: from its start to the later of its finish and the contract's. */
export function wholeRange(snapshot: PlanSnapshot): { from: string; to: string } {
  const ends = [snapshot.projectFinish, ...(snapshot.contractFinish ? [snapshot.contractFinish] : [])].sort();
  return { from: snapshot.projectStart, to: ends[ends.length - 1]! };
}

/** The rows a PDF shows: the tasks that fall at least partly in the dates, in the plan's order. */
export function rowsInRange(tasks: readonly PlanTaskView[], from: string, to: string): PlanTaskView[] {
  return tasks.filter((t) => t.start <= to && t.finish >= from);
}

/** The first day of the week, month or quarter the day falls in. */
function unitStart(day: number, zoom: Zoom, weekStart: number): number {
  const d = utc(day);
  if (zoom === 'weeks') return day - ((d.getUTCDay() - weekStart + 7) % 7);
  const month = zoom === 'quarters' ? d.getUTCMonth() - (d.getUTCMonth() % 3) : d.getUTCMonth();
  return Math.round(Date.UTC(d.getUTCFullYear(), month, 1) / DAY_MS);
}
const addMonths = (day: number, n: number) => {
  const d = utc(day);
  return Math.round(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1) / DAY_MS);
};
const nextUnit = (day: number, zoom: Zoom) => (zoom === 'weeks' ? day + 7 : addMonths(day, zoom === 'quarters' ? 3 : 1));

/** The days the timeline covers: the chosen dates widened to whole weeks, months or quarters. */
export function timelineSpan(from: string, to: string, zoom: Zoom, weekStart: number): { first: number; days: number } {
  const first = unitStart(dayNumber(from), zoom, weekStart);
  const end = nextUnit(unitStart(dayNumber(to), zoom, weekStart), zoom);
  return { first, days: end - first };
}

interface Tick {
  start: number;
  end: number;
  labels: string[];
}

function fmt(language: Locale, day: number, options: Intl.DateTimeFormatOptions): string {
  const text = new Intl.DateTimeFormat(language === 'ar' ? 'ar-u-nu-latn-ca-gregory' : 'en-GB', { ...options, timeZone: 'UTC' }).format(utc(day));
  // Short months as the app writes them: "Sep" beside "Aug".
  return options.month === 'short' ? shortMonths(language, text) : text;
}

/**
 * The two rows of labels above the timeline, as the plan screen draws them: weeks over days, months
 * over weeks, or years over months. Each label comes longest first. When the chosen dates make days
 * too narrow to number, the weeks timescale shows months over weeks instead.
 */
function ticks(zoom: Zoom, first: number, days: number, mmPerDay: number, language: Locale, weekStart: number): { top: Tick[]; bottom: Tick[] } {
  const last = first + days;
  const walk = (start: number, next: (d: number) => number, labels: (d: number) => string[]): Tick[] => {
    const out: Tick[] = [];
    for (let d = start; d < last; d = next(d)) out.push({ start: Math.max(d, first), end: Math.min(next(d), last), labels: labels(Math.max(d, first)) });
    return out;
  };
  const nextMonth = (d: number) => addMonths(d, 1);
  const monthStart = addMonths(first, 0);
  const weekStartDay = unitStart(first, 'weeks', weekStart);
  const months = () => walk(monthStart, nextMonth, (d) => [fmt(language, d, { month: 'long', year: 'numeric' }), fmt(language, d, { month: 'short', year: 'numeric' }), fmt(language, d, { month: 'short' })]);
  const weeks = (labels: (d: number) => string[]) => walk(weekStartDay, (d) => d + 7, labels);
  if (zoom === 'weeks' && mmPerDay >= 3.2) {
    return {
      top: weeks((d) => [fmt(language, d, { day: 'numeric', month: 'long', year: 'numeric' }), fmt(language, d, { day: 'numeric', month: 'short' }), fmt(language, d, { day: 'numeric' })]),
      bottom: walk(first, (d) => d + 1, (d) => [fmt(language, d, { day: 'numeric' })]),
    };
  }
  if (zoom === 'weeks') return { top: months(), bottom: weeks((d) => [fmt(language, d, { day: 'numeric', month: 'short' }), fmt(language, d, { day: 'numeric' })]) };
  if (zoom === 'months') return { top: months(), bottom: weeks((d) => [fmt(language, d, { day: 'numeric' })]) };
  const yearStart = Math.round(Date.UTC(utc(first).getUTCFullYear(), 0, 1) / DAY_MS);
  return {
    top: walk(yearStart, (d) => Math.round(Date.UTC(utc(d).getUTCFullYear() + 1, 0, 1) / DAY_MS), (d) => [fmt(language, d, { year: 'numeric' })]),
    bottom: walk(monthStart, nextMonth, (d) => [fmt(language, d, { month: 'short' }), fmt(language, d, { month: 'narrow' })]),
  };
}

// ---------------------------------------------------------------------------------------------
// The PDF: an A4 page across, the task list on the reading side, the timeline beside it.

/** Millimetres. The page's printable area is 263 by 172 (A4 across, less the margins the printer leaves). */
const PAGE = { height: 171, rowHeight: 5.5, headerHeight: 9, firstRows: 22, laterRows: 26 } as const;
const GRID = { row: 8, name: 60, duration: 15, start: 19, finish: 19 } as const;
/**
 * On a plan with sprints the task list also gives each row's kind, sprint and the team's estimate, in
 * columns of their own, and the name gives up the room (docs/delivery-and-agile.md section 17.1).
 */
const SPRINT_GRID = { row: 8, name: 40, kind: 13, sprint: 14, estimate: 14, duration: 15, start: 19, finish: 19 } as const;
const gridWidthOf = (sprints: boolean) => (sprints ? Object.values(SPRINT_GRID) : Object.values(GRID)).reduce((n, w) => n + w, 0);
/** The height of the lane of sprints under the timeline's labels. */
const LANE_HEIGHT = 6;
/** The width of a character of the small labels, for deciding which label fits. */
const CHAR_MM = 1.35;
/** A little more than the average width of a character of a task's name, so a name that might not fit on one line is set on two. */
const NAME_CHAR_MM = 1.3;
/** How far each outline level indents a name, and the cell's padding on each side. */
const INDENT_MM = 2.6;
const CELL_PAD_MM = 1.2;

const COLOUR = { ink: '#1D1D1F', muted: '#5B5B66', line: '#D2D2D7', faint: '#F1F1F4', red: crimson.light.mark, today: '#0066CC', baseline: '#8E8E93' };

/** The elbows of a link arrow in time order, from the predecessor's edge to the successor's, as the screen draws them. */
function route(type: 'FS' | 'SS' | 'FF' | 'SF', pred: { start: number; end: number; y: number }, succ: { start: number; end: number; y: number }, rowHeight: number): [number, number][] {
  const gap = 1.6;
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
  const clear = toEnd ? out >= into : out <= into;
  if (clear) return [[x0, pred.y], [out, pred.y], [out, succ.y], [x1, succ.y]];
  return [[x0, pred.y], [out, pred.y], [out, between], [into, between], [into, succ.y], [x1, succ.y]];
}

interface Geometry {
  first: number;
  days: number;
  mmPerDay: number;
  rtl: boolean;
  /** The timeline's width in millimetres. */
  width: number;
  /** Screen x of a logical (time-ordered) position. */
  x: (logical: number) => number;
  /** Logical span of the days from start to finish, both included, clipped to the timeline. */
  span: (start: string, finish: string) => { a: number; b: number } | null;
}

function geometry(first: number, days: number, rtl: boolean, width: number): Geometry {
  const mmPerDay = width / days;
  return {
    first,
    days,
    mmPerDay,
    rtl,
    width,
    x: (l) => (rtl ? width - l : l),
    span: (start, finish) => {
      const a = Math.max(0, (dayNumber(start) - first) * mmPerDay);
      const b = Math.min(width, (dayNumber(finish) + 1 - first) * mmPerDay);
      return b < a || b <= 0 || a >= width ? null : { a, b };
    },
  };
}

const num = (n: number) => n.toFixed(2);

/**
 * A label that lies on one side of x: `right` reads from x towards the right, `left` ends at x. The
 * anchor follows the label's own direction, so Arabic and English labels land on the same side.
 */
function svgText(text: string, x: number, y: number, base: 'ltr' | 'rtl', opts: { side: 'left' | 'right'; size?: number; weight?: number; fill?: string }): string {
  const dir = textDirection(text, base);
  const anchor = (opts.side === 'right') === (dir === 'ltr') ? 'start' : 'end';
  return `<text x="${num(x)}" y="${num(y)}" font-size="${opts.size ?? 2.3}" font-weight="${opts.weight ?? 400}" fill="${opts.fill ?? COLOUR.muted}" text-anchor="${anchor}" direction="${dir}" stroke="#FFFFFF" stroke-width="0.5" stroke-linejoin="round" paint-order="stroke" style="direction:${dir};unicode-bidi:embed">${escape(text)}</text>`;
}

/** The estimated width of a label, for keeping it inside the timeline. */
const labelWidth = (text: string, size = 2.3) => text.length * CHAR_MM * (size / 2.3);

/** The labels above the timeline, for every page. */
function scaleSvg(g: Geometry, zoom: Zoom, language: Locale, weekStart: number): string {
  const base = g.rtl ? 'rtl' : 'ltr';
  const { top, bottom } = ticks(zoom, g.first, g.days, g.mmPerDay, language, weekStart);
  const rowY = PAGE.headerHeight / 2;
  const parts: string[] = [];
  const draw = (list: Tick[], y0: number, h: number, size: number, weight: number) => {
    const widthOf = (tick: Tick) => (tick.end - tick.start) * g.mmPerDay;
    const fits = (label: string, tick: Tick) => labelWidth(label, size) + 1 <= widthOf(tick);
    // One form of label for the whole row, the longest every whole column has room for, so the row reads evenly.
    const whole = list.filter((tick) => tick.labels.length > 0 && widthOf(tick) >= Math.max(...list.map(widthOf)) - 0.01);
    const choice = list[0] ? list[0].labels.findIndex((_, i) => whole.every((tick) => fits(tick.labels[i] ?? '', tick))) : -1;
    for (const tick of list) {
      const a = (tick.start - g.first) * g.mmPerDay;
      parts.push(`<line x1="${num(g.x(a))}" x2="${num(g.x(a))}" y1="${num(y0)}" y2="${num(y0 + h)}" stroke="${COLOUR.line}" stroke-width="0.2"/>`);
      const label = choice < 0 ? undefined : [tick.labels[choice]!].find((l) => fits(l, tick));
      // Each label starts just after its column's line, on the side time runs towards.
      if (label) parts.push(svgText(label, g.x(a + 0.8), y0 + h / 2 + size * 0.35, base, { size, weight, fill: weight > 400 ? COLOUR.ink : COLOUR.muted, side: g.rtl ? 'left' : 'right' }));
    }
  };
  draw(top, 0, rowY, 2.4, 600);
  draw(bottom, rowY, rowY, 2.1, 400);
  parts.push(`<line x1="0" x2="${g.width}" y1="${num(rowY)}" y2="${num(rowY)}" stroke="${COLOUR.line}" stroke-width="0.2"/>`);
  return `<svg class="scale" width="${g.width}mm" height="${PAGE.headerHeight}mm" viewBox="0 0 ${g.width} ${PAGE.headerHeight}">${parts.join('')}</svg>`;
}

/** One page of the timeline: the rows given, with their bars, baseline, links between them and today. */
function chartSvg(g: Geometry, rows: PlanTaskView[], source: PlanExportSource, options: PlanPdfOptions, zoom: Zoom): string {
  const { snapshot } = source;
  const base = g.rtl ? 'rtl' : 'ltr';
  const h = rows.length * PAGE.rowHeight;
  const people = new Map(snapshot.people.map((p) => [p.id, p.name]));
  const rowOf = new Map(rows.map((r, i) => [r.id, i]));
  const critical = (t: PlanTaskView) => options.critical && t.critical && !t.summary;
  // The Schedule's colour roles (docs/design-system.md section 14.2), as the screen draws them: what
  // remains in ink-muted and what is done in ink; critical work outlined in ink, so red stays for late.
  // Late is past its due date, as every page counts it; a milestone the plan finishes after its deadline is not late yet.
  const late = (t: PlanTaskView) => t.late;
  const parts: string[] = [];
  // A label after its bar in time, or before it when the timeline's edge is too close; left out when neither fits.
  const beside = (text: string, before: number, after: number, y: number): string => {
    const w = labelWidth(text);
    const fitsRight = after + w <= g.width;
    const fitsLeft = before - w >= 0;
    const right = g.rtl ? !fitsLeft && fitsRight : fitsRight;
    if (!right && !fitsLeft) return '';
    return svgText(text, right ? after : before, y, base, { side: right ? 'right' : 'left' });
  };

  // Days off, where each day is wide enough to see.
  if (zoom === 'weeks' && g.mmPerDay >= 1.2) {
    const calendar = createCalendar({ workingWeekdays: snapshot.calendar.workingWeekdays, holidays: snapshot.calendar.holidays });
    for (let d = g.first; d < g.first + g.days; d++) {
      if (calendar.isWorkday(isoOf(d))) continue;
      const a = (d - g.first) * g.mmPerDay;
      parts.push(`<rect x="${num(g.rtl ? g.width - a - g.mmPerDay : a)}" y="0" width="${num(g.mmPerDay)}" height="${num(h)}" fill="${COLOUR.faint}"/>`);
    }
  }
  rows.forEach((_, i) => parts.push(`<line x1="0" x2="${g.width}" y1="${num((i + 1) * PAGE.rowHeight)}" y2="${num((i + 1) * PAGE.rowHeight)}" stroke="${COLOUR.line}" stroke-width="0.15"/>`));

  if (options.baseline) {
    rows.forEach((r, i) => {
      if (!r.baseline) return;
      const y = i * PAGE.rowHeight + PAGE.rowHeight / 2 + 1.25;
      const s = g.span(r.baseline.start, r.baseline.finish);
      if (!s) return;
      const a = g.x(s.a);
      const b = g.x(s.b);
      const width = r.milestone || r.baseline.duration === 0 ? 1.4 : Math.max(Math.abs(b - a), 0.6);
      const left = r.milestone || r.baseline.duration === 0 ? (a + b) / 2 - 0.7 : Math.min(a, b);
      parts.push(`<rect x="${num(left)}" y="${num(y)}" width="${num(width)}" height="0.8" rx="0.3" fill="${COLOUR.baseline}"/>`);
    });
  }

  const todayDay = dayNumber(snapshot.today);
  if (todayDay >= g.first && todayDay < g.first + g.days) {
    const tx = g.x((todayDay - g.first + 0.5) * g.mmPerDay);
    parts.push(`<line x1="${num(tx)}" x2="${num(tx)}" y1="0" y2="${num(h)}" stroke="${COLOUR.today}" stroke-width="0.35"/>`);
  }

  for (const link of snapshot.links) {
    const ai = rowOf.get(link.predecessorId);
    const bi = rowOf.get(link.successorId);
    if (ai === undefined || bi === undefined) continue;
    const pred = rows[ai]!;
    const succ = rows[bi]!;
    const ps = g.span(pred.start, pred.finish);
    const ss = g.span(succ.start, succ.finish);
    if (!ps || !ss) continue;
    const points = route(link.type, { start: ps.a, end: ps.b, y: ai * PAGE.rowHeight + PAGE.rowHeight / 2 }, { start: ss.a, end: ss.b, y: bi * PAGE.rowHeight + PAGE.rowHeight / 2 }, PAGE.rowHeight).map(
      ([x, y]) => [g.x(x), y] as [number, number],
    );
    const hot = critical(pred) && critical(succ);
    const stroke = hot ? COLOUR.ink : COLOUR.baseline;
    const d = points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${num(x)} ${num(y)}`).join(' ');
    const [x, y] = points[points.length - 1]!;
    const [px, py] = points[points.length - 2]!;
    const dx = Math.sign(x - px);
    const dy = Math.sign(y - py);
    const head = 0.9;
    const tip = dx !== 0 ? `M${num(x)} ${num(y)} L${num(x - dx * head)} ${num(y - head * 0.7)} L${num(x - dx * head)} ${num(y + head * 0.7)} Z` : `M${num(x)} ${num(y)} L${num(x - head * 0.7)} ${num(y - dy * head)} L${num(x + head * 0.7)} ${num(y - dy * head)} Z`;
    parts.push(`<path d="${d}" stroke="${stroke}" stroke-width="${hot ? 0.3 : 0.2}" fill="none" stroke-linejoin="round"/><path d="${tip}" fill="${stroke}"/>`);
  }

  rows.forEach((t, i) => {
    const y = i * PAGE.rowHeight;
    const mid = y + PAGE.rowHeight / 2;
    if (t.milestone) {
      const day = dayNumber(t.start);
      if (day < g.first || day >= g.first + g.days) return;
      const c = g.x((day - g.first + 0.5) * g.mmPerDay);
      const r = 1.3;
      const fill = late(t) ? COLOUR.red : COLOUR.ink;
      if (critical(t) && t.status !== 'done') {
        const o = r + 0.7;
        parts.push(`<path class="critical" d="M${num(c)} ${num(mid - o)} L${num(c + o)} ${num(mid)} L${num(c)} ${num(mid + o)} L${num(c - o)} ${num(mid)} Z" fill="none" stroke="${COLOUR.ink}" stroke-width="0.3"/>`);
      }
      parts.push(`<path d="M${num(c)} ${num(mid - r)} L${num(c + r)} ${num(mid)} L${num(c)} ${num(mid + r)} L${num(c - r)} ${num(mid)} Z" fill="${fill}"/>`);
      const label = formatDate(options.language, t.start, 'short');
      parts.push(beside(label, c - 2.2, c + 2.2, mid + 0.8));
      return;
    }
    const s = g.span(t.start, t.finish);
    if (!s) return;
    const left = Math.min(g.x(s.a), g.x(s.b));
    const width = Math.max(Math.abs(g.x(s.b) - g.x(s.a)), 0.6);
    if (t.inSprints) {
      // A phase that runs in sprints is the block of its planned sprints, each drawn in its place, as the screen draws it.
      parts.push(`<rect x="${num(left)}" y="${num(mid - 1.6)}" width="${num(width)}" height="3.2" rx="0.6" fill="none" stroke="${COLOUR.muted}" stroke-width="0.2" stroke-dasharray="0.8 0.5"/>`);
      for (const sp of (snapshot.agile?.sprints ?? []).filter((x) => x.phaseId === t.id && x.state !== 'cancelled')) {
        const at = g.span(sp.startsOn, sp.endsOn);
        if (!at) continue;
        const a = Math.min(g.x(at.a), g.x(at.b)) + 0.25;
        const w = Math.max(Math.abs(g.x(at.b) - g.x(at.a)) - 0.5, 0.4);
        const fill = sp.state === 'closed' ? COLOUR.ink : sp.state === 'active' ? '#FFFFFF' : COLOUR.muted;
        parts.push(`<rect x="${num(a)}" y="${num(mid - 1.1)}" width="${num(w)}" height="2.2" rx="0.4" fill="${fill}"${sp.state === 'active' ? ` stroke="${COLOUR.today}" stroke-width="0.35"` : ''}/>`);
      }
      return;
    }
    if (t.summary) {
      parts.push(`<rect x="${num(left)}" y="${num(mid - 1.2)}" width="${num(width)}" height="1.1" fill="${COLOUR.ink}"/>`);
      parts.push(`<path d="M${num(left)} ${num(mid - 1.2)} h1 v2.2 Z M${num(left + width)} ${num(mid - 1.2)} h-1 v2.2 Z" fill="${COLOUR.ink}"/>`);
      return;
    }
    const barH = 2.6;
    if (critical(t) && t.status !== 'done') {
      parts.push(`<rect class="critical" x="${num(left - 0.6)}" y="${num(mid - barH / 2 - 0.6)}" width="${num(width + 1.2)}" height="${num(barH + 1.2)}" rx="0.9" fill="none" stroke="${COLOUR.ink}" stroke-width="0.3"/>`);
    }
    const remaining = t.status === 'done' ? COLOUR.ink : COLOUR.muted;
    parts.push(`<rect x="${num(left)}" y="${num(mid - barH / 2)}" width="${num(width)}" height="${barH}" rx="0.6" fill="${remaining}"${t.mode === 'manual' ? ` stroke="${COLOUR.ink}" stroke-width="0.2" stroke-dasharray="0.8 0.5"` : ''}/>`);
    if (t.percentComplete > 0 && t.status !== 'done') {
      const done = (width * t.percentComplete) / 100;
      parts.push(`<rect x="${num(g.rtl ? left + width - done : left)}" y="${num(mid - barH / 2)}" width="${num(done)}" height="${barH}" rx="0.6" fill="${COLOUR.ink}"/>`);
    }
    if (late(t)) {
      const end = g.rtl ? left : left + width - 0.7;
      parts.push(`<rect x="${num(end)}" y="${num(mid - barH / 2)}" width="0.7" height="${barH}" fill="${COLOUR.red}"/>`);
    }
    const names = t.assignees.map((a) => people.get(a.personId)).filter((n): n is string => !!n).map(shortName).join(', ');
    if (names) parts.push(beside(names, left - 1.2, left + width + 1.2, mid + 0.8));
  });

  return `<svg class="chart" width="${g.width}mm" height="${num(h)}mm" viewBox="0 0 ${g.width} ${num(h)}">${parts.join('')}</svg>`;
}

/**
 * The lane of sprints under the timeline's labels (section 17.1): each sprint a box over its days,
 * closed ones filled in ink, the running one outlined in the link colour, planned ones outlined in
 * ink-muted, each named with its number, and "Sprint {n}" where the box has room.
 */
function laneSvg(g: Geometry, source: PlanExportSource, language: Locale): string {
  const sprints = (source.snapshot.agile?.sprints ?? []).filter((s) => s.state !== 'cancelled');
  const m = messages(language);
  const base = g.rtl ? 'rtl' : 'ltr';
  const parts: string[] = [];
  for (const s of sprints) {
    const span = g.span(s.startsOn, s.endsOn);
    if (!span) continue;
    const left = Math.min(g.x(span.a), g.x(span.b)) + 0.3;
    const width = Math.max(Math.abs(g.x(span.b) - g.x(span.a)) - 0.6, 0.6);
    const fill = s.state === 'closed' ? COLOUR.ink : '#FFFFFF';
    const stroke = s.state === 'active' ? COLOUR.today : s.state === 'closed' ? COLOUR.ink : COLOUR.muted;
    parts.push(
      `<rect x="${num(left)}" y="0.8" width="${num(width)}" height="${num(LANE_HEIGHT - 1.6)}" rx="0.6" fill="${fill}" stroke="${stroke}" stroke-width="${s.state === 'active' ? 0.4 : 0.2}"${s.state === 'planned' ? ' stroke-dasharray="0.8 0.5"' : ''}/>`,
    );
    const name = s.name ?? interpolate(m.agile.sprint.name, { number: String(s.number) });
    const label = [name, String(s.number)].find((l) => labelWidth(l, 2.1) + 1 <= width);
    if (label) {
      const dir = textDirection(label, base);
      parts.push(
        `<text x="${num(left + width / 2)}" y="${num(LANE_HEIGHT / 2 + 0.75)}" font-size="2.1" font-weight="600" fill="${s.state === 'closed' ? '#FFFFFF' : COLOUR.ink}" text-anchor="middle" direction="${dir}" style="direction:${dir};unicode-bidi:embed">${escape(label)}</text>`,
      );
    }
  }
  return `<svg class="lane" width="${g.width}mm" height="${LANE_HEIGHT}mm" viewBox="0 0 ${g.width} ${LANE_HEIGHT}">${parts.join('')}</svg>`;
}

/** The plan as a printable HTML page, which headless Chromium prints to PDF. */
export function renderPlanPdfHtml(source: PlanExportSource, options: PlanPdfOptions): string {
  const { snapshot, project } = source;
  const language = options.language;
  const m = messages(language);
  const words = m.transfer;
  const base = language === 'ar' ? 'rtl' : 'ltr';
  const whole = wholeRange(snapshot);
  const from = options.from ?? whole.from;
  const to = options.to ?? whole.to;
  const weekStart = snapshot.calendar.workingWeekdays.includes(0) ? 0 : 1;
  const span = timelineSpan(from, to, options.zoom, weekStart);
  const sprints = snapshot.agile !== null;
  const gridWidth = gridWidthOf(sprints);
  const g = geometry(span.first, span.days, base === 'rtl', 263 - gridWidth);
  const rows = rowsInRange(snapshot.tasks, from, to);
  const d = (iso: string) => formatDate(language, iso, 'medium');
  const dir = (text: string) => textDirection(text, base);

  const { phase, expected } = snapshot.planEnd;
  const ends = expectedText(language, { restToPlan: expected, atPace: null }, 'medium');
  const meta = [
    `${m.exports.project}: ${project.name} (${project.code})${project.client ? ` · ${m.exports.client}: ${project.client}` : ''}`,
    // The dates in the rows are the plan's; when it will finish is said as on the Schedule, each date with what it rests on.
    [snapshot.contractFinish ? interpolate(words.contractFinish, { date: d(snapshot.contractFinish) }) : null, source.finish ? finishLine(language, source.finish, 'medium') : null].filter(Boolean).join(' · '),
    ...(ends ? [phase ? interpolate(m.plan.planEndsIn, { date: ends, phase }) : interpolate(m.plan.planEnds, { date: ends })] : []),
    `${interpolate(words.datesShown, { from: d(from), to: d(to) })} · ${interpolate(m.exports.exportedOn, { date: d(snapshot.today) })}`,
    ...(options.baseline && snapshot.baseline
      ? [interpolate(m.plan.baselineInfo, { date: formatDate(language, snapshot.baseline.savedOn, 'medium'), name: snapshot.baseline.savedBy ?? m.task.someone })]
      : []),
  ];
  const warning = source.lateWork > 0 ? `${m.plans.lateWarning} ${pluralise(language, m.plans.lateDetail, source.lateWork)}` : null;

  const swatch = (fill: string, label: string, shape: 'bar' | 'line' | 'thin' | 'outline' = 'bar') =>
    `<span class="key"><span class="sw ${shape}" style="${shape === 'outline' ? `border:0.3mm solid ${fill}` : `background:${fill}`}"></span>${escape(label)}</span>`;
  const legend = [
    options.critical ? swatch(COLOUR.ink, words.legendCritical, 'outline') : null,
    swatch(COLOUR.ink, words.legendDone),
    options.baseline && snapshot.baseline ? swatch(COLOUR.baseline, words.legendBaseline, 'thin') : null,
    swatch(COLOUR.today, words.legendToday, 'line'),
  ]
    .filter(Boolean)
    .join('');

  const sw = m.agilePlan.schedule;
  const sprintName = (id: string | null) => {
    const found = snapshot.agile?.sprints.find((x) => x.id === id);
    return found ? (found.name ?? interpolate(m.agile.sprint.name, { number: String(found.number) })) : '';
  };
  const columns: [string, string][] = [
    [m.plan.colRow, 'num'],
    [m.plan.colName, ''],
    ...(sprints
      ? ([
          [sw.exportKind, ''],
          [sw.exportSprint, ''],
          [sw.exportEstimate, 'num'],
        ] as [string, string][])
      : []),
    [m.plan.colDuration, 'num'],
    [m.plan.colStart, ''],
    [m.plan.colFinish, ''],
  ];
  const header = `<tr class="head">${columns.map(([label, cls]) => `<th class="${cls}" dir="${dir(label)}">${escape(label)}</th>`).join('')}</tr>`;
  // On a plan with sprints, a row under the labels names the lane of sprints beside it.
  const laneRow = sprints ? `<tr class="lane-row"><td></td><td colspan="${columns.length - 1}" dir="${dir(sw.lane)}">${escape(sw.lane)}</td></tr>` : '';
  const nameWidth = sprints ? SPRINT_GRID.name : GRID.name;
  // A name too long for one line is set smaller on two, so a printed plan never loses the end of a name.
  const row = (t: PlanTaskView) => {
    const indent = 1 + (t.level - 1) * INDENT_MM;
    const long = t.name.length * NAME_CHAR_MM > nameWidth - indent - CELL_PAD_MM;
    const kind = t.kind === 'task' && !t.sprintDated ? '' : m.agile.kinds[t.kind];
    const sprintCells = sprints
      ? `<td dir="${dir(kind || base)}">${escape(kind)}</td><td dir="${dir(sprintName(t.sprintId) || base)}">${escape(t.inSprints ? pluralise(language, m.agile.phrases.sprints, t.plannedSprints ?? 0) : sprintName(t.sprintId))}</td><td class="num">${t.estimate === null || t.kind === 'epic' ? '' : escape(formatNumber(language, t.estimate))}</td>`
      : '';
    return `<tr class="${t.summary ? 'summary' : ''}"><td class="num">${t.row}</td><td class="name${long ? ' long' : ''}" dir="${dir(t.name)}" style="padding-inline-start:${indent.toFixed(1)}mm"><span>${escape(t.name)}</span></td>${sprintCells}<td class="num">${escape(
      pluralise(language, m.plan.daysShort, t.duration),
    )}</td><td>${escape(d(t.start))}</td><td>${escape(d(t.finish))}</td></tr>`;
  };
  const widths = sprints ? Object.values(SPRINT_GRID) : Object.values(GRID);
  const cols = `<colgroup>${widths.map((w) => `<col style="width:${w}mm">`).join('')}</colgroup>`;

  const chunks: PlanTaskView[][] = [];
  for (let i = 0; i < rows.length; ) {
    // The lane of sprints takes about a row's height of each page.
    const size = (chunks.length === 0 ? PAGE.firstRows : PAGE.laterRows) - (sprints ? 1 : 0);
    chunks.push(rows.slice(i, i + size));
    i += size;
  }
  if (chunks.length === 0) chunks.push([]);
  const scale = scaleSvg(g, options.zoom, language, weekStart);

  const pages = chunks
    .map((chunk, i) => {
      const top =
        i === 0
          ? `<h1 dir="${dir(words.docTitle)}">${escape(words.docTitle)}</h1>${meta.map((line) => `<p class="meta" dir="${dir(line)}">${escape(line)}</p>`).join('')}${
              warning ? `<p class="warning" dir="${dir(warning)}">${escape(warning)}</p>` : ''
            }<div class="legend">${legend}</div>`
          : `<p class="running" dir="${base}">${escape(interpolate(words.continued, { project: project.name }))}</p>`;
      const body =
        chunk.length === 0
          ? `<p class="empty">${escape(words.nothingInDates)}</p>`
          : `<div class="sheet"><table class="grid">${cols}<thead>${header}${laneRow}</thead><tbody>${chunk.map(row).join('')}</tbody></table><div class="timeline">${scale}${sprints ? laneSvg(g, source, language) : ''}${chartSvg(g, chunk, source, options, options.zoom)}</div></div>`;
      return `<section class="page${i === chunks.length - 1 ? ' last' : ''}">${top}${body}</section>`;
    })
    .join('');

  return `<!doctype html><html lang="${language}" dir="${base}"><head><meta charset="utf-8"><title>${escape(`${project.code} ${words.docTitle}`)}</title><style>
${fonts()}
@page{size:A4 landscape;margin:18mm 17mm 20mm}
*{box-sizing:border-box}
body{margin:0;font-family:'Plex Arabic',sans-serif;color:${COLOUR.ink};font-size:7.5pt;line-height:1.3}
.page{height:${PAGE.height}mm;overflow:hidden;break-after:page}
.page.last{break-after:auto}
h1{font-size:15pt;font-weight:600;margin:0 0 1.5mm}
.meta{color:${COLOUR.muted};font-size:8pt;margin:0 0 0.6mm}
.warning{font-weight:600;font-size:8pt;margin:1mm 0 0}
.legend{display:flex;gap:5mm;margin:2mm 0 3mm;color:${COLOUR.muted};font-size:7.5pt}
.key{display:inline-flex;align-items:center;gap:1.5mm}
.sw{display:inline-block;width:5mm;height:2mm;border-radius:0.6mm}
.sw.line{width:0.5mm;height:3.5mm;border-radius:0}
.sw.thin{height:0.8mm}
.running{color:${COLOUR.muted};font-size:7.5pt;margin:0 0 2mm;height:3mm}
.empty{color:${COLOUR.muted};font-size:9pt;margin-top:6mm}
.sheet{display:flex;align-items:flex-start;border:0.2mm solid ${COLOUR.line};border-radius:1.5mm;overflow:hidden;width:263mm}
.grid{border-collapse:collapse;table-layout:fixed;width:${gridWidth}mm;border-inline-end:0.2mm solid ${COLOUR.line}}
.grid th,.grid td{height:${PAGE.rowHeight}mm;padding:0 1.2mm;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:start;border-bottom:0.15mm solid ${COLOUR.line};vertical-align:middle}
.grid td.long{white-space:normal;font-size:6.5pt;line-height:1.1}
.grid td.long span{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
.grid th{height:${PAGE.headerHeight}mm;font-weight:600;color:${COLOUR.muted};border-bottom:0.2mm solid ${COLOUR.line}}
.grid .num{text-align:end;font-variant-numeric:tabular-nums}
.grid tr.summary td{font-weight:600}
.grid tr.lane-row td{height:${LANE_HEIGHT}mm;font-weight:600;color:${COLOUR.muted};border-bottom:0.2mm solid ${COLOUR.line}}
.lane{border-bottom:0.2mm solid ${COLOUR.line}}
.timeline{width:${g.width}mm}
.timeline svg{display:block}
.scale{border-bottom:0.2mm solid ${COLOUR.line}}
</style></head><body>${pages}</body></html>`;
}

// ---------------------------------------------------------------------------------------------
// Excel: every row of the plan, as the task list shows it, with what the timeline needs to redraw it.

/** "Sami Odeh [50%]": an allocation under full time is written after the name, as Microsoft Project does. */
export function assignedText(task: PlanTaskView, names: ReadonlyMap<string, string>): string {
  return task.assignees
    .map((a) => {
      const name = names.get(a.personId);
      if (!name) return null;
      return a.allocation < 100 ? `${name} [${a.allocation}%]` : name;
    })
    .filter((n): n is string => !!n)
    .join(', ');
}

export function writePlanXlsx(source: PlanExportSource, language: Locale): Uint8Array {
  const { snapshot, project } = source;
  const m = messages(language);
  const c = m.transfer.columns;
  const sw = m.agilePlan.schedule;
  const names = new Map(snapshot.people.map((p) => [p.id, p.name]));
  const date = (iso: string | null | undefined) => (iso ? { date: iso } : null);
  // On a plan with sprints, each row also gives its kind, its sprint and the team's estimate, and a second sheet lists the lane of sprints (section 17.1).
  const agile = snapshot.agile;
  const sprintName = (s: { number: number; name: string | null }) => s.name ?? interpolate(m.agile.sprint.name, { number: String(s.number) });
  const sprintOf = (id: string | null) => {
    const found = agile?.sprints.find((x) => x.id === id);
    return found ? sprintName(found) : '';
  };
  const header = [c.row, c.wbs, c.level, c.name, ...(agile ? [sw.exportKind, sw.exportSprint, sw.exportEstimate] : []), c.duration, c.start, c.finish, c.predecessors, c.assigned, c.percent, c.status, c.deadline, c.critical, c.slack, c.baselineStart, c.baselineFinish, c.notes];
  const rows = snapshot.tasks.map((t): (WriteCell | ReturnType<typeof date> | string | number)[] => [
    t.row,
    t.wbs,
    t.level,
    { value: t.name, bold: t.summary, indent: t.level - 1 },
    ...(agile
      ? [
          t.kind === 'task' && !t.sprintDated ? '' : m.agile.kinds[t.kind],
          t.inSprints ? pluralise(language, sw.block, t.plannedSprints ?? 0) : sprintOf(t.sprintId),
          t.estimate === null || t.kind === 'epic' ? '' : t.estimate,
        ]
      : []),
    t.duration,
    date(t.start),
    date(t.finish),
    t.predecessors,
    assignedText(t, names),
    { value: { percent: t.percentComplete / 100 } },
    m.task.statuses[t.status],
    date(t.deadline),
    t.critical ? m.transfer.yes : m.transfer.no,
    t.totalSlack,
    date(t.baseline?.start),
    date(t.baseline?.finish),
    t.notes ?? '',
  ]);
  const phaseName = (id: string | null) => (id ? (snapshot.tasks.find((t) => t.id === id)?.name ?? '') : '');
  const lane = agile
    ? [
        {
          name: sw.lane,
          rows: [
            [sw.exportSprint, sw.exportStarts, sw.exportEnds, sw.exportState, ...(agile.approach === 'hybrid' ? [sw.exportPhase] : [])],
            ...agile.sprints
              .filter((s) => s.state !== 'cancelled')
              .map((s) => [sprintName(s), { date: s.startsOn }, { date: s.endsOn }, sw.states[s.state], ...(agile.approach === 'hybrid' ? [phaseName(s.phaseId)] : [])]),
          ],
          widths: [18, 13, 13, 12, 30],
          rtl: language === 'ar',
        },
      ]
    : [];
  return writeXlsx(
    [
      {
        name: m.transfer.docTitle,
        rows: [header, ...rows],
        widths: [6, 8, 8, 48, ...(agile ? [10, 14, 10] : []), 12, 13, 13, 16, 30, 10, 13, 13, 9, 12, 13, 13, 40],
        rtl: language === 'ar',
      },
      ...lane,
    ],
    { title: `${project.code} ${m.transfer.docTitle}`, creator: 'Almodeer' },
  );
}
