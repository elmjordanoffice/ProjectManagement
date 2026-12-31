/**
 * What comes first in Project health (docs/ui/pages/roles.md section 16): the area with the most to see to, in it the
 * checks that are late or over, and of those the one that says the most. Report and Project health both read it here, so
 * the page with the detail never says something else than the page that leads to it.
 */
import type { CheckState, Ring, RingCheck, RingCheckKey, RingDomain } from './rings';

const WORST: readonly CheckState[] = ['late', 'attention', 'fine', 'no_data'];

/** Of an area's checks that stand alike, which says the most: what it comes to before what it is made of. */
const SAYS_MOST: Readonly<Record<RingDomain, readonly RingCheckKey[]>> = {
  governance: ['decisions_late', 'changes_unsent', 'sprints_unrecorded'],
  scope: ['requests_late', 'no_criteria', 'checks_not_passed', 'items_unanswered', 'items_without_criteria'],
  schedule: ['finish_after_contract', 'dates_missed', 'dates_expected_missed', 'dates_unlinked', 'releases_after_due', 'critical_at_risk', 'dependencies_late', 'duties_late'],
  finance: ['forecast_over', 'payments_overdue', 'lines_over', 'acceptances_unbilled'],
  stakeholders: ['reports_late', 'parties_quiet', 'owed_to_client_at_risk', 'parties_unreached', 'engagement_gaps'],
  resources: ['over_capacity', 'unassigned', 'accountability', 'columns_over_limit'],
  risk: ['assumptions_unverified', 'issues', 'risks_past_review', 'risks_incomplete'],
};

/** An area's checks, the late ones first and those without data last; those that stand alike keep their order. */
export const checksWorstFirst = <C extends Pick<RingCheck, 'state'>>(checks: readonly C[]): C[] => [...checks].sort((a, b) => WORST.indexOf(a.state) - WORST.indexOf(b.state));

type Troubled = Pick<Ring, 'domain'> & { checks: readonly RingCheck[] };

/** The check an area's one reason comes from; null while nothing in it needs attention. */
export function leadCheck<R extends Troubled>(ring: R): R['checks'][number] | null {
  const order = SAYS_MOST[ring.domain];
  const troubled = ring.checks.filter((check) => check.state === 'late' || check.state === 'attention');
  return troubled.sort((a, b) => WORST.indexOf(a.state) - WORST.indexOf(b.state) || order.indexOf(a.key) - order.indexOf(b.key))[0] ?? null;
}

/** The areas with the most to see to first, and of as many the one with more late; the rest in the order they are checked. */
export function areasWorstFirst<R extends Troubled>(rings: readonly R[]): R[] {
  const count = (ring: R, ...states: CheckState[]) => ring.checks.filter((check) => states.includes(check.state)).length;
  const weigh = (ring: R) => [count(ring, 'late', 'attention'), count(ring, 'late'), ring.checks.some((check) => check.state === 'fine') ? 1 : 0] as const;
  return [...rings].sort((a, b) => {
    const [x, y] = [weigh(a), weigh(b)];
    return y[0] - x[0] || y[1] - x[1] || y[2] - x[2];
  });
}
