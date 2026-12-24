/**
 * The charts of work in sprints as SVG documents for PDF, Word and PowerPoint (docs/delivery-and-
 * agile.md sections 12 and 17.5): the burndown (`{{chart.burndown}}`), done per sprint
 * (`{{chart.velocity}}`) and the release's progress (`{{chart.burnup}}`). Each is drawn from the same
 * layout the app's component uses, marks and words alike, with the drawing its width calls for, in
 * the light appearance, and gives the same markup for the same input, so an exported chart can be
 * compared with the app's. Strokes and dots only: no filled area. The words come from the caller in
 * the export's language.
 */
import { light, type ColorRoles } from '@almodeer/tokens';
import { layoutBurndown, layoutBurnup, layoutVelocity, type BurndownInput, type BurnupInput, type ChartLabel, type VelocityInput } from './agile';
import { estimateTextWidth, round } from './geometry';
import { drawingFor, FORECAST_DASH, MARK, STROKE, type Dir } from './sizes';
import { CAPTION, doc, FOOTNOTE, LINE, text, type SvgVisual } from './svg';

const line = (x1: number, y1: number, x2: number, y2: number, stroke: string, width: number, dash?: string) =>
  `<line x1="${round(x1)}" y1="${round(y1)}" x2="${round(x2)}" y2="${round(y2)}" stroke="${stroke}" stroke-width="${width}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
const path = (d: string, stroke: string, width: number, dash?: string) => (d ? `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round"${dash ? ` stroke-dasharray="${dash}"` : ''}/>` : '');
/** Words at the place the layout gave them. */
const labelIn = (c: ColorRoles) => (at: ChartLabel, words: string, opts: { size?: number; fill?: string; weight?: number } = {}) => text(at.x, at.y, words, { fill: c.inkMuted, ...opts, anchor: at.anchor });
/** A mark's height on the axis either side of it: a sprint's end, the planned date. */
const TICK = 3;

export interface BurndownWords {
  /** "+2 added 3 Mar", for each addition. */
  added: (amount: number, day: string) => string;
  /** The values on the line at its start, now and at its close: "19", "9". */
  value: (value: number) => string;
  /** "Today", over today's line. */
  today: string;
  /** "Late", beside the red part past the last day. */
  late: string;
  /** A day under the axis: its date in full ("28 Feb"), or the number of its date alone ("1"). */
  day: (day: string, full: boolean) => string;
}

/** The sprint burndown: what is left by working day, the straight line from the start, additions as steps up, today marked. */
export function burndownSvg(o: BurndownInput & { width: number; words: BurndownWords; title: string; dir: Dir; c?: ColorRoles }): SvgVisual {
  const c = o.c ?? light;
  const label = labelIn(c);
  const layout = layoutBurndown({
    ...o,
    drawing: drawingFor(o.width),
    line: LINE,
    labelWidths: {
      added: (a, d) => estimateTextWidth(o.words.added(a, d), CAPTION),
      today: estimateTextWidth(o.words.today, CAPTION),
      day: (d, full) => estimateTextWidth(o.words.day(d, full), CAPTION),
      value: (v) => estimateTextWidth(o.words.value(v), FOOTNOTE),
    },
  });
  const { plot } = layout;
  const floor = plot.y + plot.height;
  const parts: string[] = [line(plot.x, floor, plot.x + plot.width, floor, c.line, STROKE.baseline)];
  parts.push(line(layout.ideal.x1, layout.ideal.y1, layout.ideal.x2, layout.ideal.y2, c.inkMuted, STROKE.forecast, FORECAST_DASH));
  parts.push(line(layout.lastDay.x, plot.y, layout.lastDay.x, floor, c.line, STROKE.grid));
  if (layout.today) {
    parts.push(line(layout.today.x, layout.today.y1, layout.today.x, floor, c.link, STROKE.today));
    if (layout.today.label) parts.push(label(layout.today.label, o.words.today, { fill: c.link }));
  }
  parts.push(path(layout.path, c.ink, 2));
  if (layout.latePath) parts.push(path(layout.latePath, c.red, 2));
  for (const s of layout.steps) if (s.label) parts.push(label(s.label, o.words.added(s.amount, s.day)));
  for (const v of layout.values) parts.push(label(v.label, o.words.value(v.value), { size: FOOTNOTE, fill: v.at === 'now' && o.late ? c.red : c.ink, weight: 600 }));
  if (layout.now) parts.push(`<circle cx="${layout.now.x}" cy="${layout.now.y}" r="${MARK.labelGap}" fill="${o.late ? c.red : c.ink}"/>`);
  if (layout.late) parts.push(label(layout.late, o.words.late, { fill: c.red }));
  for (const t of layout.ticks) parts.push(label(t.label, o.words.day(t.day, t.full)));
  return doc(o.width, layout.height, parts.join(''), o.title, c);
}

export interface VelocityWords {
  /** "Average of the last three: 16". */
  average: string | null;
  /** A bar's value: "16", or naming its bar over the first sprint's bars, "Planned 16" and "Done 13". */
  value: (value: number, bar?: 'planned' | 'done', named?: boolean) => string;
  /** "Sprint 3", under its bars. */
  sprint: (number: number) => string;
  /** The sprint's dates under its name, on a desktop. */
  dates?: (number: number) => string;
  /** "Planned · Done", under the first sprint on a phone; null where the words are not known. */
  key?: string | null;
}

/**
 * Done per sprint: for each closed sprint, what it held at its start, drawn as a muted outline, and
 * what was done, filled in ink, so the two differ by shape as well as shade; each valued, the first
 * sprint's naming its bars; the average as a reference line.
 */
export function velocitySvg(o: VelocityInput & { width: number; words: VelocityWords; title: string; dir: Dir; c?: ColorRoles }): SvgVisual {
  const c = o.c ?? light;
  const label = labelIn(c);
  const drawing = drawingFor(o.width);
  const layout = layoutVelocity({
    ...o,
    drawing,
    line: LINE,
    labelWidths: {
      value: (v, bar, named) => estimateTextWidth(o.words.value(v, bar, named), CAPTION),
      average: o.words.average ? estimateTextWidth(o.words.average, CAPTION) : 0,
      key: o.words.key ? estimateTextWidth(o.words.key, CAPTION) : 0,
    },
  });
  const { plot } = layout;
  const floor = plot.y + plot.height;
  const parts: string[] = [line(plot.x, floor, plot.x + plot.width, floor, c.line, STROKE.baseline)];
  const half = STROKE.reference / 2;
  for (const g of layout.groups) {
    if (g.planned)
      parts.push(
        `<rect x="${round(g.planned.x + half)}" y="${round(g.planned.y + half)}" width="${round(layout.thickness - STROKE.reference)}" height="${round(Math.max(0, g.planned.height - STROKE.reference))}" fill="none" stroke="${c.inkMuted}" stroke-width="${STROKE.reference}"/>`,
      );
    parts.push(`<rect x="${g.done.x}" y="${g.done.y}" width="${layout.thickness}" height="${Math.max(0, g.done.height)}" fill="${c.ink}"/>`);
  }
  for (const v of layout.values) parts.push(label(v.label, o.words.value(v.value, v.bar, v.named), { fill: c.ink }));
  for (const n of layout.names) {
    parts.push(label(n.label, o.words.sprint(n.number)));
    if (drawing === 'desktop' && o.words.dates) parts.push(label({ ...n.label, y: n.label.y + LINE }, o.words.dates(n.number)));
  }
  if (layout.key && o.words.key) parts.push(label(layout.key, o.words.key));
  if (layout.average) {
    parts.push(line(plot.x, layout.average.y, plot.x + plot.width, layout.average.y, c.inkMuted, STROKE.reference));
    if (o.words.average) parts.push(label(layout.average.label, o.words.average));
  }
  return doc(o.width, layout.height, parts.join(''), o.title, c);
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
  /** "Today", over today's line, in the link blue. */
  today: string;
  /** "96 points", at the scope line's end; absent from a report made before it was shown. */
  scope?: string | null;
  /** "60", what was done by today. */
  done?: string | null;
  /** Each sprint's name under its last day: "Sprint 4". */
  sprints?: readonly { number: number; name: string }[];
}

/** The release's progress: its scope as a step line, what was done to today, the forecast dashed to the likely date, the due date as a reference line, the sprints' ends on the axis. */
export function burnupSvg(o: BurnupInput & { width: number; words: BurnupWords; title: string; dir: Dir; c?: ColorRoles }): SvgVisual {
  const c = o.c ?? light;
  const label = labelIn(c);
  const lines = [o.words.likely ?? '', ...(o.likely && o.due && o.likely > o.due ? [o.words.late] : [])];
  const width = (s: string | null | undefined) => (s ? estimateTextWidth(s, CAPTION) : 0);
  const sprintName = (n: number) => o.words.sprints?.find((s) => s.number === n)?.name ?? '';
  const layout = layoutBurnup({
    ...o,
    drawing: drawingFor(o.width),
    line: LINE,
    likelyLabel: { width: Math.max(...lines.map((l) => estimateTextWidth(l, CAPTION))), height: lines.length * LINE },
    labelWidths: { due: width(o.words.due), today: width(o.words.today), scope: width(o.words.scope), done: width(o.words.done), sprint: (n) => width(sprintName(n)) },
  });
  const { plot } = layout;
  const floor = plot.y + plot.height;
  const parts: string[] = [line(plot.x, floor, plot.x + plot.width, floor, c.line, STROKE.baseline)];
  for (const s of layout.sprints) {
    parts.push(line(s.x, floor - TICK, s.x, floor + TICK, c.line, STROKE.reference));
    if (s.label) parts.push(label(s.label, sprintName(s.number)));
  }
  if (layout.due) {
    parts.push(line(layout.due.x, layout.due.y1, layout.due.x, floor, c.inkMuted, STROKE.reference));
    if (o.words.due) parts.push(label(layout.due.label, o.words.due));
  }
  if (layout.today) {
    parts.push(line(layout.today.x, layout.today.y1, layout.today.x, floor, c.link, STROKE.today));
    if (layout.today.label) parts.push(label(layout.today.label, o.words.today, { fill: c.link }));
  }
  parts.push(path(layout.scope, c.inkMuted, 2));
  parts.push(path(layout.done, c.ink, 2));
  if (layout.forecast) {
    parts.push(path(layout.forecast.path, c.inkMuted, STROKE.forecast, FORECAST_DASH));
    if (layout.forecast.latePath) parts.push(path(layout.forecast.latePath, c.red, STROKE.forecast, FORECAST_DASH));
  }
  if (layout.scopeLabel && o.words.scope) parts.push(label(layout.scopeLabel, o.words.scope, { size: FOOTNOTE, fill: c.inkMuted, weight: 600 }));
  if (layout.doneLabel && o.words.done) parts.push(label(layout.doneLabel, o.words.done, { size: FOOTNOTE, fill: c.ink, weight: 600 }));
  if (layout.planned) {
    parts.push(line(layout.planned.x, floor - TICK, layout.planned.x, floor + TICK, c.inkMuted, STROKE.reference));
    if (o.words.planned) parts.push(label(layout.planned.label, o.words.planned));
  }
  if (layout.likely) {
    const fill = layout.likely.red ? c.red : c.ink;
    parts.push(`<circle cx="${layout.likely.x}" cy="${layout.likely.y}" r="${MARK.labelGap + 1}" fill="${fill}" stroke="${c.card}" stroke-width="1.5"/>`);
    if (o.words.likely) parts.push(label(layout.likely.label, o.words.likely, { fill, weight: 600 }));
    if (layout.likely.red) parts.push(label({ ...layout.likely.label, y: layout.likely.label.y + LINE }, o.words.late, { fill: c.red }));
  }
  return doc(o.width, layout.height, parts.join(''), o.title, c);
}
