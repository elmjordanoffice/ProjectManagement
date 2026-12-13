/**
 * The charts of work in sprints as SVG documents for PDF, Word and PowerPoint (docs/delivery-and-
 * agile.md sections 12 and 17.5): the burndown (`{{chart.burndown}}`), done per sprint
 * (`{{chart.velocity}}`) and the release's progress (`{{chart.burnup}}`). Each is drawn from the same
 * layout the app's component uses, with the drawing its width calls for, in the light appearance,
 * and gives the same markup for the same input, so an exported chart can be compared with the app's.
 * Strokes and dots only: no filled area. The words come from the caller in the export's language.
 */
import { light, type ColorRoles } from '@almodeer/tokens';
import { layoutBurndown, layoutBurnup, layoutVelocity, type BurndownInput, type BurnupInput, type VelocityInput } from './agile';
import { estimateTextWidth, round } from './geometry';
import { drawingFor, FORECAST_DASH, MARK, STROKE, type Dir } from './sizes';
import { CAPTION, doc, FOOTNOTE, LINE, text, type SvgVisual } from './svg';

const line = (x1: number, y1: number, x2: number, y2: number, stroke: string, width: number, dash?: string) =>
  `<line x1="${round(x1)}" y1="${round(y1)}" x2="${round(x2)}" y2="${round(y2)}" stroke="${stroke}" stroke-width="${width}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
const path = (d: string, stroke: string, width: number, dash?: string) => (d ? `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round"${dash ? ` stroke-dasharray="${dash}"` : ''}/>` : '');
/** A label beside a point, on the side away from the edge it would cross. */
const beside = (x: number, width: number) => (x > width / 2 ? 'end' : 'start');

export interface BurndownWords {
  /** "+2 added 3 Mar", for each addition. */
  added: (amount: number, day: string) => string;
  /** The values on the line at its start and now: "19", "9". */
  value: (value: number) => string;
  /** "Today". */
  today: string;
  /** "Late", beside the red part past the last day. */
  late: string;
  /** A day's name under the axis: its date on a phone, its weekday's initial on a tablet. */
  day: (day: string) => string;
}

/** The sprint burndown: what is left by working day, the straight line from the start, additions as steps up, today marked. */
export function burndownSvg(o: BurndownInput & { width: number; words: BurndownWords; title: string; dir: Dir; c?: ColorRoles }): SvgVisual {
  const c = o.c ?? light;
  const layout = layoutBurndown({ ...o, drawing: drawingFor(o.width), labelWidths: { added: (a, d) => estimateTextWidth(o.words.added(a, d), CAPTION) } });
  const { plot } = layout;
  const floor = plot.y + plot.height;
  const parts: string[] = [line(plot.x, floor, plot.x + plot.width, floor, c.line, STROKE.baseline)];
  parts.push(line(layout.ideal.x1, layout.ideal.y1, layout.ideal.x2, layout.ideal.y2, c.inkMuted, STROKE.forecast, FORECAST_DASH));
  parts.push(line(layout.lastDay.x, plot.y, layout.lastDay.x, floor, c.line, STROKE.grid));
  if (layout.today) parts.push(line(layout.today.x, plot.y - MARK.labelGap, layout.today.x, floor, c.link, STROKE.today));
  parts.push(path(layout.path, c.ink, 2));
  if (layout.latePath) parts.push(path(layout.latePath, c.red, 2));
  for (const s of layout.steps) if (s.label) parts.push(text(s.label.x + s.label.width / 2, 0, o.words.added(s.amount, s.day), { anchor: 'middle' }));
  const value = (p: { x: number; y: number; value: number }, fill: string) => text(p.x, p.y - FOOTNOTE - MARK.labelGap, o.words.value(p.value), { size: FOOTNOTE, fill, anchor: beside(p.x, o.width), weight: 600 });
  parts.push(value(layout.start, c.ink));
  if (layout.now) {
    parts.push(`<circle cx="${layout.now.x}" cy="${layout.now.y}" r="${MARK.labelGap}" fill="${o.late ? c.red : c.ink}"/>`);
    parts.push(value(layout.now, o.late ? c.red : c.ink));
  }
  if (layout.latePath && layout.now) parts.push(text(layout.now.x, layout.now.y + MARK.labelGap, o.words.late, { fill: c.red, anchor: beside(layout.now.x, o.width) }));
  for (const t of layout.ticks) parts.push(text(t.x, floor + MARK.labelGap, o.words.day(t.day), { anchor: 'middle' }));
  return doc(o.width, layout.height, parts.join(''), o.title);
}

export interface VelocityWords {
  /** "Average of the last three: 16". */
  average: string | null;
  value: (value: number) => string;
  /** "Sprint 3", under its bars. */
  sprint: (number: number) => string;
  /** The sprint's dates under its name, on a desktop. */
  dates?: (number: number) => string;
}

/** Done per sprint: for each closed sprint, what it held at its start (muted) and what was done (ink), each valued; the average as a reference line. */
export function velocitySvg(o: VelocityInput & { width: number; words: VelocityWords; title: string; dir: Dir; c?: ColorRoles }): SvgVisual {
  const c = o.c ?? light;
  const drawing = drawingFor(o.width);
  const layout = layoutVelocity({ ...o, drawing });
  const { plot } = layout;
  const floor = plot.y + plot.height;
  const parts: string[] = [line(plot.x, floor, plot.x + plot.width, floor, c.line, STROKE.baseline)];
  const bar = (b: { x: number; y: number; height: number; value: number }, fill: string) =>
    `<rect x="${b.x}" y="${b.y}" width="${layout.thickness}" height="${Math.max(0, b.height)}" fill="${fill}"/>` + text(b.x + layout.thickness / 2, b.y - CAPTION - MARK.labelGap, o.words.value(b.value), { anchor: 'middle', fill: c.ink });
  for (const g of layout.groups) {
    if (g.planned) parts.push(bar(g.planned, c.inkMuted));
    parts.push(bar(g.done, c.ink));
    parts.push(text(g.x, floor + MARK.labelGap, o.words.sprint(g.number), { anchor: 'middle' }));
    if (drawing === 'desktop' && o.words.dates) parts.push(text(g.x, floor + MARK.labelGap + LINE, o.words.dates(g.number), { anchor: 'middle' }));
  }
  if (layout.average && o.words.average) {
    parts.push(line(plot.x, layout.average.y, plot.x + plot.width, layout.average.y, c.inkMuted, STROKE.reference));
    parts.push(text(o.dir === 'rtl' ? plot.x : plot.x + plot.width, layout.average.y - CAPTION - MARK.labelGap, o.words.average, { anchor: o.dir === 'rtl' ? 'start' : 'end' }));
  }
  return doc(o.width, layout.height, parts.join(''), o.title);
}

export interface BurnupWords {
  /** "Likely 22 Apr", beside the likely date's dot. */
  likely: string | null;
  /** "Planned 8 Apr", at the planned date's tick. */
  planned: string | null;
  /** "29 Apr 2027 · Clause 3.2", at the due date's line. */
  due: string | null;
  /** "Likely after its due date", in red, when it is. */
  late: string;
  today: string;
}

/** The release's progress: its scope as a step line, what was done to today, the forecast dashed to the likely date, the due date as a reference line. */
export function burnupSvg(o: BurnupInput & { width: number; words: BurnupWords; title: string; dir: Dir; c?: ColorRoles }): SvgVisual {
  const c = o.c ?? light;
  const lines = [o.words.likely ?? '', ...(o.likely && o.due && o.likely > o.due ? [o.words.late] : [])];
  const layout = layoutBurnup({ ...o, drawing: drawingFor(o.width), likelyLabel: { width: Math.max(...lines.map((l) => estimateTextWidth(l, CAPTION))), height: lines.length * LINE } });
  const { plot } = layout;
  const floor = plot.y + plot.height;
  const parts: string[] = [line(plot.x, floor, plot.x + plot.width, floor, c.line, STROKE.baseline)];
  if (layout.due) {
    parts.push(line(layout.due.x, plot.y, layout.due.x, floor, c.inkMuted, STROKE.reference));
    if (o.words.due) parts.push(text(layout.due.x, 0, o.words.due, { anchor: beside(layout.due.x, o.width) }));
  }
  if (layout.today) parts.push(line(layout.today.x, plot.y, layout.today.x, floor, c.link, STROKE.today));
  parts.push(path(layout.scope, c.inkMuted, 2));
  parts.push(path(layout.done, c.ink, 2));
  if (layout.forecast) {
    parts.push(path(layout.forecast.path, c.inkMuted, STROKE.forecast, FORECAST_DASH));
    if (layout.forecast.latePath) parts.push(path(layout.forecast.latePath, c.red, STROKE.forecast, FORECAST_DASH));
  }
  if (layout.planned) {
    parts.push(line(layout.planned.x, floor - 3, layout.planned.x, floor + 3, c.inkMuted, STROKE.reference));
    if (o.words.planned) parts.push(text(layout.planned.x, floor + MARK.labelGap, o.words.planned, { anchor: beside(layout.planned.x, o.width) }));
  }
  if (layout.likely) {
    const fill = layout.likely.red ? c.red : c.ink;
    parts.push(`<circle cx="${layout.likely.x}" cy="${layout.likely.y}" r="${MARK.labelGap + 1}" fill="${fill}" stroke="${c.card}" stroke-width="1.5"/>`);
    if (o.words.likely) parts.push(text(layout.likely.x, layout.likely.label.y, o.words.likely, { anchor: beside(layout.likely.x, o.width), fill, weight: 600 }));
    if (layout.likely.red) parts.push(text(layout.likely.x, layout.likely.label.y + LINE, o.words.late, { anchor: beside(layout.likely.x, o.width), fill: c.red }));
  }
  return doc(o.width, layout.height, parts.join(''), o.title);
}
