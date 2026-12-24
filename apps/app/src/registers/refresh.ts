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
