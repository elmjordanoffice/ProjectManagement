/**
 * Delivery and acceptance of a milestone owed to a party (docs/living-plans.md 6.1). The client
 * reviews a delivery within the window the contract gives; only the project manager may count a
 * silent client as having accepted, after the window has ended, and only under the clause that
 * says so. These functions say what may happen next; the database enforces the same rules.
 */

export const ACCEPTANCE_STATUSES = ['delivered', 'defects', 'accepted', 'deemed'] as const;
export type AcceptanceStatus = (typeof ACCEPTANCE_STATUSES)[number];

/** How an acceptance is evidenced. `in_app` is the client's own answer in Almodeer. */
export const ACCEPTANCE_EVIDENCE = ['in_app', 'letter', 'email', 'signed_form', 'minutes', 'other'] as const;
export type AcceptanceEvidence = (typeof ACCEPTANCE_EVIDENCE)[number];

/** Evidence a manager may record for an answer received outside the app. */
export const RECORDED_EVIDENCE = ['letter', 'email', 'signed_form', 'minutes', 'other'] as const satisfies readonly AcceptanceEvidence[];
export type RecordedEvidence = (typeof RECORDED_EVIDENCE)[number];

/** Accepted by the client, or counted as accepted under the contract: either releases the instalment. */
export function isAccepted(status: AcceptanceStatus): boolean {
  return status === 'accepted' || status === 'deemed';
}

/** Whether a delivery stands: one the client sent back is no delivery until it is made again. In the database, `app.milestone_delivered_day` (migration 0127) reads the same. */
export function deliveryStands(status: AcceptanceStatus): boolean {
  return status !== 'defects';
}

/**
 * Met: marked done in the plan, or, for a milestone owed to a party outside the team, accepted by it or
 * counted as accepted under the contract. The one rule every page reads "done" by (docs/reports-and-sponsor.md
 * section 9.2): once the party has accepted a milestone it is never called late, whoever has yet to mark it
 * done in the plan. In the database, `app.milestone_met` (migration 0127) reads the same. On which day it was done
 * is another question, which the database's `app.milestone_done_day` answers: the day it was delivered (E164).
 */
export function isMet(t: { status: 'not_started' | 'in_progress' | 'done'; owedToParty: boolean }, accepted: boolean): boolean {
  return t.status === 'done' || (t.owedToParty && accepted);
}

/**
 * Where the client's review stands on a date:
 * - answered: accepted, counted as accepted, or defects listed;
 * - no_window: delivered with no review rule, so there is no end to wait for;
 * - open: the window runs past today;
 * - ends_today: today is the window's last day, so silence does not count yet;
 * - ended: the window closed with no answer.
 */
export type ReviewState = 'answered' | 'no_window' | 'open' | 'ends_today' | 'ended';

export function reviewState(acceptance: { status: AcceptanceStatus; reviewDue: string | null }, today: string): ReviewState {
  if (acceptance.status !== 'delivered') return 'answered';
  if (acceptance.reviewDue === null) return 'no_window';
  if (today < acceptance.reviewDue) return 'open';
  return today === acceptance.reviewDue ? 'ends_today' : 'ended';
}

/**
 * Why a date cannot be recorded as the day a silent client is counted as having accepted: it
 * must come after the review ended and no later than today. Null when the date is acceptable.
 */
export function deemedDateProblem(deemedOn: string, reviewDue: string, today: string): 'review_not_ended' | 'after_today' | null {
  if (deemedOn <= reviewDue) return 'review_not_ended';
  if (deemedOn > today) return 'after_today';
  return null;
}

export interface AcceptanceView {
  status: AcceptanceStatus;
  reviewDue: string | null;
  /** Whether the project manager has asked the client to answer in the app. */
  shared: boolean;
  /** Whether its payment request has been approved or sent, which freezes it. */
  frozen: boolean;
  /** Whether its review rule says silence counts as accepted, citing a confirmed clause. */
  silenceCounts: boolean;
  /** Which delivery this is: 1, and one more each time the work was delivered again. */
  round: number;
  /** Whether the delivery this one replaced is kept, to be put back. One that a delivered release gave keeps none. */
  replacesKept: boolean;
  /** Whether the client gave the answer in Almodeer themselves. */
  answeredInApp: boolean;
}

/** What was recorded last and may be taken back: a delivery made again, or an answer a manager recorded for the client. */
export type TakenBack = 'delivery' | 'answer';

export interface AcceptanceActions {
  /** Ask the client to answer in Almodeer. Project manager only. */
  share: boolean;
  /** Record an acceptance or defects received outside the app. */
  record: boolean;
  /** Record that the work was delivered again after defects. */
  deliverAgain: boolean;
  /** Count a silent client as having accepted. Project manager only, from the day after the review ended. */
  countAsAccepted: boolean;
  /**
   * Take back what was recorded last, where it was a mistake: a delivery made again, while nobody has answered it or was asked about
   * it, so the one before it stands as it stood; or an answer a manager recorded. What the client answered in Almodeer stays.
   */
  takeBack: TakenBack | null;
  /**
   * Remove a delivery recorded in error, whole: the first one, with no answer. Project manager only. What the client said of it, in
   * any round, doesn't go by one press.
   */
  remove: boolean;
}

/** What the person may do next with a delivery, by their role and the date. */
export function acceptanceActions(a: AcceptanceView, today: string, who: { manages: boolean; isProjectManager: boolean }): AcceptanceActions {
  const none: AcceptanceActions = { share: false, record: false, deliverAgain: false, countAsAccepted: false, takeBack: null, remove: false };
  if (!who.manages || a.frozen) return none;
  const delivered = a.status === 'delivered';
  return {
    share: who.isProjectManager && delivered && !a.shared,
    record: delivered,
    deliverAgain: a.status === 'defects',
    countAsAccepted: who.isProjectManager && a.silenceCounts && reviewState(a, today) === 'ended',
    takeBack: delivered && a.replacesKept && !a.shared ? 'delivery' : a.status === 'defects' && !a.answeredInApp ? 'answer' : null,
    remove: who.isProjectManager && delivered && a.round === 1,
  };
}

/** How many deliveries the client did not answer in time: the manager's "{n} deliveries the client did not answer in time". */
export function unansweredInTime(acceptances: readonly { status: AcceptanceStatus; reviewDue: string | null }[], today: string): number {
  return acceptances.filter((a) => reviewState(a, today) === 'ended').length;
}
