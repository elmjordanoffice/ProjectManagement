/**
 * What the project owes a client or vendor, read from the plan itself: every task of its own, not a
 * phase, that is owed to them, with someone assigned or not. A commitment is a task somebody owns, so
 * a date the contract sets and nobody has taken on yet is owed all the same and is counted here.
 */
import type { PlanTask } from '../plan/data';

export type OwedTask = Pick<PlanTask, 'owedToPartyId' | 'summary' | 'status' | 'assignees'>;

export interface Owed<T> {
  all: T[];
  open: T[];
  /** The open ones nobody is assigned to. */
  unowned: T[];
}

export function owedTo<T extends OwedTask>(tasks: readonly T[], partyId: string): Owed<T> {
  const all = tasks.filter((x) => !x.summary && x.owedToPartyId === partyId);
  const open = all.filter((x) => x.status !== 'done');
  return { all, open, unowned: open.filter((x) => x.assignees.length === 0) };
}
