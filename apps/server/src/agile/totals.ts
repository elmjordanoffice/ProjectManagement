/** A sprint's totals as the agile modules of packages/domain count them, from the database's columns. */
import type { SprintTotals } from '@almodeer/domain';

/** Points as whole tenths: 2.5 points is 25. */
export const tenthsOf = (points: number | string | null): number | null => (points === null ? null : Math.round(Number(points) * 10));

/** What a sprint recorded at its start or its close: points only when no item lacked an estimate; null before it recorded anything. */
export function sprintTotals(items: number | null, points: number | string | null, unestimated: number | null): SprintTotals | null {
  if (items === null) return null;
  return { items, pointsTenths: (unestimated ?? 0) > 0 ? null : tenthsOf(points ?? 0) };
}
