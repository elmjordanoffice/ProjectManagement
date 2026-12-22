/**
 * What the money rows of Today's "Waiting for your decision" are counted from, for the managers
 * (docs/spaces-and-registers.md section 4): the decision log and the change log. The domain's one rule,
 * `todayCounts`, counts them for Today, its ring and the navigation's badges alike (decision E138).
 */
import type { TodayCountSources } from '@almodeer/domain';
import { useChangeLog, useDecisionLog, useManagesProject } from './data';

export function useMoneySources(): {
  sources: Pick<TodayCountSources, 'decisions' | 'changes'>;
  loading: boolean;
  queries: readonly { isError: boolean; error: { message: string } | null; data: unknown; refetch: () => unknown }[];
} {
  const manages = useManagesProject();
  const decisions = useDecisionLog(manages);
  const changes = useChangeLog();
  if (!manages) return { sources: { decisions: null, changes: null }, loading: false, queries: [] };
  return { sources: { decisions: decisions.data, changes: changes.data }, loading: decisions.isLoading || changes.isLoading, queries: [decisions, changes] };
}
