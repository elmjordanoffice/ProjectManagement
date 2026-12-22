/**
 * What the registers' rows of Today's "Waiting for your decision" are counted from (docs/spaces-and-registers.md
 * section 4): the drafting state, which the server tells the managers alone (drafting.state). The domain's one
 * rule, `todayCounts`, counts the drafts and proposed changes to confirm (section 8) and the risks, issues and
 * dependencies past their date (section 7.2) for Today, its ring and the navigation's badge alike (decision E138).
 */
import type { TodayCountSources } from '@almodeer/domain';
import { useDraftingState, useManagesRegisters } from './data';

export function useRegisterSources(): { sources: Pick<TodayCountSources, 'drafting'>; loading: boolean; queries: readonly { isError: boolean; error: { message: string } | null; data: unknown; refetch: () => unknown }[] } {
  const manages = useManagesRegisters();
  const state = useDraftingState();
  if (!manages) return { sources: { drafting: null }, loading: false, queries: [] };
  return { sources: { drafting: state.data }, loading: state.isLoading, queries: [state] };
}
