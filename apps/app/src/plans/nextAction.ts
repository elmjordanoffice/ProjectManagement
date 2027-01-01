/** What each plan waits for (UX-50), and whose turn it is on Charter and plans. */
import type { ContractStage } from '../contract/reading';
import type { PlanItem } from './data';
import { isRunning } from './status';

export type PlanAction =
  | { key: 'failed'; code: string | null }
  | { key: 'answer'; count: number }
  | { key: 'ask' }
  | { key: 'askAgain' }
  | { key: 'approve' }
  | { key: 'empty' }
  | { key: 'draft' }
  | { key: 'approveOther' }
  | { key: 'reviewing' }
  | { key: 'drafting' }
  | { key: 'approved' }
  | { key: 'none' };

/** What its reader can do now, the most urgent first. */
const TURNS: readonly PlanAction['key'][] = ['failed', 'answer', 'ask', 'askAgain', 'approve', 'empty'];

/** Written from its register while nothing was confirmed there: there is nothing in it to check or to approve. */
export const nothingIn = (p: { fromRegister: boolean; current: { status: string; summary: { filled: number } } | null; approved: unknown }): boolean =>
  p.fromRegister && p.current?.status === 'draft' && !p.approved && !p.current.summary.filled;

/**
 * What a plan needs next. A draft with open points needs answers first; a draft never reviewed, or
 * changed since its review, needs a second opinion; then it is ready to approve, by the project
 * manager alone. People who only read the plans see what was approved.
 */
export function planAction(p: PlanItem, roles: { canManage: boolean; canApprove: boolean }): PlanAction {
  if (!roles.canManage) return { key: p.approved ? 'approved' : 'none' };
  if (isRunning(p.draftRun?.status)) return { key: 'drafting' };
  if (!p.current) return { key: 'draft' };
  if (p.current.status !== 'draft') return { key: p.approved ? 'approved' : 'none' };
  if (nothingIn(p)) return { key: 'empty' };
  if (p.draftRun?.status === 'failed') return { key: 'failed', code: p.draftRun.errorCode };
  const review = p.review;
  if (isRunning(review?.status)) return { key: 'reviewing' };
  if (review && review.open > 0) return { key: 'answer', count: review.open };
  if (!review) return { key: 'ask' };
  if (review.stale) return { key: 'askAgain' };
  return { key: roles.canApprove ? 'approve' : 'approveOther' };
}

/** The reader can act on it now. */
export const waitsOnYou = ({ key }: PlanAction): boolean => TURNS.includes(key);

/** The plan the page's one action is about: what is most urgent, and the plan set's own order within that. */
export function nextOf<T extends { action: PlanAction }>(plans: readonly T[]): T | null {
  const turn = TURNS.find((key) => plans.some((p) => p.action.key === key));
  return plans.find((p) => p.action.key === turn) ?? null;
}

/**
 * What a project with no confirmed fact waits for before a plan can be written, since the server writes none until then: the
 * contract, its reading, a look at what was read, or, without Deputy or an answer of its own, a date confirmed by hand and then
 * a fact written down.
 */
export type FirstFact = 'contract' | 'read' | 'reading' | 'failed' | 'empty' | 'check' | 'dates' | 'byHand' | 'unwritten';

/** `toCheck` and `leftOut` count what was read; `dates` the contract's own that nobody has gone through, null while they aren't known. */
export function firstFact(of: { stage: ContractStage; deputy: boolean; unwritten?: boolean; toCheck: number; leftOut: number; dates: number | null }): FirstFact {
  if (of.stage === 'none') return 'contract';
  if (of.toCheck > 0) return 'check';
  if (!of.deputy) return of.dates === 0 ? 'byHand' : 'dates';
  if (of.unwritten) return 'unwritten';
  if (of.stage === 'reading') return 'reading';
  if (of.stage === 'unread') return 'read';
  // What was left out can still be taken back, so there is something to look at.
  if (of.leftOut > 0) return 'check';
  return of.stage === 'failed' ? 'failed' : 'empty';
}
