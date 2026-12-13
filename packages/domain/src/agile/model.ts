/**
 * The words of the backlog's data that every agile module shares (docs/delivery-and-agile.md
 * sections 5.4, 6.1, 6.3 and 9.1; decisions E47 and E48). Estimates are the team's, 0 to 100 points
 * with one decimal, held here as whole tenths so every sum, average and comparison is exact: 2.5
 * points is 25 tenths. A count says points only when every item it counts has an estimate; otherwise
 * it counts items and says how many have none, because leaving them out, or counting them as nought,
 * would make the work look smaller.
 */

/** The kinds of a plan row: every row before step 3f is a task; a milestone stays a task of duration 0. */
export const ITEM_KINDS = ['task', 'epic', 'story', 'bug'] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];

/** A board column's category; an item's status follows the column it is in. */
export const COLUMN_CATEGORIES = ['not_started', 'in_progress', 'done'] as const;
export type ColumnCategory = (typeof COLUMN_CATEGORIES)[number];

/** How a project sizes its items: points, or a count of items with no estimates (section 5.4). */
export const ESTIMATE_MODES = ['points', 'items'] as const;
export type EstimateMode = (typeof ESTIMATE_MODES)[number];

/** Sprint lengths in weeks: one month or less, as the Scrum Guide sets. */
export const SPRINT_WEEKS = [1, 2, 3, 4] as const;
export type SprintWeeks = (typeof SPRINT_WEEKS)[number];

/** The estimate buttons; any number from 0 to 100 with one decimal can be typed. */
export const ESTIMATE_BUTTONS = [1, 2, 3, 5, 8, 13, 20] as const;

/** An estimate as typed, in tenths of a point; null when it is not one Almodeer keeps: below 0, above 100, or finer than a tenth. */
export function estimateTenths(points: number): number | null {
  if (!Number.isFinite(points) || points < 0 || points > 100) return null;
  const tenths = Math.round(points * 10);
  return Math.abs(tenths - points * 10) < 1e-9 ? tenths : null;
}

/** Tenths of a point as points: 25 is 2.5. */
export const pointsOf = (tenths: number): number => tenths / 10;

/** What a figure counts: points, or items when the project counts items or an item it counts has no estimate. */
export type CountUnit = 'points' | 'items';

/** A count of work, in the unit it can honestly be given in. */
export interface WorkTally {
  unit: CountUnit;
  /** Points (with one decimal at most), or items. */
  amount: number;
  /** Items it counts that have no estimate: why it counts items on a project that counts points. */
  unestimated: number;
}

/** The unit a set of items can be counted in (decision E48). */
export function countUnit(items: readonly { estimateTenths: number | null }[], mode: EstimateMode): CountUnit {
  return mode === 'points' && items.every((i) => i.estimateTenths !== null) ? 'points' : 'items';
}

/** The amount of a set of items in a unit, as an exact whole: tenths of a point, or items. */
export function wholeOf(items: readonly { estimateTenths: number | null }[], unit: CountUnit): number {
  return unit === 'items' ? items.length : items.reduce((a, i) => a + (i.estimateTenths ?? 0), 0);
}

/** A whole of a unit as the figure people read: tenths become points, items stay items. */
export const amountOf = (whole: number, unit: CountUnit): number => (unit === 'points' ? pointsOf(whole) : whole);

/** A set of items counted in the unit it can be given in. */
export function tally(items: readonly { estimateTenths: number | null }[], mode: EstimateMode): WorkTally {
  const unit = countUnit(items, mode);
  return { unit, amount: amountOf(wholeOf(items, unit), unit), unestimated: items.filter((i) => i.estimateTenths === null).length };
}

/** What a sprint held at its start or its close, as recorded: points (null when an item had no estimate) and items. */
export interface SprintTotals {
  pointsTenths: number | null;
  items: number;
}

/** The totals of a set of items, as `app.start_sprint` and `app.close_sprint` record them. */
export function totalsOf(items: readonly { estimateTenths: number | null }[]): SprintTotals {
  return { pointsTenths: items.every((i) => i.estimateTenths !== null) ? wholeOf(items, 'points') : null, items: items.length };
}

/** Recorded totals in a unit, as an exact whole; null when the unit is points and an item had no estimate. */
export function totalsWhole(t: SprintTotals, unit: CountUnit): number | null {
  return unit === 'items' ? t.items : t.pointsTenths;
}

/** One decimal at most, for a figure people read, such as an average or a straight line's 3.8. */
export const oneDecimal = (n: number): number => Math.round(n * 10) / 10;
