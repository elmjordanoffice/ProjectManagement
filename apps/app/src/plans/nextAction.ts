/**
 * The one next action for each plan, worded at the foot of its card on Charter and plans (UX-50),
 * and the order the cards are shown in: the plans that wait on the manager first.
 */
import { formatDate, interpolate, pluralise, type Locale, type Messages } from '@almodeer/i18n';
import type { PlanItem } from './data';
import { isRunning } from './status';

export type PlanAction =
  | { key: 'answer'; count: number }
  | { key: 'ask' }
  | { key: 'askAgain' }
  | { key: 'approve' }
  | { key: 'draft' }
  | { key: 'approveOther' }
  | { key: 'reviewing' }
  | { key: 'drafting' }
  | { key: 'approved'; on: Date }
  | { key: 'none' };

/** Lower comes first: what the manager can do now, then what waits on someone else, then what is done. */
const RANK: Record<PlanAction['key'], number> = { answer: 0, ask: 1, askAgain: 1, approve: 2, draft: 3, approveOther: 4, reviewing: 5, drafting: 5, approved: 6, none: 7 };

/**
 * What a plan needs next. A draft with open points needs answers first; a draft never reviewed, or
 * changed since its review, needs a second opinion; then it is ready to approve, by the project
 * manager alone. People who only read the plans see when each was approved.
 */
export function planAction(p: PlanItem, roles: { canManage: boolean; canApprove: boolean }): PlanAction {
  if (!roles.canManage) return p.approved ? { key: 'approved', on: new Date(p.approved.approvedAt) } : { key: 'none' };
  if (isRunning(p.draftRun?.status)) return { key: 'drafting' };
  if (!p.current) return { key: 'draft' };
  if (p.current.status !== 'draft') return p.approved ? { key: 'approved', on: new Date(p.approved.approvedAt) } : { key: 'none' };
  const review = p.review;
  if (isRunning(review?.status)) return { key: 'reviewing' };
  if (review && review.open > 0) return { key: 'answer', count: review.open };
  if (!review) return { key: 'ask' };
  if (review.stale) return { key: 'askAgain' };
  return roles.canApprove ? { key: 'approve' } : { key: 'approveOther' };
}

/** The action in words, such as "6 points to answer" or "Approved 6 Dec". */
export function planActionText(m: Messages, locale: Locale, action: PlanAction): string {
  const n = m.plans.next;
  switch (action.key) {
    case 'answer':
      return pluralise(locale, n.answer, action.count);
    case 'approved':
      return interpolate(n.approved, { date: formatDate(locale, action.on, 'short') });
    case 'none':
      return m.plans.statuses.none;
    default:
      return n[action.key];
  }
}

/** The manager can act on it now. */
export function waitsOnYou(action: PlanAction): boolean {
  return action.key === 'answer' || action.key === 'ask' || action.key === 'askAgain' || action.key === 'approve';
}

/** The plans in the order their cards are shown: those that wait on the manager first, the plan set's own order within each. */
export function byNextAction<T extends PlanItem>(plans: readonly T[], roles: { canManage: boolean; canApprove: boolean }): T[] {
  return plans
    .map((p, i) => ({ p, i, rank: RANK[planAction(p, roles).key] }))
    .sort((a, b) => a.rank - b.rank || a.i - b.i)
    .map((x) => x.p);
}
