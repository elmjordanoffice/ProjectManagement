/**
 * Readiness: what a strong project manager has ready at each stage, checked against the project's
 * own evidence (Phase 1b). Items Almodeer can see for itself are checked automatically; the rest
 * are confirmed by the project manager with a note, until later phases give them evidence.
 */
import { READINESS, type Stage } from './path';
import type { PlanKind, PlanSummary } from './plans';

export const READINESS_STATUSES = ['ready', 'missing', 'not_applicable'] as const;
export type ReadinessStatus = (typeof READINESS_STATUSES)[number];

/** What the manager can record: an item done that Almodeer cannot see, or one that does not apply here. */
export const READINESS_MARKS = ['ready', 'not_applicable'] as const;
export type ReadinessMarkStatus = (typeof READINESS_MARKS)[number];

export interface ReadinessMark {
  key: string;
  status: ReadinessMarkStatus;
  note: string;
}

/** Counts and approved plans only: never the contract's words, so anyone who sees the project may see it. */
export interface ReadinessEvidence {
  reading: { finished: boolean; proposed: number; confirmed: number };
  findings: { open: number; total: number };
  questions: { open: number; total: number };
  sponsorNamed: boolean;
  clientEmailSent: boolean;
  /**
   * Deadlines the contract still gives two dates for, open with the client (app.open_date_conflicts).
   * Each is an issue not yet settled.
   */
  dateConflicts?: number;
  /** The summary of each plan's approved version. */
  approved: Partial<Record<PlanKind, PlanSummary>>;
  /** Deliveries recorded, and how many are not accepted yet: delivered and waiting for the client's answer, or with defects listed and waiting to be delivered again. */
  acceptances: { recorded: number; waiting: number };
  /** Payment requests due (acceptances with an instalment, and payment events entered) and how many of them were sent. */
  payments: { due: number; sent: number };
}

export type ReadinessReason =
  | 'reading_not_done'
  | 'facts_waiting'
  | 'facts_reviewed'
  | 'plan_not_approved'
  | 'purpose_missing'
  | 'purpose_stated'
  | 'sponsor_missing'
  | 'sponsor_named'
  | 'register_empty'
  | 'register_approved'
  | 'issues_open'
  | 'issues_settled'
  | 'email_sent'
  | 'deliverables_without_acceptance'
  | 'acceptance_complete'
  | 'milestones_late'
  | 'buffer_missing'
  | 'buffer_held'
  | 'responsibilities_empty'
  | 'rows_without_accountable'
  | 'responsibilities_clear'
  | 'no_risks'
  | 'risks_without_owner'
  | 'risks_owned'
  | 'communication_empty'
  | 'communication_planned'
  | 'changes_missing'
  | 'changes_described'
  | 'acceptance_recorded'
  | 'acceptance_waiting'
  | 'no_acceptance_yet'
  | 'payments_claimed'
  | 'payments_unclaimed'
  | 'no_payments_yet'
  | 'marked_ready'
  | 'marked_not_applicable'
  | 'needs_your_mark';

export interface ReadinessItem {
  key: string;
  status: ReadinessStatus;
  /** True when Almodeer checks it from the project's evidence. */
  auto: boolean;
  reason: ReadinessReason;
  /** The number the reason speaks of, when it has one. */
  count: number | null;
  /** The plan the item depends on, when it depends on one. */
  plan: PlanKind | null;
  /** The manager's note, when the item was marked. */
  note: string | null;
}

type Outcome = Pick<ReadinessItem, 'status' | 'reason'> & { count?: number; plan?: PlanKind };

const ready = (reason: ReadinessReason, count?: number, plan?: PlanKind): Outcome => ({ status: 'ready', reason, count, plan });
const missing = (reason: ReadinessReason, count?: number, plan?: PlanKind): Outcome => ({ status: 'missing', reason, count, plan });

/** Each item Almodeer can check, and how. */
const CHECKS: Record<string, (e: ReadinessEvidence) => Outcome> = {
  contractUnderstood: (e) => {
    if (!e.reading.finished || e.reading.confirmed + e.reading.proposed === 0) return missing('reading_not_done');
    if (e.reading.proposed > 0) return missing('facts_waiting', e.reading.proposed);
    return ready('facts_reviewed', e.reading.confirmed);
  },
  objectiveStated: (e) => {
    const charter = e.approved.charter;
    if (!charter) return missing('plan_not_approved', undefined, 'charter');
    return charter.purposeStated ? ready('purpose_stated', undefined, 'charter') : missing('purpose_missing', undefined, 'charter');
  },
  sponsorNamed: (e) => (e.sponsorNamed ? ready('sponsor_named') : missing('sponsor_missing')),
  partiesKnown: (e) => {
    const register = e.approved.stakeholders;
    if (!register) return missing('plan_not_approved', undefined, 'stakeholders');
    return register.rows > 0 ? ready('register_approved', register.rows, 'stakeholders') : missing('register_empty', undefined, 'stakeholders');
  },
  gapsRaised: (e) => {
    if (!e.reading.finished) return missing('reading_not_done');
    const open = e.findings.open + e.questions.open + (e.dateConflicts ?? 0);
    if (open === 0) return ready('issues_settled');
    if (e.clientEmailSent) return ready('email_sent');
    return missing('issues_open', open);
  },
  acceptanceCriteria: (e) => {
    const scope = e.approved.scope;
    if (!scope) return missing('plan_not_approved', undefined, 'scope');
    if (scope.deliverablesWithoutAcceptance > 0) return missing('deliverables_without_acceptance', scope.deliverablesWithoutAcceptance, 'scope');
    return ready('acceptance_complete', undefined, 'scope');
  },
  scheduleBuffer: (e) => {
    const schedule = e.approved.schedule;
    if (!schedule) return missing('plan_not_approved', undefined, 'schedule');
    if (schedule.milestonesLate > 0) return missing('milestones_late', schedule.milestonesLate, 'schedule');
    if (!schedule.bufferDescribed) return missing('buffer_missing', undefined, 'schedule');
    return ready('buffer_held', undefined, 'schedule');
  },
  responsibilities: (e) => {
    const matrix = e.approved.responsibilities;
    if (!matrix) return missing('plan_not_approved', undefined, 'responsibilities');
    if (matrix.rows === 0) return missing('responsibilities_empty', undefined, 'responsibilities');
    if (matrix.rowsWithoutOneAccountable > 0) return missing('rows_without_accountable', matrix.rowsWithoutOneAccountable, 'responsibilities');
    return ready('responsibilities_clear', matrix.rows, 'responsibilities');
  },
  topRisks: (e) => {
    const risks = e.approved.risks;
    if (!risks) return missing('plan_not_approved', undefined, 'risks');
    if (risks.rows === 0) return missing('no_risks', undefined, 'risks');
    if (risks.highRisksWithoutOwnerOrResponse > 0) return missing('risks_without_owner', risks.highRisksWithoutOwnerOrResponse, 'risks');
    return ready('risks_owned', risks.rows, 'risks');
  },
  communication: (e) => {
    const plan = e.approved.communication;
    if (!plan) return missing('plan_not_approved', undefined, 'communication');
    return plan.rows > 0 ? ready('communication_planned', plan.rows, 'communication') : missing('communication_empty', undefined, 'communication');
  },
  changeControl: (e) => {
    const scope = e.approved.scope;
    if (!scope) return missing('plan_not_approved', undefined, 'scope');
    return scope.changesDescribed ? ready('changes_described', undefined, 'scope') : missing('changes_missing', undefined, 'scope');
  },
  acceptanceEvidence: (e) => {
    if (e.acceptances.recorded === 0) return missing('no_acceptance_yet');
    if (e.acceptances.waiting > 0) return missing('acceptance_waiting', e.acceptances.waiting);
    return ready('acceptance_recorded', e.acceptances.recorded);
  },
  finalPayments: (e) => {
    if (e.payments.due === 0) return missing('no_payments_yet');
    if (e.payments.sent < e.payments.due) return missing('payments_unclaimed', e.payments.due - e.payments.sent);
    return ready('payments_claimed', e.payments.due);
  },
};

export function isAutoReadiness(key: string): boolean {
  return key in CHECKS;
}

/** Every readiness key, for validating what a manager marks. */
export const READINESS_KEYS: readonly string[] = [...new Set(Object.values(READINESS).flat())];

export function assessReadiness(stage: Stage | 'monitoring', evidence: ReadinessEvidence, marks: readonly ReadinessMark[]): ReadinessItem[] {
  const byKey = new Map(marks.map((m) => [m.key, m]));
  return READINESS[stage].map((key): ReadinessItem => {
    const mark = byKey.get(key);
    const check = CHECKS[key];
    const auto = Boolean(check);
    if (mark?.status === 'not_applicable') return { key, status: 'not_applicable', auto, reason: 'marked_not_applicable', count: null, plan: null, note: mark.note };
    if (!check) {
      if (mark?.status === 'ready') return { key, status: 'ready', auto, reason: 'marked_ready', count: null, plan: null, note: mark.note };
      return { key, status: 'missing', auto, reason: 'needs_your_mark', count: null, plan: null, note: null };
    }
    const outcome = check(evidence);
    return { key, status: outcome.status, auto, reason: outcome.reason, count: outcome.count ?? null, plan: outcome.plan ?? null, note: null };
  });
}
