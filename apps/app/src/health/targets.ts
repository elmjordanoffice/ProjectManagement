import type { RingFeed } from '@almodeer/domain';
import type { HealthCheckKey, RingDomainWord } from '@almodeer/i18n';
import type { TaskPart } from '../task/useTask';
import type { HealthItem } from './contract';

/** What a press on this page leads to: a task beside it, or a page. */
export type Opens = { task: string; part?: TaskPart } | { href: string };

/** Project health, and the page of one of its areas. */
export const HOME = '/report/health';
export const areaPage = (domain: RingDomainWord) => `${HOME}?ring=${domain}`;

/** The Schedule with its panel for a new task open. */
export const ADD_TASK = '/plan/schedule?add=task';
const WHAT_MOVES_THEM = '/plan';
const RISKS = '/plan/risks';

/** Where a thing that a check counts is settled: its own page, or the list it stands in. */
export function itemOpens(key: HealthCheckKey, item: Pick<HealthItem, 'kind' | 'id' | 'number' | 'lacks'>): Opens | null {
  // A party that has gone quiet opens its own line of Not heard yet (docs/foresight.md section 8.5).
  if (key === 'parties_quiet') return { href: `/run/not-heard?party=${item.id}` };
  // What a milestone waits for is chosen in its own Order.
  if (key === 'dates_unlinked') return { task: item.id, part: 'order' };
  switch (item.kind) {
    case 'task':
    case 'item':
      return { task: item.id };
    case 'release':
      return { href: '/plan/backlog?view=releases' };
    case 'column':
      return { href: '/run/sprint?view=board' };
    case 'sprint':
      // A closed sprint with no review opens its review; with a review and no retrospective, its retrospective.
      return { href: `/run/sprint/${item.number}/${item.lacks?.includes('review') ? 'review' : 'retrospective'}` };
    case 'decision':
      return { href: `/run/decisions/${item.id}` };
    case 'request':
      return { href: `/plan/scope/changes/${item.id}` };
    case 'deliverable':
    case 'quality_check':
    case 'acceptance':
      return { href: '/plan/scope' };
    case 'entry':
      return { href: `${RISKS}?view=raid&entry=${item.id}` };
    case 'line':
      return { href: `/plan/budget?view=costs&line=${item.id}` };
    case 'payment':
      return { href: `/plan/documents/outgoing/${item.id}` };
    case 'report':
      return { href: '/report/reports' };
    case 'duty':
      return { href: '/plan/contract?view=dates' };
    case 'party':
      return { href: '/plan/stakeholders?view=communication' };
    case 'row':
      return { href: '/plan/team?view=responsibilities' };
    case 'budget':
      return { href: '/plan/budget' };
    case 'forecast':
      return null;
  }
}

/** Where a check is settled as a whole. The others are settled record by record, from the first. */
const WHOLE: Partial<Record<HealthCheckKey, string>> = {
  dates_missed: WHAT_MOVES_THEM,
  dates_expected_missed: WHAT_MOVES_THEM,
  finish_after_contract: WHAT_MOVES_THEM,
  lines_over: '/plan/budget',
  forecast_over: '/plan/budget',
  over_capacity: '/run/tasks?view=workload',
  engagement_gaps: '/plan/stakeholders',
};

export function checkOpens(key: HealthCheckKey, first: HealthItem | undefined): Opens | null {
  const whole = WHOLE[key];
  if (whole) return { href: whole };
  return first ? itemOpens(key, first) : null;
}

/** Where what would feed an area with nothing recorded is recorded. */
export const FEEDS: Record<RingFeed, string> = {
  decision_log: '/run/decisions',
  quality_checklist: '/plan/scope',
  contract_dates: '/plan/contract?view=dates',
  budget: '/plan/budget?view=costs',
  communication: '/plan/stakeholders?view=communication',
  responsibilities: '/plan/team?view=responsibilities',
  risk_register: RISKS,
};
