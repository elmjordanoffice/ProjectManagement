/**
 * The one map of status colours (docs/design-system.md, 3.2), used by every page so a colour means
 * one thing everywhere (UX-46):
 *  - red: late, overdue, will miss, over capacity, and a high risk or finding;
 *  - amber: at risk or behind, and a medium risk or finding, nothing else;
 *  - green: done, approved, confirmed, sure, kept;
 *  - grey or ink: neutral states such as Draft, Waiting, No check-in yet, Likely and On track.
 */
import type { Confidence } from '@almodeer/domain';

export type StatusTone = 'green' | 'amber' | 'red' | 'grey' | 'ink';

/** A task's progress against the plan. */
export const PROGRESS_TONE = { not_started: 'grey', on_track: 'ink', behind: 'amber', late: 'red', done: 'green' } as const satisfies Record<string, StatusTone>;

/** An owner's confidence in a commitment; no check-in yet is grey. */
export const CONFIDENCE_TONE = { sure: 'green', likely: 'ink', at_risk: 'amber', will_miss: 'red' } as const satisfies Record<Confidence, StatusTone>;

/** A commitment done. */
export const KEPT_TONE: StatusTone = 'green';

/** A plan of the plan set: Draft is neutral, Approved green. */
export const PLAN_STATUS_TONE = { none: 'grey', draft: 'grey', approved: 'green', changes: 'ink' } as const satisfies Record<string, StatusTone>;

/** A document that leaves the project, a report among them: a draft is neutral, approved green, sent ink. */
export const OUTGOING_STATUS_TONE = { draft: 'grey', approved: 'green', sent: 'ink', cancelled: 'grey' } as const satisfies Record<string, StatusTone>;

/** A second-opinion point: one waiting for an answer is neutral. */
export const RESPONSE_TONE = { open: 'grey', accepted: 'green', adjusted: 'ink', dismissed: 'grey' } as const satisfies Record<string, StatusTone>;

/** How serious a risk, issue or finding is. Low is neutral, as green would say it is done or sure. */
export const LEVEL_TONE = { high: 'red', medium: 'amber', low: 'grey' } as const satisfies Record<string, StatusTone>;

/** A fact read from a contract: a rejected fact is a decision taken, not trouble. */
export const FACT_TONE = { proposed: 'grey', confirmed: 'green', corrected: 'ink', rejected: 'grey' } as const satisfies Record<string, StatusTone>;

/** A question for the client or a finding: answered or resolved is green, the rest neutral. */
export const ANSWER_TONE = { open: 'grey', answered: 'green', resolved: 'green', dismissed: 'grey' } as const satisfies Record<string, StatusTone>;

/** An item on the readiness list. */
export const READINESS_TONE = { ready: 'green', missing: 'grey', not_applicable: 'grey' } as const satisfies Record<string, StatusTone>;
