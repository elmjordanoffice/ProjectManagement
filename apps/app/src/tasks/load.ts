/**
 * How full a person's week is, for the workload (UX-63). Red is kept for more work than working
 * days, so a real overload stands out; a week given exactly its working days is "Full", drawn
 * neutral with an outline; any other week with work has room. It is planned capacity, not a score.
 */
export type LoadLevel = 'over' | 'full' | 'room' | 'free';

export function loadLevel(cell: { assignedDays: number; capacityDays: number }): LoadLevel {
  if (cell.assignedDays > cell.capacityDays) return 'over';
  if (cell.assignedDays === 0) return 'free';
  return cell.assignedDays === cell.capacityDays ? 'full' : 'room';
}

/** The fewest weeks the grid shows, and the most the server gives at once. */
export const WEEKS_MIN = 8;
export const WEEKS_MAX = 26;

/** As many weeks as fit beside the names, at least eight. */
export function weeksToFit(width: number, nameWidth: number, cellWidth: number): number {
  if (width <= 0) return WEEKS_MIN;
  return Math.max(WEEKS_MIN, Math.min(WEEKS_MAX, Math.floor((width - nameWidth) / cellWidth)));
}
