/**
 * The registers' rows of Today's "Waiting for your decision" (docs/spaces-and-registers.md section 4),
 * counted the same way for Today, its ring and the navigation's badge: the drafts and proposed changes
 * waiting to be confirmed (section 8), and the risks, issues and dependencies past their date (section
 * 7.2). The managers' alone: the server tells no one else (drafting.state).
 */
import type { RegisterCounts } from '../commitments/decisions';
import { useDraftingState, useManagesRegisters } from './data';
import { registerCounts } from './waiting';

export function useRegisterCounts(): { counts: RegisterCounts | undefined; loading: boolean; queries: readonly { isError: boolean; data: unknown; refetch: () => unknown }[] } {
  const manages = useManagesRegisters();
  const state = useDraftingState();
  if (!manages) return { counts: undefined, loading: false, queries: [] };
  return {
    counts: state.data?.visible ? registerCounts(state.data) : undefined,
    loading: state.isLoading,
    queries: [state],
  };
}
