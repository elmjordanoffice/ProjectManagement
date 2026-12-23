/**
 * The Project plan's filter, kept in the address (`/plan/schedule?filter=late`) so a count elsewhere, such as
 * the Overview's late tasks, opens the plan already filtered, and the filtered plan can be shared or
 * reloaded as it is. Apart from the router so it can be tested on its own; usePlanFilter reads it.
 */
import type { PlanFilter } from './data';

const FILTERS: readonly PlanFilter[] = ['all', 'mine', 'late', 'behind', 'critical', 'dates', 'conflicts'];

/** Reads a filter from the address; anything else shows the whole plan. */
export function planFilterFrom(value: string | string[] | undefined): PlanFilter {
  return FILTERS.find((f) => f === value) ?? 'all';
}
