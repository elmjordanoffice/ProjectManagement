import type { Tx } from '@almodeer/db';
import { fault, log } from '../logger';

/**
 * One of the things that are prepared together, held apart from the others: one that fails is undone by itself, and the others are
 * kept. So for what opening a project prepares (docs/living-plans.md section 5), which the next opening tries again. The log says
 * which kind it was and on which project, never what it held. Null when it failed.
 */
export async function apart<T>(tx: Tx, projectId: string, what: 'links' | 'review_ends' | 'payment_request' | 'reports' | 'report' | 'slips' | 'slip', make: (one: Tx) => Promise<T>): Promise<T | null> {
  try {
    return await tx.transaction(make);
  } catch (error) {
    log('error', 'prepare.failed', { projectId, what, ...fault(error) });
    return null;
  }
}
