/**
 * Budget against work done, and the budget lines (docs/design-system.md section 14.4; docs/
 * spaces-and-registers.md section 6.10). Amounts are whole minor units as bigint, scaled to widths
 * here, so the drawing and the words come from the same figures.
 *
 * - Budget against work done: two measures on one money scale up to the total budget, spent to date
 *   in ink and the value of the work done in muted ink. The budget is the track each bar sits on; the
 *   part of spending beyond the budget is red. The forecast to completion (docs/reports-and-sponsor.md
 *   section 7.3), when given, continues the spending bar, dashed up to the budget and red beyond it.
 * - Budget lines: one bar per line on one money scale, spent in ink up to the line's budget and red
 *   beyond it, the budget as a 1.5 muted mark, as capacity is on workload bars, and the work done as a
 *   2 px muted tick across the bar.
 */
import { clamp, labelRoom, round } from './geometry';
import { packLabels, type LabelAlign } from './milestones';
import { barRadius, MARK, SIZES, type Dir, type Drawing, type Role } from './sizes';

export interface MoneyBar {
  kind: 'spent' | 'earned';
  role: Role;
  /** Physical start and width of the measure up to the budget, mirrored for right to left. */
  x: number;
  width: number;
  /** The part beyond the budget, red; zero wide when within it. */
  overX: number;
  overWidth: number;
}

/**
 * The forecast to completion, from where spending ends: the part within the budget, dashed, the part
 * beyond it, red (zero wide when within it), and the physical x where the forecast ends.
 */
export interface ForecastBar {
  x: number;
  width: number;
  overX: number;
  overWidth: number;
  endX: number;
}

export interface BudgetBarsLayout {
  width: number;
  thickness: number;
  radius: number;
  /** The budget's track, from the reading start. */
  track: { x: number; width: number };
  bars: MoneyBar[];
  /** Null when no forecast is given, or when it is no more than what is spent. */
  forecast: ForecastBar | null;
}

/** Where an amount falls across a width on a scale up to `max`, from the reading start. */
function scaled(amount: bigint, max: bigint, width: number): number {
  if (max <= 0n || amount <= 0n) return 0;
  const clamped = amount > max ? max : amount;
  return Number((clamped * 1_000_000n) / max) / 1_000_000 * width;
}

const physical = (from: number, span: number, width: number, dir: Dir) => round(dir === 'rtl' ? width - from - span : from);

/**
 * The two bars of budget against work done, for layoutBudgetChart. The scale reaches the budget, or
 * the spending or the forecast when either is over it.
 */
function layoutBudgetBars({
  plannedMinor,
  spentMinor,
  earnedMinor,
  forecastMinor = null,
  width,
  thickness,
  dir = 'ltr',
}: {
  plannedMinor: bigint;
  spentMinor: bigint;
  earnedMinor: bigint;
  /** The forecast to completion at the rate so far, drawn as a continuation of spending; null with too little data. */
  forecastMinor?: bigint | null;
  width: number;
  thickness: number;
  dir?: Dir;
}): BudgetBarsLayout {
  const max = [plannedMinor, spentMinor, earnedMinor, forecastMinor ?? 0n].reduce((a, b) => (b > a ? b : a), 0n);
  const budgetW = scaled(plannedMinor, max, width);
  const bar = (kind: MoneyBar['kind'], amount: bigint, role: Role): MoneyBar => {
    const within = scaled(amount > plannedMinor ? plannedMinor : amount, max, width);
    const over = amount > plannedMinor ? scaled(amount, max, width) - budgetW : 0;
    return {
      kind,
      role,
      x: physical(0, within, width, dir),
      width: round(within),
      overX: physical(budgetW, over, width, dir),
      overWidth: round(over),
    };
  };
  let forecast: ForecastBar | null = null;
  if (forecastMinor !== null && forecastMinor > spentMinor) {
    const spentEnd = scaled(spentMinor, max, width);
    const end = scaled(forecastMinor, max, width);
    const withinEnd = Math.min(end, budgetW);
    const within = Math.max(0, withinEnd - spentEnd);
    const overFrom = Math.max(spentEnd, budgetW);
    const over = Math.max(0, end - overFrom);
    forecast = {
      x: physical(spentEnd, within, width, dir),
      width: round(within),
      overX: physical(overFrom, over, width, dir),
      overWidth: round(over),
      endX: physical(end, 0, width, dir),
    };
  }
  return {
    width,
    thickness,
    radius: barRadius(thickness),
    track: { x: physical(0, budgetW, width, dir), width: round(budgetW) },
    bars: [bar('spent', spentMinor, 'ink'), bar('earned', earnedMinor, 'inkMuted')],
    forecast,
  };
}

/** A label of budget against work done: which words it holds, its box, and its lines top to bottom. */
export interface BudgetLabel {
  key: 'spent' | 'earned' | 'budget' | 'forecast';
  /** Physical start and width of its box, its top, and how its words sit in it. */
  x: number;
  width: number;
  y: number;
  align: LabelAlign;
  /** The words in it, top to bottom: its own, then "Over budget by" where that belongs to it. */
  lines: ('spent' | 'earned' | 'budget' | 'forecast' | 'over')[];
}

export interface BudgetChartLayout {
  bars: BudgetBarsLayout;
  /** The top of each bar: spent first, then work done. */
  rows: { kind: 'spent' | 'earned'; top: number }[];
  /** The budget's reference line, from its label (or the top) down past both bars. */
  budgetLine: { x: number; y1: number; y2: number };
  labels: BudgetLabel[];
  height: number;
}

/**
 * Budget against work done with its labels placed (docs/design-system.md section 14.4), for the app
 * and the exports alike. On a phone the two bars are 12 thick with each one's amount beneath it, then
 * the budget, the forecast and "Over budget by" beneath them. Wider, the bars are 16 thick and each
 * value sits at its own mark: the spending's amount above the end of the ink bar, the budget's at
 * the budget line, the forecast's at the end of its dashed continuation, with "Over budget by" in red
 * under it, each in the first row above the bars where it overlaps nothing, and the work done's
 * amount at the end of its bar, or beneath it where the bar leaves no room. `widths` are the words'
 * estimated widths and `line` the height of a line of them.
 */
export function layoutBudgetChart({
  plannedMinor,
  spentMinor,
  earnedMinor,
  forecastMinor = null,
  width,
  drawing,
  dir = 'ltr',
  line,
  widths,
}: {
  plannedMinor: bigint;
  spentMinor: bigint;
  earnedMinor: bigint;
  forecastMinor?: bigint | null;
  width: number;
  drawing: Drawing;
  dir?: Dir;
  line: number;
  widths: { spent: number; earned: number; budget: number; forecast: number | null; over: number | null };
}): BudgetChartLayout {
  const thickness = SIZES.mainBar[drawing];
  const bars = layoutBudgetBars({ plannedMinor, spentMinor, earnedMinor, forecastMinor, width, thickness, dir });
  const room = (w: number) => Math.min(width, labelRoom(w));
  const budgetX = dir === 'rtl' ? bars.track.x : bars.track.x + bars.track.width;
  if (drawing === 'phone') {
    const rowGap = line + MARK.labelGap + MARK.labelLine;
    const rows = bars.bars.map((bar, i) => ({ kind: bar.kind, top: i * (thickness + rowGap) }));
    const barsBottom = rows[rows.length - 1]!.top + thickness;
    const start: LabelAlign = dir === 'rtl' ? 'right' : 'left';
    const beneath = (key: 'spent' | 'earned', top: number): BudgetLabel => {
      const w = room(widths[key]);
      return { key, x: dir === 'rtl' ? width - w : 0, width: w, y: top + thickness + MARK.labelGap, align: start, lines: [key] };
    };
    const captions: BudgetLabel['lines'] = ['budget', ...(widths.forecast !== null ? (['forecast'] as const) : []), ...(widths.over !== null ? (['over'] as const) : [])];
    const captionsTop = barsBottom + line + MARK.labelGap + MARK.labelLine;
    return {
      bars,
      rows,
      budgetLine: { x: budgetX, y1: 0, y2: barsBottom },
      labels: [beneath('spent', rows[0]!.top), beneath('earned', rows[1]!.top), { key: 'budget', x: 0, width, y: captionsTop, align: start, lines: captions }],
      height: captionsTop + captions.length * line,
    };
  }
  // Above the bars: the spending's amount at the end of its ink bar, the forecast's at its end, the budget's at its line.
  const spent = bars.bars[0]!;
  const earned = bars.bars[1]!;
  const spentEnd = dir === 'rtl' ? spent.x : spent.x + spent.width;
  const forecastShown = bars.forecast !== null && widths.forecast !== null;
  const overOn: 'forecast' | 'spent' | null = widths.over === null ? null : forecastShown ? 'forecast' : 'spent';
  const block = (key: 'spent' | 'forecast' | 'budget') => {
    const own = key === 'forecast' ? widths.forecast! : widths[key];
    return { w: room(Math.max(own, overOn === key ? widths.over! : 0)), lines: overOn === key ? 2 : 1 };
  };
  const above: { id: 'spent' | 'forecast' | 'budget'; center: number; width: number }[] = [
    { id: 'spent', center: spentEnd, width: block('spent').w },
    ...(forecastShown ? [{ id: 'forecast' as const, center: bars.forecast!.endX, width: block('forecast').w }] : []),
    { id: 'budget', center: budgetX, width: block('budget').w },
  ];
  const placed = packLabels(above, width, above.length);
  const rowLines = Array.from({ length: above.length }, (_, row) => Math.max(0, ...above.filter((a) => placed.get(a.id)?.row === row).map((a) => block(a.id).lines)));
  const rowTop = (row: number) => rowLines.slice(0, row).reduce((y, n) => y + (n > 0 ? n * line + MARK.labelGap : 0), 0);
  const band = rowTop(rowLines.length);
  const rowGap = MARK.labelLine * 2;
  const rows = bars.bars.map((bar, i) => ({ kind: bar.kind, top: band + MARK.labelLine + i * (thickness + rowGap) }));
  const barsBottom = rows[1]!.top + thickness;
  const labels: BudgetLabel[] = above.map((a) => {
    const at = placed.get(a.id)!;
    const lines: BudgetLabel['lines'] = [a.id, ...(overOn === a.id ? (['over'] as const) : [])];
    return { key: a.id, x: at ? at.x : clamp(a.center - a.width / 2, 0, Math.max(0, width - a.width)), width: a.width, y: at ? rowTop(at.row) : 0, align: at ? at.align : 'center', lines };
  });
  // The work done's amount at the end of its bar, where the rest of the track leaves room; beneath the bar otherwise.
  const earnedEnd = dir === 'rtl' ? earned.x : earned.x + earned.width;
  const ew = room(widths.earned);
  const after = dir === 'rtl' ? earnedEnd - MARK.labelLine - ew : earnedEnd + MARK.labelLine;
  const crossesBudget = after < budgetX + MARK.labelGap && after + ew > budgetX - MARK.labelGap;
  const fits = after >= 0 && after + ew <= width && !crossesBudget;
  // Its words start at the bar's end: the label's left edge in English, its right edge in Arabic.
  const fromBar: LabelAlign = dir === 'rtl' ? 'right' : 'left';
  const earnedLabel: BudgetLabel = fits
    ? { key: 'earned', x: round(after), width: ew, y: rows[1]!.top + thickness / 2 - line / 2, align: fromBar, lines: ['earned'] }
    : { key: 'earned', x: dir === 'rtl' ? width - ew : 0, width: ew, y: barsBottom + MARK.labelGap, align: fromBar, lines: ['earned'] };
  const budgetLabel = labels.find((l) => l.key === 'budget')!;
  return {
    bars,
    rows,
    budgetLine: { x: budgetX, y1: budgetLabel.y + line, y2: barsBottom },
    labels: [...labels, earnedLabel],
    height: (fits ? barsBottom : earnedLabel.y + line) + MARK.labelGap,
  };
}

export interface LineBarInput {
  id: string;
  plannedMinor: bigint;
  spentMinor: bigint;
  earnedMinor: bigint;
}

export interface LineBar {
  id: string;
  /** Spent up to the line's budget, in ink. */
  spent: { x: number; width: number };
  /** Spent beyond the budget, in red; zero wide when within it. */
  over: { x: number; width: number };
  /** The budget's mark and the work done's tick, physical x of each. */
  budgetX: number;
  earnedX: number;
  /** The track under the bar, as wide as the line's budget. */
  track: { x: number; width: number };
}

export interface LineBarsLayout {
  width: number;
  thickness: number;
  radius: number;
  bars: LineBar[];
}

/** One bar per line, all on the scale of the largest budget or spending among them. */
export function layoutLineBars({ lines, width, thickness, dir = 'ltr' }: { lines: readonly LineBarInput[]; width: number; thickness: number; dir?: Dir }): LineBarsLayout {
  const max = lines.reduce((a, l) => [a, l.plannedMinor, l.spentMinor].reduce((x, y) => (y > x ? y : x), 0n), 0n);
  const bars = lines.map((l): LineBar => {
    const budgetW = scaled(l.plannedMinor, max, width);
    const within = scaled(l.spentMinor > l.plannedMinor ? l.plannedMinor : l.spentMinor, max, width);
    const over = l.spentMinor > l.plannedMinor ? scaled(l.spentMinor, max, width) - budgetW : 0;
    const earnedW = scaled(l.earnedMinor, max, width);
    return {
      id: l.id,
      spent: { x: physical(0, within, width, dir), width: round(within) },
      over: { x: physical(budgetW, over, width, dir), width: round(over) },
      budgetX: round(dir === 'rtl' ? width - budgetW : budgetW),
      earnedX: round(dir === 'rtl' ? width - earnedW : earnedW),
      track: { x: physical(0, budgetW, width, dir), width: round(budgetW) },
    };
  });
  return { width, thickness, radius: barRadius(thickness), bars };
}
