/**
 * Client requests and decisions waiting for the managers (docs/spaces-and-registers.md section 4),
 * counted the same way for Today's "Waiting for your decision", its ring and the navigation's badges:
 * requests still being assessed, open decisions (the project manager's to decide) and decided ones
 * whose look-back date has come.
 */
import { decisionCounts } from '@almodeer/domain';
import type { MoneyCounts } from '../commitments/decisions';
import { useChangeLog, useDecisionLog, useManagesProject } from './data';

export function useMoneyCounts(): { counts: MoneyCounts | undefined; loading: boolean; queries: readonly { isError: boolean; data: unknown; refetch: () => unknown }[] } {
  const manages = useManagesProject();
  const decisions = useDecisionLog(manages);
  const changes = useChangeLog();
  if (!manages) return { counts: undefined, loading: false, queries: [] };
  const counted = decisions.data ? decisionCounts(decisions.data.decisions, decisions.data.today) : null;
  return {
    counts: counted
      ? {
          requestsToCheck: (changes.data?.log ?? []).filter((c) => c.status === 'assessing').length,
          // A request's decision is counted as a request to check, and a slip as a commitment that will miss, not again as a decision to make;
          // a question asked of the sponsor is theirs to answer.
          toDecide: decisions.data!.decisions.filter((d) => d.status === 'open' && d.kind === 'general' && !d.askedOfSponsor).length,
          toLookBack: counted.lookBack,
          slips: decisions.data!.decisions.filter((d) => d.status === 'open' && d.kind === 'slip').map((d) => d.id),
        }
      : undefined,
    loading: decisions.isLoading || changes.isLoading,
    queries: [decisions, changes],
  };
}
