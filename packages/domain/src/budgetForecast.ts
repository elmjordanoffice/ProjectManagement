/**
 * Budget spent against work done, and the forecast to completion (docs/reports-and-sponsor.md
 * section 7; decision E8). Step 3b computes the totals (budget.ts): the budget, the costs entered
 * and the work done. This adds two forecasts, each from a stated assumption:
 * - if the rest goes as budgeted: spent, plus the budget not yet earned;
 * - at the rate so far: spent, plus the budget not yet earned scaled by what each riyal of work has
 *   cost so far. When spending has bought more work than budgeted, the budget's own rate is used, so
 *   the forecast never assumes the rest will cost less than budgeted. This is the forecast the
 *   visual draws and the status rule reads.
 * Amounts are whole minor units, carried as bigint and rounded half up to the smallest unit, as a
 * payment request's are. Nothing here names a person: a line is a phase, a role or a supplier.
 */

/** No forecast at the rate so far until work done reaches this percent of the budget (decision E26). */
export const COST_FORECAST_MIN_PERCENT = 5n;

export interface BudgetTotals {
  /** How many budget lines there are. */
  lines: number;
  plannedMinor: bigint;
  spentMinor: bigint;
  /** What the budget set aside for the work done so far. */
  earnedMinor: bigint;
  /** How many costs are entered, and the newest cost date. */
  costs: number;
  costsTo: string | null;
  /** Minor digits of the project's currency: 2 for SAR. */
  digits: number;
}

/**
 * - no_lines: no budget line, so nothing to compare;
 * - no_costs: lines but no cost entered: work done alone;
 * - too_early: work done is below 5% of the budget, so no forecast at the rate so far;
 * - forecast: both forecasts.
 */
export type BudgetForecastCase = 'no_lines' | 'no_costs' | 'too_early' | 'forecast';

export interface BudgetForecast {
  case: BudgetForecastCase;
  plannedMinor: bigint;
  spentMinor: bigint;
  earnedMinor: bigint;
  /** If the rest goes as budgeted: spent plus the budget not yet earned. */
  asBudgetedMinor: bigint;
  /** By how much the "as budgeted" figure passes the budget; zero when within it. */
  asBudgetedOverMinor: bigint;
  /** At the rate so far; null unless the case is a forecast. */
  atRateMinor: bigint | null;
  /** By how much the forecast at the rate so far passes the budget; zero when within it, null with no forecast. */
  overMinor: bigint | null;
  /** What one whole unit of work (SAR 1.00) has cost so far, in minor units; null until work is done and costs are entered. */
  rateMinor: bigint | null;
  /** Spent and work done as fractions of the budget, for "11.3% of the budget". */
  spentShare: number | null;
  earnedShare: number | null;
  costsTo: string | null;
  /** The status rule's two cost reasons: spent beyond the budget, and the forecast at the rate so far above it. */
  spentOver: boolean;
  forecastOver: boolean;
}

/** Rounds a fraction of non-negative bigints half up. */
function divideHalfUp(numerator: bigint, denominator: bigint): bigint {
  return (numerator * 2n + denominator) / (denominator * 2n);
}

const share = (part: bigint, whole: bigint) => (whole > 0n ? Number((part * 1_000_000n) / whole) / 1_000_000 : null);

/** The forecast to completion from the budget's totals. */
export function budgetForecast(t: BudgetTotals): BudgetForecast {
  const left = t.plannedMinor > t.earnedMinor ? t.plannedMinor - t.earnedMinor : 0n;
  const asBudgetedMinor = t.spentMinor + left;
  const over = (amount: bigint) => (amount > t.plannedMinor ? amount - t.plannedMinor : 0n);
  const base = {
    plannedMinor: t.plannedMinor,
    spentMinor: t.spentMinor,
    earnedMinor: t.earnedMinor,
    asBudgetedMinor,
    asBudgetedOverMinor: over(asBudgetedMinor),
    atRateMinor: null,
    overMinor: null,
    rateMinor: null,
    spentShare: share(t.spentMinor, t.plannedMinor),
    earnedShare: share(t.earnedMinor, t.plannedMinor),
    costsTo: t.costsTo,
    spentOver: t.lines > 0 && t.spentMinor > t.plannedMinor,
    forecastOver: false,
  };
  if (t.lines === 0) return { ...base, case: 'no_lines', spentShare: null, earnedShare: null };
  if (t.costs === 0) return { ...base, case: 'no_costs' };
  const unit = 10n ** BigInt(t.digits);
  const rateMinor = t.earnedMinor > 0n ? divideHalfUp(t.spentMinor * unit, t.earnedMinor) : null;
  if (t.earnedMinor * 100n < t.plannedMinor * COST_FORECAST_MIN_PERCENT || t.earnedMinor === 0n) return { ...base, case: 'too_early', rateMinor };
  // The rest costs what each riyal of work has cost so far, never less than the budget's own rate.
  const atRateMinor = t.spentMinor > t.earnedMinor ? t.spentMinor + divideHalfUp(left * t.spentMinor, t.earnedMinor) : asBudgetedMinor;
  return { ...base, case: 'forecast', rateMinor, atRateMinor, overMinor: over(atRateMinor), forecastOver: atRateMinor > t.plannedMinor };
}
