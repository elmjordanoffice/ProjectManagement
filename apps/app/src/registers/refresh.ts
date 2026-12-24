/** What the app reads again when something in the registers changed, kept apart from the hooks so that it can be used and checked without a screen. */
import type { QueryClient } from '@tanstack/react-query';
import type { useTRPC } from '../lib/trpc';

/**
 * After any change: every register and view, since one record shows in many, what the navigation
 * offers, the checks and drafts waiting, readiness and the plans drawn from the registers.
 */
export function refreshRegisters(qc: QueryClient, trpc: ReturnType<typeof useTRPC>): Promise<unknown> {
  return Promise.all([
    qc.invalidateQueries(trpc.registers.pathFilter()),
    qc.invalidateQueries(trpc.registerPages.pathFilter()),
    qc.invalidateQueries(trpc.stakeholders.pathFilter()),
    qc.invalidateQueries(trpc.communication.pathFilter()),
    qc.invalidateQueries(trpc.matrix.pathFilter()),
    qc.invalidateQueries(trpc.quality.pathFilter()),
    qc.invalidateQueries(trpc.gaps.pathFilter()),
    qc.invalidateQueries(trpc.drafting.pathFilter()),
    qc.invalidateQueries(trpc.plans.pathFilter()),
    qc.invalidateQueries(trpc.readiness.pathFilter()),
  ]);
}

/** The same for whoever waits for it: done when the entries, the people, the messages and what is missing from them are read, while the rest is still on its way. */
export async function readEntriesAgain(qc: QueryClient, trpc: ReturnType<typeof useTRPC>): Promise<void> {
  void refreshRegisters(qc, trpc);
  // These join the reads that have just begun.
  await Promise.all([trpc.registers, trpc.registerPages, trpc.stakeholders, trpc.communication, trpc.gaps].map((of) => qc.invalidateQueries(of.pathFilter(), { cancelRefetch: false })));
}
