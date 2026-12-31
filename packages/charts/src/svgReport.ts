/**
 * The visuals reports carry (docs/reports-and-sponsor.md sections 6.2, 7.3 and 11.1), as SVG
 * documents for PDF, Word and PowerPoint: the finish forecast, budget against work done with the
 * forecast to completion, and the milestone track. Each is drawn from the same layout the app's
 * component uses (layoutFinishForecast, layoutBudgetChart, layoutMilestoneTrack and
 * layoutMilestoneList), with the drawing its width calls for (docs/design-system.md section 14.3),
 * in the light appearance. Every builder takes plain data and words in the export's language and
 * gives the same markup for the same input, so a file's visual can be compared with a fresh drawing.
 * The budget's own export draws budget against work done with the same builder.
 */
import { light, type ColorRoles } from '@almodeer/tokens';
import { layoutBudgetChart } from './budget';
import { layoutFinishForecast, likelyRadius, type FinishForecastInput } from './forecast';
import { estimateTextWidth, round } from './geometry';
import { layoutMilestoneList, layoutMilestoneTrack, milestoneLabelRoom, type LabelAlign, type MonthTick } from './milestones';
import { drawingFor, FORECAST_DASH, MARK, SIZES, STROKE, type Dir } from './sizes';
import { CAPTION, colour, doc, FOOTNOTE, LINE, text, type SvgVisual } from './svg';

/** Splits words into at most `lines` lines no wider than `width`; the last line keeps what is left. */
export function wrapWords(words: string, width: number, size: number, lines: number): string[] {
  const out: string[] = [];
  let current = '';
  for (const word of words.split(/\s+/).filter(Boolean)) {
    const tried = current ? `${current} ${word}` : word;
    if (current && out.length < lines - 1 && estimateTextWidth(tried, size) > width) {
      out.push(current);
      current = word;
    } else current = tried;
  }
  if (current) out.push(current);
  return out;
}

/** The x a label's words start from, its box placed physically: the left edge left to right, the right edge right to left. */
const labelX = (box: { x: number; width: number }, dir: Dir) => (dir === 'rtl' ? box.x + box.width : box.x);
const labelAnchor = (dir: Dir) => (dir === 'rtl' ? 'end' : 'start');

/** Where a label's words sit in the box the layout gave it, and the anchor that puts them there. */
const alignedX = (box: { x: number; width: number; align: LabelAlign }) => (box.align === 'left' ? box.x : box.align === 'right' ? box.x + box.width : box.x + box.width / 2);
const alignedAnchor = (box: { align: LabelAlign }) => (box.align === 'left' ? 'start' : box.align === 'right' ? 'end' : 'middle');

/** The card's colour behind a label that a line would run through. */
const behind = (box: { x: number; width: number }, y: number, lines: number, c: ColorRoles) => `<rect x="${round(box.x)}" y="${round(y)}" width="${round(box.width)}" height="${lines * LINE}" fill="${c.card}"/>`;

/** A month's name, with its year where the axis runs past a year and the tick carries it (each January and the ends). */
const withYear = (month: (day: number) => string, day: number, year: boolean) => (year ? `${month(day)} ${new Date(day * 86_400_000).getUTCFullYear()}` : month(day));

/** Each month's name in the box the layout gave it beside its gridline; a name with no box is left out. */
function monthLabels(ticks: readonly MonthTick[], y: number, dir: Dir, month: (day: number) => string, c: ColorRoles): string[] {
  return ticks.flatMap((t) => (t.label ? [text(labelX(t.label, dir), y, withYear(month, t.day, !!t.year), { anchor: labelAnchor(dir), fill: c.inkMuted })] : []));
}

// ---------------------------------------------------------------------------------------------
// The finish forecast.

export interface FinishForecastWords {
  today: string;
  /** "31 August 2027, Clause 4.4"; null when there is no contract date. */
  contract: string | null;
  /** "Likely 8 December 2027"; null without a likely date. */
  likely: string | null;
  /** "26 September 2027 if the rest goes to plan". */
  earliest: string;
  /** "Likely to miss the contract date", said under the likely date when it is past the contract date. */
  miss: string;
}

/** The heights the forecast aims for, by drawing (docs/design-system.md section 14.4). */
const FORECAST_HEIGHT = { phone: 96, tablet: 120, desktop: 140 } as const;

/** The forecast's band and dates on one axis, with today, the contract date and the months named. */
export function finishForecastSvg(o: FinishForecastInput & { width: number; words: FinishForecastWords; month: (day: number) => string; title: string; dir: Dir; c?: ColorRoles }): SvgVisual {
  const c = o.c ?? light;
  const drawing = drawingFor(o.width);
  const thickness = SIZES.mainBar[drawing];
  const w = (s: string | null) => (s ? estimateTextWidth(s, CAPTION) + MARK.labelGap : undefined);
  // ISO dates compare as text.
  const missWidth = o.likely && o.contract && o.likely > o.contract ? estimateTextWidth(o.words.miss, CAPTION) : 0;
  const layout = layoutFinishForecast({
    today: o.today,
    earliest: o.earliest,
    likely: o.likely,
    latest: o.latest ?? null,
    contract: o.contract,
    width: o.width,
    dir: o.dir,
    labelWidths: { today: w(o.words.today), contract: w(o.words.contract), likely: o.words.likely ? Math.max(w(o.words.likely)!, missWidth + MARK.labelGap) : undefined, earliest: w(o.words.earliest) },
    monthWidth: (day, year) => estimateTextWidth(withYear(o.month, day, year), CAPTION),
  });
  const missing = layout.state === 'after';
  const topBand = layout.topRows * (LINE + MARK.labelGap);
  const axisY = topBand + MARK.labelLine + thickness / 2;
  const below = axisY + thickness / 2 + MARK.labelLine;
  // A row below the axis holds the likely date and, past the contract date, its warning beneath it.
  const rowHeight = (missing ? 2 : 1) * LINE + MARK.labelGap;
  const ticksY = below + layout.bottomRows * rowHeight;
  const height = Math.max(FORECAST_HEIGHT[drawing], ticksY + LINE);
  const topY = (row: number) => row * (LINE + MARK.labelGap);
  const parts: string[] = [];
  for (const t of layout.ticks) parts.push(`<line x1="${t.x}" x2="${t.x}" y1="${round(topBand)}" y2="${round(ticksY)}" stroke="${c.line}" stroke-width="${STROKE.grid}"/>`);
  parts.push(`<line x1="0" x2="${o.width}" y1="${round(axisY)}" y2="${round(axisY)}" stroke="${c.line}" stroke-width="${STROKE.baseline}"/>`);
  if (layout.band) {
    parts.push(`<rect x="${layout.band.x}" y="${round(axisY - thickness / 2)}" width="${Math.max(layout.band.width, 1)}" height="${thickness}" fill="${c.fill}" stroke="${c.inkMuted}" stroke-width="1"/>`);
    if (layout.past) {
      const fill = layout.past.red ? c.red : c.amber;
      const edge = layout.past.red ? c.red : c.amberEdge;
      parts.push(`<rect x="${layout.past.x}" y="${round(axisY - thickness / 2)}" width="${layout.past.width}" height="${thickness}" fill="${fill}" stroke="${edge}" stroke-width="1"/>`);
    }
  }
  const lineTop = (label: { row: number } | null) => (label ? topY(label.row) + LINE : 0);
  if (layout.contract) parts.push(`<line x1="${layout.contract.x}" x2="${layout.contract.x}" y1="${round(lineTop(layout.contract.label))}" y2="${round(axisY + thickness / 2 + MARK.labelGap)}" stroke="${c.inkMuted}" stroke-width="${STROKE.reference}"/>`);
  parts.push(`<line x1="${layout.today.x}" x2="${layout.today.x}" y1="${round(lineTop(layout.today.label))}" y2="${round(axisY + thickness / 2 + MARK.labelGap)}" stroke="${c.link}" stroke-width="${STROKE.today}"/>`);
  if (layout.likely) {
    // The likely date's dot stands out of the band, so it reads the same inside a band of its own colour as at its end.
    parts.push(`<circle cx="${layout.likely.x}" cy="${round(axisY)}" r="${likelyRadius(thickness)}" fill="${missing ? c.red : c.ink}" stroke="${c.card}" stroke-width="2"/>`);
  } else {
    parts.push(`<circle cx="${layout.earliest.x}" cy="${round(axisY)}" r="${MARK.labelGap}" fill="${c.card}" stroke="${c.inkMuted}" stroke-width="1.5"/>`);
  }
  if (layout.today.label) parts.push(text(alignedX(layout.today.label), topY(layout.today.label.row), o.words.today, { anchor: alignedAnchor(layout.today.label), fill: c.link }));
  if (layout.contract?.label && o.words.contract) parts.push(text(alignedX(layout.contract.label), topY(layout.contract.label.row), o.words.contract, { anchor: alignedAnchor(layout.contract.label), fill: c.inkMuted }));
  const belowY = (row: number) => below + row * rowHeight;
  if (layout.likely?.label && o.words.likely) {
    const l = layout.likely.label;
    parts.push(behind(l, belowY(l.row), missing ? 2 : 1, c));
    parts.push(text(alignedX(l), belowY(l.row), o.words.likely, { anchor: alignedAnchor(l), fill: missing ? c.red : c.ink, weight: 600 }));
    if (missing) parts.push(text(alignedX(l), belowY(l.row) + LINE, o.words.miss, { anchor: alignedAnchor(l), fill: c.red }));
  }
  if (layout.earliest.label) {
    const l = layout.earliest.label;
    parts.push(behind(l, belowY(l.row), 1, c));
    parts.push(text(alignedX(l), belowY(l.row), o.words.earliest, { anchor: alignedAnchor(l), fill: c.inkMuted }));
  }
  parts.push(...monthLabels(layout.ticks, ticksY, o.dir, o.month, c));
  return doc(o.width, height, parts.join(''), o.title, c);
}

// ---------------------------------------------------------------------------------------------
// Budget against work done, with the forecast to completion.

export interface BudgetForecastWords {
  /** "SAR 406,500 spent". */
  spent: string;
  /** "SAR 374,400 of work done". */
  earned: string;
  /** "Budget SAR 3,600,000". */
  budget: string;
  /** "If costs carry on: SAR 3,908,653.85"; null without a forecast. */
  forecast: string | null;
  /** "Likely to go over by SAR 308,653.85 at the pace so far", in red, when the forecast is past the budget, or "Over budget by" when the spending is. */
  over: string | null;
}

/**
 * Two bars on one money scale up to the budget, spent in ink and work done in muted ink, each with its
 * amount; the forecast to completion continues the spending bar, dashed, in muted ink up to the budget
 * and red past it. On a phone the bars are 12 thick with their labels beneath; wider, 16 thick with
 * each value at its own mark, as the app's BudgetBars draws them, from the same layout
 * (layoutBudgetChart). Amounts are whole minor units as strings.
 */
export function budgetForecastSvg(o: {
  plannedMinor: string;
  spentMinor: string;
  earnedMinor: string;
  forecastMinor: string | null;
  width: number;
  words: BudgetForecastWords;
  title: string;
  dir: Dir;
  c?: ColorRoles;
}): SvgVisual {
  const c = o.c ?? light;
  const drawing = drawingFor(o.width);
  const est = (s: string) => estimateTextWidth(s, FOOTNOTE);
  const chart = layoutBudgetChart({
    plannedMinor: BigInt(o.plannedMinor),
    spentMinor: BigInt(o.spentMinor),
    earnedMinor: BigInt(o.earnedMinor),
    forecastMinor: o.forecastMinor === null ? null : BigInt(o.forecastMinor),
    width: o.width,
    drawing,
    dir: o.dir,
    line: LINE,
    widths: { spent: est(o.words.spent), earned: est(o.words.earned), budget: est(o.words.budget), forecast: o.words.forecast ? est(o.words.forecast) : null, over: o.words.over ? est(o.words.over) : null },
  });
  const layout = chart.bars;
  const thickness = layout.thickness;
  const parts: string[] = [];
  for (const { top } of chart.rows) parts.push(`<rect x="${round(layout.track.x)}" y="${round(top)}" width="${layout.track.width}" height="${thickness}" rx="${layout.radius}" fill="${c.fill}"/>`);
  chart.rows.forEach(({ top }, i) => {
    const bar = layout.bars[i]!;
    if (bar.width > 0) parts.push(`<rect x="${round(bar.x)}" y="${round(top)}" width="${bar.width}" height="${thickness}" rx="${layout.radius}" fill="${colour(c, bar.role)}"/>`);
    if (bar.overWidth > 0) parts.push(`<rect x="${round(bar.overX)}" y="${round(top)}" width="${bar.overWidth}" height="${thickness}" fill="${c.red}"/>`);
  });
  const f = layout.forecast;
  if (f) {
    const top = chart.rows[0]!.top;
    // Dashed, as planned and forecast values are drawn: muted within the budget, red past it.
    const dashed = (x: number, width: number, stroke: string) =>
      `<rect x="${round(x + 1)}" y="${round(top + 1)}" width="${round(Math.max(0, width - 2))}" height="${thickness - 2}" fill="none" stroke="${stroke}" stroke-width="${STROKE.forecast}" stroke-dasharray="${FORECAST_DASH}"/>`;
    if (f.width > 0) parts.push(dashed(f.x, f.width, c.inkMuted));
    if (f.overWidth > 0) parts.push(dashed(f.overX, f.overWidth, c.red));
  }
  const b = chart.budgetLine;
  parts.push(`<line x1="${round(b.x)}" x2="${round(b.x)}" y1="${round(b.y1)}" y2="${round(b.y2)}" stroke="${c.inkMuted}" stroke-width="${STROKE.reference}"/>`);
  const words = { spent: o.words.spent, earned: o.words.earned, budget: o.words.budget, forecast: o.words.forecast ?? '', over: o.words.over ?? '' };
  for (const l of chart.labels) {
    if (l.x < b.x && l.x + l.width > b.x && l.y >= b.y1 && l.y < b.y2) parts.push(behind(l, l.y, l.lines.length, c));
    l.lines.forEach((key, i) => {
      const fill = key === 'over' ? c.red : key === 'spent' || key === 'earned' ? c.ink : c.inkMuted;
      parts.push(text(alignedX(l), l.y + i * LINE, words[key], { size: key === 'spent' || key === 'earned' ? FOOTNOTE : CAPTION, fill, anchor: alignedAnchor(l) }));
    });
  }
  return doc(o.width, chart.height, parts.join(''), o.title, c);
}

// ---------------------------------------------------------------------------------------------
// The milestone track.

export interface TrackMilestoneInput {
  id: string;
  name: string;
  /** ISO date: where the milestone sits on the track. */
  date: string;
  done: boolean;
  late?: boolean;
  key?: boolean;
  /** The words under its name: "25 Apr 2027", "7 Mar 2027 · Late", or on a phone "Planned 25 Apr · due 30 Apr". */
  dateText: string;
}

/** Half the diagonal of a 13 px square turned 45 degrees. */
const HALF = (MARK.diamond * Math.SQRT2) / 2;

function diamond(x: number, y: number, h: number): string {
  return `${round(x)},${round(y - h)} ${round(x + h)},${round(y)} ${round(x)},${round(y + h)} ${round(x - h)},${round(y)}`;
}

function diamondLook(c: ColorRoles, state: 'done' | 'now' | 'upcoming', late: boolean): string {
  if (late && state !== 'done') return `fill="${c.red}"`;
  if (state === 'done') return `fill="${c.ink}"`;
  // Only what is done is filled: the one in hand is open too, its edge drawn stronger than what comes after it.
  const [edge, stroke] = state === 'now' ? [c.ink, STROKE.today] : [c.inkMuted, STROKE.reference];
  return `fill="${c.card}" stroke="${edge}" stroke-width="${stroke}"`;
}

/**
 * The milestones on one time axis with today and the contract date: across, with labels in up to four
 * rows, from the tablet drawing up; down, one row per milestone, on a phone's width. No milestone has
 * the link's outline, as the app draws them: it marks a selected mark, and a file selects none.
 */
export function milestoneTrackSvg(o: {
  milestones: readonly TrackMilestoneInput[];
  today: string;
  contractDate: string | null;
  width: number;
  /** `contract`: "Contract date · 31 Aug 2027 · Clause 4.4", or null with no contract date. */
  words: { today: string; contract: string | null };
  month: (day: number) => string;
  title: string;
  dir: Dir;
  c?: ColorRoles;
}): SvgVisual {
  return drawingFor(o.width) === 'phone' ? milestonesDown(o) : milestonesAcross(o);
}

function milestonesAcross(o: Parameters<typeof milestoneTrackSvg>[0]): SvgVisual {
  const c = o.c ?? light;
  const rooms = new Map(o.milestones.map((m) => [m.id, milestoneLabelRoom(estimateTextWidth(m.name, CAPTION), estimateTextWidth(m.dateText, CAPTION))]));
  const layout = layoutMilestoneTrack({
    milestones: o.milestones.map((m) => ({ id: m.id, date: m.date, done: m.done, late: m.late, key: m.key, labelWidth: rooms.get(m.id)!.width })),
    today: o.today,
    contractDate: o.contractDate,
    width: o.width,
    dir: o.dir,
    todayLabelWidth: estimateTextWidth(o.words.today, CAPTION),
    contractLabelWidth: o.words.contract ? estimateTextWidth(o.words.contract, CAPTION) : 0,
    monthWidth: (day) => estimateTextWidth(o.month(day), CAPTION),
  });
  const cap = LINE;
  const topBand = layout.topRows * (cap + MARK.labelGap);
  const markY = topBand + HALF + MARK.labelLine;
  const linesIn = Array.from({ length: layout.rows }, (_, row) => Math.max(1, ...layout.marks.filter((m) => m.label?.row === row).map((m) => rooms.get(m.id)!.lines)));
  const rowTop = (row: number) => markY + HALF + MARK.labelGap + linesIn.slice(0, row).reduce((y, lines) => y + (lines + 1) * cap + MARK.labelLine, 0);
  const labelsBottom = layout.rows > 0 ? rowTop(layout.rows - 1) + (linesIn[layout.rows - 1]! + 1) * cap : markY + HALF;
  const height = labelsBottom + MARK.labelLine + cap;
  const topLabelY = (row: number) => row * (cap + MARK.labelGap);
  const byId = new Map(o.milestones.map((m) => [m.id, m]));
  const parts: string[] = [];
  for (const t of layout.ticks) parts.push(`<line x1="${t.x}" x2="${t.x}" y1="${round(topBand)}" y2="${round(height - cap)}" stroke="${c.line}" stroke-width="${STROKE.grid}"/>`);
  parts.push(`<line x1="0" x2="${o.width}" y1="${round(markY)}" y2="${round(markY)}" stroke="${c.line}" stroke-width="${STROKE.baseline}"/>`);
  if (layout.contract) parts.push(`<line x1="${layout.contract.x}" x2="${layout.contract.x}" y1="${round(layout.contract.label ? topLabelY(layout.contract.label.row) + cap : 0)}" y2="${round(markY)}" stroke="${c.inkMuted}" stroke-width="${STROKE.reference}"/>`);
  if (layout.today) parts.push(`<line x1="${layout.today.x}" x2="${layout.today.x}" y1="${round(layout.today.label ? topLabelY(layout.today.label.row) + cap : 0)}" y2="${round(markY + HALF)}" stroke="${c.link}" stroke-width="${STROKE.today}"/>`);
  for (const m of layout.marks) parts.push(`<polygon points="${diamond(m.x, markY, HALF)}" ${diamondLook(c, m.state, m.late)}/>`);
  if (layout.today?.label) parts.push(text(labelX(layout.today.label, o.dir), topLabelY(layout.today.label.row), o.words.today, { anchor: labelAnchor(o.dir), fill: c.link }));
  if (layout.contract?.label && o.words.contract) {
    const l = layout.contract.label;
    parts.push(behind(l, topLabelY(l.row), 1, c));
    parts.push(text(labelX(l, o.dir), topLabelY(l.row), o.words.contract, { anchor: labelAnchor(o.dir), fill: c.inkMuted }));
  }
  for (const m of layout.marks) {
    if (!m.label) continue;
    const source = byId.get(m.id)!;
    const room = rooms.get(m.id)!;
    const late = m.late && m.state !== 'done';
    const names = wrapWords(source.name, room.width, CAPTION, room.lines);
    const top = rowTop(m.label.row);
    // A label that crosses the today or contract line has the card's colour behind it.
    parts.push(`<rect x="${m.label.x}" y="${round(top)}" width="${m.label.width + MARK.labelGap}" height="${(names.length + 1) * cap}" fill="${c.card}"/>`);
    names.forEach((line, i) => parts.push(text(labelX(m.label!, o.dir), top + i * cap, line, { anchor: labelAnchor(o.dir), fill: c.ink, weight: m.key ? 600 : 500 })));
    parts.push(text(labelX(m.label, o.dir), top + names.length * cap, source.dateText, { anchor: labelAnchor(o.dir), fill: late ? c.red : c.inkMuted }));
  }
  parts.push(...monthLabels(layout.ticks, height - cap, o.dir, o.month, c));
  return doc(o.width, height, parts.join(''), o.title, c);
}

/** The phone drawing: time running down, a spine on the start side, a contract-date row after the key date, today as a line between rows. */
function milestonesDown(o: Parameters<typeof milestoneTrackSvg>[0]): SvgVisual {
  const c = o.c ?? light;
  const row = MARK.rowTouch;
  const list = layoutMilestoneList({ milestones: o.milestones, today: o.today, contractDate: o.contractDate, rowHeight: row });
  const byId = new Map(o.milestones.map((m) => [m.id, m]));
  const spine = 32;
  const mid = o.dir === 'rtl' ? o.width - spine / 2 : spine / 2;
  const textX = o.dir === 'rtl' ? o.width - spine - MARK.labelLine : spine + MARK.labelLine;
  const anchor = o.dir === 'rtl' ? 'end' : 'start';
  const top = LINE;
  const height = top + list.height + MARK.labelGap;
  const parts: string[] = [];
  if (list.rows.length > 1) parts.push(`<line x1="${mid}" x2="${mid}" y1="${round(top + row / 2)}" y2="${round(top + list.height - row / 2)}" stroke="${c.line}" stroke-width="${STROKE.baseline}"/>`);
  for (const r of list.rows) {
    const cy = top + r.y + row / 2;
    if (r.kind === 'contract') {
      parts.push(`<line x1="${round(mid - HALF)}" x2="${round(mid + HALF)}" y1="${round(cy)}" y2="${round(cy)}" stroke="${c.inkMuted}" stroke-width="${STROKE.reference}"/>`);
      if (o.words.contract) parts.push(text(textX, cy - LINE / 2, o.words.contract, { size: FOOTNOTE, anchor, fill: c.inkMuted }));
      continue;
    }
    const source = byId.get(r.id)!;
    const late = r.late && r.state !== 'done';
    parts.push(`<polygon points="${diamond(mid, cy, HALF)}" ${diamondLook(c, r.state, r.late)}/>`);
    const name = wrapWords(source.name, o.width - spine - MARK.labelLine, FOOTNOTE, 1)[0] ?? '';
    parts.push(text(textX, cy - LINE, name, { size: FOOTNOTE, anchor, fill: c.ink, weight: r.key ? 600 : 500 }));
    parts.push(text(textX, cy, source.dateText, { anchor, fill: late ? c.red : c.inkMuted }));
  }
  if (list.todayY !== null) {
    const y = round(top + list.todayY);
    parts.push(`<line x1="0" x2="${o.width}" y1="${y}" y2="${y}" stroke="${c.link}" stroke-width="${STROKE.today}"/>`);
    parts.push(text(o.dir === 'rtl' ? 0 : o.width, y - LINE, o.words.today, { anchor: o.dir === 'rtl' ? 'start' : 'end', fill: c.link }));
  }
  return doc(o.width, height, parts.join(''), o.title, c);
}
