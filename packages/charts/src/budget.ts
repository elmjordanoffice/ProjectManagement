/**
 * Budget against work done, and the budget lines (docs/design-system.md section 14.4; docs/
 * spaces-and-registers.md section 6.10). Amounts are whole minor units as bigint, scaled to widths
 * here, so the drawing and the words come from the same figures.
 *
 * - Budget against work done: two measures on one money scale up to the total budget, spent to date
 *   in ink and the value of the work done in muted ink. The budget is the track each bar sits on; the
 *   part of spending beyond the budget is red. The forecast to completion continues spending, dashed.
 * - Budget lines: one bar per line on one money scale, spent in ink up to the line's budget and red
 *   beyond it, the budget as a 1.5 muted mark, as capacity is on workload bars, and the work done as a
 *   2 px muted tick across the bar.
 */
import { round } from './geometry';
import { barRadius, type Dir, type Role } from './sizes';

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

export interface BudgetBarsLayout {
  width: number;
  thickness: number;
  radius: number;
  /** The budget's track, from the reading start. */
  track: { x: number; width: number };
  bars: MoneyBar[];
  /**
   * The forecast to completion as spending's dashed continuation: the part within the budget, the
   * part past it (red, zero wide when within it), and where the forecast ends; null without one.
   */
  forecast: { x: number; width: number; overX: number; overWidth: number; endX: number } | null;
}

/** Where an amount falls across a width on a scale up to `max`, from the reading start. */
function scaled(amount: bigint, max: bigint, width: number): number {
  if (max <= 0n || amount <= 0n) return 0;
  const clamped = amount > max ? max : amount;
  return Number((clamped * 1_000_000n) / max) / 1_000_000 * width;
}

const physical = (from: number, span: number, width: number, dir: Dir) => round(dir === 'rtl' ? width - from - span : from);

/**
 * The two bars of budget against work done. The scale reaches the budget, or the spending or the
 * forecast when it is over. With a forecast to completion (step 3c), spending continues as a dashed
 * part up to the forecast, and the forecast's part past the budget is red.
 */
export function layoutBudgetBars({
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
  /** The forecast at the rate so far; null with too little data. */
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
  // The dashed continuation of spending: from what is spent to the forecast, within the budget, then the part past it.
  let forecast: BudgetBarsLayout['forecast'] = null;
  if (forecastMinor !== null && forecastMinor > spentMinor) {
    const fromW = scaled(spentMinor > plannedMinor ? plannedMinor : spentMinor, max, width);
    const toW = scaled(forecastMinor > plannedMinor ? plannedMinor : forecastMinor, max, width);
    const overFrom = scaled(spentMinor > plannedMinor ? spentMinor : plannedMinor, max, width);
    const over = forecastMinor > plannedMinor ? scaled(forecastMinor, max, width) - overFrom : 0;
    forecast = {
      x: physical(fromW, toW - fromW, width, dir),
      width: round(Math.max(0, toW - fromW)),
      overX: physical(overFrom, over, width, dir),
      overWidth: round(Math.max(0, over)),
      endX: round(dir === 'rtl' ? width - scaled(forecastMinor, max, width) : scaled(forecastMinor, max, width)),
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
