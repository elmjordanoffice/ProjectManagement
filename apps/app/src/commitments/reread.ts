import type { QueryClient } from '@tanstack/react-query';
import type { useTRPC } from '../lib/trpc';

/**
 * Reads the commitments again after a change to something else that they follow. Whoever made it waits for what a page draws of
 * them, as what somebody last said of an item. The drafts are drawn by the frame, so they are read beside, and nobody waits.
 */
export function rereadCommitments(qc: QueryClient, trpc: ReturnType<typeof useTRPC>): Promise<unknown> {
  void qc.invalidateQueries(trpc.commitments.drafts.pathFilter());
  return Promise.all([trpc.commitments.list, trpc.commitments.party, trpc.commitments.between].map((read) => qc.invalidateQueries(read.pathFilter())));
}
