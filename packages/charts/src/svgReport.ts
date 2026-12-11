/**
 * The visuals reports carry (docs/reports-and-sponsor.md sections 6.2, 7.3 and 11.1), as SVG
 * documents for PDF, Word and PowerPoint: the finish forecast, budget against work done with the
 * forecast to completion, and the milestone track. Each is drawn from the same layout the app's
 * component uses (layoutFinishForecast, layoutBudgetBars, layoutMilestoneTrack and
 * layoutMilestoneList), with the drawing its width calls for (docs/design-system.md section 14.3),
 * in the light appearance. Every builder takes plain data and words in the export's language and
 * gives the same markup for the same input, so a file's visual can be compared with a fresh drawing.
 */
import { light, type ColorRoles } from '@almodeer/tokens';
import { layoutBudgetBars } from './budget';
import { layoutFinishForecast, type FinishForecastInput } from './forecast';
import { estimateTextWidth, round } from './geometry';
import { layoutMilestoneList, layoutMilestoneTrack, milestoneLabelRoom } from './milestones';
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

/** Each month's name beside its gridline, on the side time runs toward; a name that would not fit inside the width is left out. */
function monthLabels(ticks: readonly { day: number; x: number }[], y: number, width: number, dir: Dir, month: (day: number) => string): string[] {
  return ticks.flatMap((t) => {
    const words = month(t.day);
    const room = estimateTextWidth(words, CAPTION) + MARK.labelGap;
    const fits = dir === 'rtl' ? t.x - room >= 0 : t.x + room <= width;
    return fits ? [text(dir === 'rtl' ? t.x - MARK.labelGap : t.x + MARK.labelGap, y, words, { anchor: dir === 'rtl' ? 'end' : 'start' })] : [];
  });
}

// ---------------------------------------------------------------------------------------------
// The finish forecast.

export interface FinishForecastWords {
  today: string;
  /** "31 August 2027, clause 4.4"; null when there is no contract date. */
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
    parts.push(`<circle cx="${layout.likely.x}" cy="${round(axisY)}" r="${MARK.labelGap + 1}" fill="${missing ? c.red : c.ink}" stroke="${c.card}" stroke-width="1.5"/>`);
  } else {
    parts.push(`<circle cx="${layout.earliest.x}" cy="${round(axisY)}" r="${MARK.labelGap}" fill="${c.card}" stroke="${c.inkMuted}" stroke-width="1.5"/>`);
  }
  if (layout.today.label) parts.push(text(labelX(layout.today.label, o.dir), topY(layout.today.label.row), o.words.today, { anchor: labelAnchor(o.dir), fill: c.link }));
  if (layout.contract?.label && o.words.contract) parts.push(text(labelX(layout.contract.label, o.dir), topY(layout.contract.label.row), o.words.contract, { anchor: labelAnchor(o.dir) }));
  const belowY = (row: number) => below + row * rowHeight;
  if (layout.likely?.label && o.words.likely) {
    const l = layout.likely.label;
    parts.push(text(labelX(l, o.dir), belowY(l.row), o.words.likely, { anchor: labelAnchor(o.dir), fill: missing ? c.red : c.ink, weight: 600 }));
    if (missing) parts.push(text(labelX(l, o.dir), belowY(l.row) + LINE, o.words.miss, { anchor: labelAnchor(o.dir), fill: c.red }));
  }
  if (layout.earliest.label) parts.push(text(labelX(layout.earliest.label, o.dir), belowY(layout.earliest.label.row), o.words.earliest, { anchor: labelAnchor(o.dir) }));
  parts.push(...monthLabels(layout.ticks, ticksY, o.width, o.dir, o.month));
  return doc(o.width, height, parts.join(''), o.title);
}

// ---------------------------------------------------------------------------------------------
// Budget against work done, with the forecast to completion.

export interface BudgetForecastWords {
  /** "SAR 406,500.00 spent". */
  spent: string;
  /** "SAR 374,400.00 of work done". */
  earned: string;
  /** "Budget SAR 3,600,000.00". */
  budget: string;
  /** "At the rate so far: SAR 3,908,653.85"; null without a forecast. */
  forecast: string | null;
  /** "Over budget by SAR 308,653.85", in red, when the forecast or the spending is past the budget. */
  over: string | null;
}

/**
 * Two bars on one money scale up to the budget, spent in ink and work done in muted ink, each with its
 * amount; the forecast to completion continues the spending bar, dashed, in muted ink up to the budget
 * and red past it. On a phone the bars are 12 thick with their labels beneath; wider, 16 thick with the labels at
 * their ends, as the app's BudgetBars draws them. Amounts are whole minor units as strings.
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
  const phone = drawing === 'phone';
  const thickness = SIZES.mainBar[drawing];
  const labels = [o.words.spent, o.words.earned];
  const labelRoom = phone ? 0 : Math.max(...labels.map((l) => estimateTextWidth(l, FOOTNOTE))) + MARK.labelLine * 2;
  const barWidth = Math.max(MARK.minTarget, o.width - labelRoom);
  const layout = layoutBudgetBars({
    plannedMinor: BigInt(o.plannedMinor),
    spentMinor: BigInt(o.spentMinor),
    earnedMinor: BigInt(o.earnedMinor),
    forecastMinor: o.forecastMinor === null ? null : BigInt(o.forecastMinor),
    width: barWidth,
    thickness,
    dir: o.dir,
  });
  const rowGap = phone ? LINE + MARK.labelGap + MARK.labelLine : MARK.labelLine * 2;
  const rows = layout.bars.map((bar, i) => ({ bar, top: i * (thickness + rowGap) }));
  const barsHeight = rows.length * thickness + (rows.length - 1) * rowGap + (phone ? LINE + MARK.labelGap : 0);
  const offsetX = o.dir === 'rtl' ? labelRoom : 0;
  const budgetEnd = offsetX + (o.dir === 'rtl' ? layout.track.x : layout.track.x + layout.track.width);
  const parts: string[] = [];
  for (const { top } of rows) parts.push(`<rect x="${round(offsetX + layout.track.x)}" y="${top}" width="${layout.track.width}" height="${thickness}" rx="${layout.radius}" fill="${c.fill}"/>`);
  for (const { bar, top } of rows) {
    if (bar.width > 0) parts.push(`<rect x="${round(offsetX + bar.x)}" y="${top}" width="${bar.width}" height="${thickness}" rx="${layout.radius}" fill="${colour(c, bar.role)}"/>`);
    if (bar.overWidth > 0) parts.push(`<rect x="${round(offsetX + bar.overX)}" y="${top}" width="${bar.overWidth}" height="${thickness}" fill="${c.red}"/>`);
  }
  const f = layout.forecast;
  if (f) {
    // Dashed, as planned and forecast values are drawn: muted within the budget, red past it.
    const dashed = (x: number, width: number, stroke: string) =>
      `<rect x="${round(offsetX + x + 1)}" y="1" width="${round(Math.max(0, width - 2))}" height="${thickness - 2}" fill="none" stroke="${stroke}" stroke-width="${STROKE.forecast}" stroke-dasharray="${FORECAST_DASH}"/>`;
    if (f.width > 0) parts.push(dashed(f.x, f.width, c.inkMuted));
    if (f.overWidth > 0) parts.push(dashed(f.overX, f.overWidth, c.red));
  }
  parts.push(`<line x1="${round(budgetEnd)}" x2="${round(budgetEnd)}" y1="0" y2="${round(barsHeight - (phone ? LINE + MARK.labelGap : 0))}" stroke="${c.inkMuted}" stroke-width="${STROKE.reference}"/>`);
  rows.forEach(({ top }, i) => {
    const words = labels[i]!;
    if (phone) parts.push(text(o.dir === 'rtl' ? o.width : 0, top + thickness + MARK.labelGap, words, { size: FOOTNOTE, fill: c.ink, anchor: o.dir === 'rtl' ? 'end' : 'start' }));
    else parts.push(text(o.dir === 'rtl' ? MARK.labelLine : o.width - MARK.labelLine, top + thickness / 2 - LINE / 2, words, { size: FOOTNOTE, fill: c.ink, anchor: o.dir === 'rtl' ? 'start' : 'end' }));
  });
  const captions: { words: string; fill: string }[] = [{ words: o.words.budget, fill: c.inkMuted }];
  if (o.words.forecast) captions.push({ words: o.words.forecast, fill: c.inkMuted });
  if (o.words.over) captions.push({ words: o.words.over, fill: c.red });
  captions.forEach((cap, i) => parts.push(text(o.dir === 'rtl' ? o.width : 0, barsHeight + MARK.labelLine + i * LINE, cap.words, { anchor: o.dir === 'rtl' ? 'end' : 'start', fill: cap.fill })));
  return doc(o.width, barsHeight + MARK.labelLine + captions.length * LINE + MARK.labelGap, parts.join(''), o.title);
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
  if (state === 'upcoming') return `fill="${c.card}" stroke="${c.inkMuted}" stroke-width="${STROKE.reference}"`;
  return `fill="${c.ink}"`;
}

/**
 * The milestones on one time axis with today and the contract date: across, with labels in up to four
 * rows, from the tablet drawing up; down, one row per milestone, on a phone's width.
 */
export function milestoneTrackSvg(o: {
  milestones: readonly TrackMilestoneInput[];
  today: string;
  contractDate: string | null;
  width: number;
  /** `contract`: "Contract date · 31 Aug 2027 · clause 4.4", or null with no contract date. */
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
  const now = layout.marks.find((m) => m.state === 'now');
  if (now) parts.push(`<polygon points="${diamond(now.x, markY, HALF + 4)}" fill="none" stroke="${c.link}" stroke-width="${STROKE.selected}"/>`);
  if (layout.today?.label) parts.push(text(labelX(layout.today.label, o.dir), topLabelY(layout.today.label.row), o.words.today, { anchor: labelAnchor(o.dir), fill: c.link }));
  if (layout.contract?.label && o.words.contract) {
    const l = layout.contract.label;
    parts.push(`<rect x="${l.x}" y="${round(topLabelY(l.row))}" width="${l.width}" height="${cap}" fill="${c.card}"/>`);
    parts.push(text(labelX(l, o.dir), topLabelY(l.row), o.words.contract, { anchor: labelAnchor(o.dir) }));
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
  parts.push(...monthLabels(layout.ticks, height - cap, o.width, o.dir, o.month));
  return doc(o.width, height, parts.join(''), o.title);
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
      if (o.words.contract) parts.push(text(textX, cy - LINE / 2, o.words.contract, { size: FOOTNOTE, anchor }));
      continue;
    }
    const source = byId.get(r.id)!;
    const late = r.late && r.state !== 'done';
    parts.push(`<polygon points="${diamond(mid, cy, HALF)}" ${diamondLook(c, r.state, r.late)}/>`);
    if (r.state === 'now') parts.push(`<polygon points="${diamond(mid, cy, HALF + 4)}" fill="none" stroke="${c.link}" stroke-width="${STROKE.selected}"/>`);
    const name = wrapWords(source.name, o.width - spine - MARK.labelLine, FOOTNOTE, 1)[0] ?? '';
    parts.push(text(textX, cy - LINE, name, { size: FOOTNOTE, anchor, fill: c.ink, weight: r.key ? 600 : 500 }));
    parts.push(text(textX, cy, source.dateText, { anchor, fill: late ? c.red : c.inkMuted }));
  }
  if (list.todayY !== null) {
    const y = round(top + list.todayY);
    parts.push(`<line x1="0" x2="${o.width}" y1="${y}" y2="${y}" stroke="${c.link}" stroke-width="${STROKE.today}"/>`);
    parts.push(text(o.dir === 'rtl' ? 0 : o.width, y - LINE, o.words.today, { anchor: o.dir === 'rtl' ? 'start' : 'end', fill: c.link }));
  }
  return doc(o.width, height, parts.join(''), o.title);
}
