/**
 * Readiness: what a strong project manager has ready at each stage, checked against the project's
 * own evidence (Phase 1b). Items Almodeer can see for itself are checked automatically; the rest
 * are confirmed by the project manager with a note, until later phases give them evidence.
 */
import { READINESS, READINESS_AGILE, STAGES, type Stage } from './path';
import type { PlanKind, PlanSummary } from './plans';
import type { ReportScheduleEvidence } from './reportSchedule';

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

/**
 * The stage a project can move to now: nothing in the list of the one it is in is missing, and a stage follows it. Null
 * otherwise. Stages offers the move by it and Today says it, so the two always agree (docs/plan-set.md section 6).
 */
export function readyToMove(lists: readonly { stage: string; items: readonly { status: ReadinessStatus }[] }[], now: Stage): Stage | null {
  const items = lists.find((list) => list.stage === now)?.items;
  return !items || items.some(({ status }) => status === 'missing') ? null : (STAGES[STAGES.indexOf(now) + 1] ?? null);
}

/** Counts and approved plans only: never the contract's words, so anyone who sees the project may see it. */
export interface ReadinessEvidence {
  reading: { finished: boolean; proposed: number; confirmed: number };
  /** False where this copy has no Deputy to read the contract, which changes only what is said. Left out by whoever only counts what is ready. */
  deputy?: boolean;
  findings: { open: number; total: number };
  questions: { open: number; total: number };
  sponsorNamed: boolean;
  clientEmailSent: boolean;
  /**
   * Deadlines the contract still gives two dates for, open with the client (app.open_date_conflicts).
   * The second date comes from an issue the reading raised, so a deadline with two dates and an open
   * issue are one matter: it adds to the count only when more deadlines have two dates than issues are open.
   */
  dateConflicts?: number;
  /** The summary of each plan's approved version. */
  approved: Partial<Record<PlanKind, PlanSummary>>;
  /** The scope statement's draft, for those who may read it: what it lacks is said beside its waiting to be approved. */
  draftScope?: PlanSummary | null;
  /** Deliveries recorded, and how many are not accepted yet: delivered and waiting for the client's answer, or with defects listed and waiting to be delivered again. */
  acceptances: { recorded: number; waiting: number };
  /** Payment requests due (acceptances with an instalment, and payment events entered) and how many of them were sent. */
  payments: { due: number; sent: number };
  /** Counts read from the live registers' confirmed rows (docs/spaces-and-registers.md section 17). */
  registers: RegisterEvidence;
  /**
   * Reports going out on schedule (docs/reports-and-sponsor.md section 17), worked out on the server
   * from the report rules' dates (reportSchedule.ts), which the database cannot date.
   */
  reports?: ReportScheduleEvidence;
  /**
   * Whether a rehearsal is held (docs/foresight.md section 7.5): given while the project is in Starting
   * up with no task started, and after that once a rehearsal was held then, so a project already under
   * way reads the same readiness as before.
   */
  rehearsal?: { held: boolean };
  /**
   * Closing's handover from closure packs (docs/closure-and-portfolio.md section 4.8; E115): how many
   * parties are owed a milestone, and for each that accepted or signed a pack, the day and how. Given by
   * the database from migration 0108; with no party owed a milestone, handover stays the manager's mark.
   */
  handover?: {
    owed: number;
    /** Of the parties owed, those a pack was ever prepared for; the project manager's own mark stands for the rest. */
    prepared?: number;
    answered: { party: string; on: string; via: 'app' | 'paper' }[];
  };
}

/** What readiness reads from the registers: counts only, never an entry. */
export interface RegisterEvidence {
  /** Parties with people on them and no confirmed stakeholder row. */
  partiesWithoutStakeholder: number;
  /** Confirmed deliverables, and those without exactly one person on the project accountable. */
  deliverables: number;
  deliverablesWithoutOneAccountable: number;
  /** Confirmed risks, and the open ones with no owner on the project or no response, with no review date, or past it. */
  risks: number;
  openRisksWithoutOwnerOrResponse: number;
  openRisksWithoutReviewDate: number;
  openRisksPastReview: number;
  /** Other parties that no confirmed message with an owner reaches. */
  partiesNotReached: number;
  decisionsDecided: number;
  decisionsOpenPastDate: number;
  /** Requests treated as a change, and how many have their change request sent. */
  changes: number;
  changesSent: number;
  /** Requests still being assessed past their assessment date, or with none. */
  requestsOpenPastDate: number;
  requestsOpenWithoutDate: number;
}

/** The registers' counts before anything is recorded in them. */
export const NO_REGISTER_EVIDENCE: RegisterEvidence = {
  partiesWithoutStakeholder: 0,
  deliverables: 0,
  deliverablesWithoutOneAccountable: 0,
  risks: 0,
  openRisksWithoutOwnerOrResponse: 0,
  openRisksWithoutReviewDate: 0,
  openRisksPastReview: 0,
  partiesNotReached: 0,
  decisionsDecided: 0,
  decisionsOpenPastDate: 0,
  changes: 0,
  changesSent: 0,
  requestsOpenPastDate: 0,
  requestsOpenWithoutDate: 0,
};

export type ReadinessReason =
  | 'reading_not_done'
  | 'facts_by_hand'
  | 'facts_waiting'
  | 'facts_reviewed'
  // Nothing of the contract is here, and nothing will read it, as this copy has no Deputy.
  | 'contract_by_hand'
  | 'plan_not_approved'
  | 'purpose_missing'
  | 'purpose_stated'
  | 'sponsor_missing'
  | 'sponsor_named'
  | 'issues_open'
  | 'issues_settled'
  | 'email_sent'
  | 'scope_draft_without_acceptance'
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
  | 'communication_planned'
  | 'changes_missing'
  | 'changes_described'
  | 'acceptance_recorded'
  | 'acceptance_waiting'
  | 'no_acceptance_yet'
  | 'payments_claimed'
  | 'payments_unclaimed'
  | 'no_payments_yet'
  | 'parties_unknown'
  | 'parties_known'
  | 'parties_unreached'
  | 'no_decision_yet'
  | 'decisions_late'
  | 'decisions_logged'
  | 'changes_unsent'
  | 'changes_handled'
  | 'requests_late'
  | 'requests_undated'
  | 'requests_checked'
  | 'risks_past_review'
  | 'risks_without_review'
  | 'risks_reviewed'
  | 'no_report_rule'
  | 'reports_unsent'
  | 'reports_late'
  | 'reports_on_time'
  | 'marked_ready'
  | 'marked_not_applicable'
  | 'needs_your_mark'
  // The keys of work in sprints (agile/readiness.ts).
  | 'product_owner_named'
  | 'product_owner_missing'
  | 'done_defined'
  | 'done_empty'
  | 'no_release'
  | 'release_unestimated'
  | 'release_estimated'
  | 'items_counted'
  | 'no_sprint_closed'
  | 'sprints_unreviewed'
  | 'sprints_reviewed'
  // The rehearsal room (docs/foresight.md section 7.5).
  | 'rehearsal_held'
  | 'rehearsal_not_held'
  // Closing's handover from closure packs (docs/closure-and-portfolio.md section 4.8).
  | 'handover_met'
  | 'handover_waiting'
  | 'handover_unprepared';

export interface ReadinessItem {
  key: string;
  status: ReadinessStatus;
  /** True when Almodeer checks it from the project's evidence. */
  auto: boolean;
  reason: ReadinessReason;
  /** The number the reason speaks of, when it has one. */
  count: number | null;
  /** For `issues_open`: the questions still open, said apart from the issues `count` gives. */
  questions?: number;
  /** The plan the item depends on, when it depends on one. */
  plan: PlanKind | null;
  /** The release a key of work in sprints names, for "{n} items in {release} have no estimate." */
  release?: string | null;
  /** The manager's note, when the item was marked. */
  note: string | null;
  /** For handover met from a closure pack: the latest party's answer, "Closure pack accepted on {date} · {party}". */
  handover?: { on: string; party: string; via: 'app' | 'paper' } | null;
}

type Outcome = Pick<ReadinessItem, 'status' | 'reason' | 'questions'> & { count?: number; plan?: PlanKind };

const ready = (reason: ReadinessReason, count?: number, plan?: PlanKind): Outcome => ({ status: 'ready', reason, count, plan });
const missing = (reason: ReadinessReason, count?: number, plan?: PlanKind): Outcome => ({ status: 'missing', reason, count, plan });

/** Starting up's readiness item of the rehearsal room (docs/foresight.md section 7.5). */
export const REHEARSAL_KEY = 'rehearsalHeld';

/** The contract's facts were added by hand and Deputy has read nothing: whether they are all, only a person who read it can say. */
const byHand = ({ reading }: Pick<ReadinessEvidence, 'reading'>): boolean => !reading.finished && reading.confirmed > 0;
const THEIRS_BY_HAND = new Set(['contractUnderstood', 'gapsRaised']);
/** Nobody has read it yet: Deputy hasn't, or isn't there to. */
const unread = ({ deputy, reading }: ReadinessEvidence): Outcome => missing(deputy === false && !reading.finished ? 'contract_by_hand' : 'reading_not_done');

/** Each item Almodeer can check, and how. */
const CHECKS: Record<string, (e: ReadinessEvidence) => Outcome> = {
  contractUnderstood: (e) => {
    if (byHand(e)) return missing('facts_by_hand', e.reading.confirmed);
    if (!e.reading.finished || e.reading.confirmed + e.reading.proposed === 0) return unread(e);
    if (e.reading.proposed > 0) return missing('facts_waiting', e.reading.proposed);
    return ready('facts_reviewed', e.reading.confirmed);
  },
  objectiveStated: (e) => {
    const charter = e.approved.charter;
    if (!charter) return missing('plan_not_approved', undefined, 'charter');
    return charter.purposeStated ? ready('purpose_stated', undefined, 'charter') : missing('purpose_missing', undefined, 'charter');
  },
  sponsorNamed: (e) => (e.sponsorNamed ? ready('sponsor_named') : missing('sponsor_missing')),
  // The four plans drawn from the registers: the live register's confirmed rows, and the plan approved.
  partiesKnown: (e) => {
    if (!e.approved.stakeholders) return missing('plan_not_approved', undefined, 'stakeholders');
    const without = e.registers.partiesWithoutStakeholder;
    return without > 0 ? missing('parties_unknown', without, 'stakeholders') : ready('parties_known', undefined, 'stakeholders');
  },
  gapsRaised: (e) => {
    if (byHand(e)) return missing('needs_your_mark');
    if (!e.reading.finished) return unread(e);
    const issues = Math.max(e.findings.open, e.dateConflicts ?? 0);
    if (issues + e.questions.open === 0) return ready('issues_settled');
    if (e.clientEmailSent) return ready('email_sent');
    return { ...missing('issues_open', issues), questions: e.questions.open };
  },
  acceptanceCriteria: (e) => {
    const scope = e.approved.scope;
    if (!scope) {
      const without = e.draftScope?.deliverablesWithoutAcceptance ?? 0;
      return without > 0 ? missing('scope_draft_without_acceptance', without, 'scope') : missing('plan_not_approved', undefined, 'scope');
    }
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
    if (!e.approved.responsibilities) return missing('plan_not_approved', undefined, 'responsibilities');
    const r = e.registers;
    if (r.deliverables === 0) return missing('responsibilities_empty', undefined, 'responsibilities');
    if (r.deliverablesWithoutOneAccountable > 0) return missing('rows_without_accountable', r.deliverablesWithoutOneAccountable, 'responsibilities');
    return ready('responsibilities_clear', r.deliverables, 'responsibilities');
  },
  topRisks: (e) => {
    if (!e.approved.risks) return missing('plan_not_approved', undefined, 'risks');
    const r = e.registers;
    if (r.risks === 0) return missing('no_risks', undefined, 'risks');
    if (r.openRisksWithoutOwnerOrResponse > 0) return missing('risks_without_owner', r.openRisksWithoutOwnerOrResponse, 'risks');
    return ready('risks_owned', r.risks, 'risks');
  },
  communication: (e) => {
    if (!e.approved.communication) return missing('plan_not_approved', undefined, 'communication');
    const unreached = e.registers.partiesNotReached;
    return unreached > 0 ? missing('parties_unreached', unreached, 'communication') : ready('communication_planned', undefined, 'communication');
  },
  changeControl: (e) => {
    const scope = e.approved.scope;
    if (!scope) return missing('plan_not_approved', undefined, 'scope');
    return scope.changesDescribed ? ready('changes_described', undefined, 'scope') : missing('changes_missing', undefined, 'scope');
  },
  // Running the project, read from the decision log and the change log.
  decisionsLogged: (e) => {
    const r = e.registers;
    if (r.decisionsDecided === 0) return missing('no_decision_yet');
    if (r.decisionsOpenPastDate > 0) return missing('decisions_late', r.decisionsOpenPastDate);
    return ready('decisions_logged', r.decisionsDecided);
  },
  changesHandled: (e) => {
    const r = e.registers;
    return r.changes > r.changesSent ? missing('changes_unsent', r.changes - r.changesSent) : ready('changes_handled', r.changes);
  },
  scopeChecked: (e) => {
    const r = e.registers;
    if (r.requestsOpenPastDate > 0) return missing('requests_late', r.requestsOpenPastDate);
    if (r.requestsOpenWithoutDate > 0) return missing('requests_undated', r.requestsOpenWithoutDate);
    return ready('requests_checked');
  },
  risksReviewed: (e) => {
    const r = e.registers;
    if (r.risks === 0) return missing('no_risks');
    if (r.openRisksPastReview > 0) return missing('risks_past_review', r.openRisksPastReview);
    if (r.openRisksWithoutReviewDate > 0) return missing('risks_without_review', r.openRisksWithoutReviewDate);
    return ready('risks_reviewed', r.risks);
  },
  // A report counts as late from the day after its date, whether or not it was prepared.
  reportsOnTime: (e) => {
    const r = e.reports;
    if (!r || r.rules === 0) return missing('no_report_rule');
    if (r.unsent > 0) return missing('reports_unsent', r.unsent);
    if (r.latestLate) return missing('reports_late');
    return ready('reports_on_time', r.due);
  },
  acceptanceEvidence: (e) => {
    if (e.acceptances.recorded === 0) return missing('no_acceptance_yet');
    if (e.acceptances.waiting > 0) return missing('acceptance_waiting', e.acceptances.waiting);
    return ready('acceptance_recorded', e.acceptances.recorded);
  },
  rehearsalHeld: (e) => (e.rehearsal?.held ? ready('rehearsal_held') : missing('rehearsal_not_held')),
  finalPayments: (e) => {
    if (e.payments.due === 0) return missing('no_payments_yet');
    if (e.payments.sent < e.payments.due) return missing('payments_unclaimed', e.payments.due - e.payments.sent);
    return ready('payments_claimed', e.payments.due);
  },
};

/**
 * Whether Almodeer checks a key itself: step 3c's checked keys, and every key of work in sprints (agile/readiness.ts). What it reads
 * from Deputy's reading of the contract is the manager's to say while the facts were added by hand.
 */
export function isAutoReadiness(key: string, evidence?: Pick<ReadinessEvidence, 'reading'>): boolean {
  if (evidence && THEIRS_BY_HAND.has(key) && byHand(evidence)) return false;
  return key in CHECKS || Object.values(READINESS_AGILE).some((keys) => keys?.includes(key));
}

/** Every readiness key, those of work in sprints included, for validating what a manager marks. */
export const READINESS_KEYS: readonly string[] = [...new Set([...Object.values(READINESS).flat(), ...Object.values(READINESS_AGILE).flat(), REHEARSAL_KEY])];

/** A stage's keys: its own, and in Starting up the rehearsal's while the evidence gives it. */
function stageKeys(stage: Stage | 'monitoring', evidence: ReadinessEvidence): readonly string[] {
  return stage === 'initiating' && evidence.rehearsal ? [...READINESS[stage], REHEARSAL_KEY] : READINESS[stage];
}

export function assessReadiness(stage: Stage | 'monitoring', evidence: ReadinessEvidence, marks: readonly ReadinessMark[]): ReadinessItem[] {
  const byKey = new Map(marks.map((m) => [m.key, m]));
  return stageKeys(stage, evidence).map((key): ReadinessItem => {
    const mark = byKey.get(key);
    const check = CHECKS[key];
    const auto = isAutoReadiness(key, evidence);
    if (mark?.status === 'not_applicable') return { key, status: 'not_applicable', auto, reason: 'marked_not_applicable', count: null, plan: null, note: mark.note };
    // Handover is met from evidence once every party owed a milestone accepted or signed a pack (E115);
    // on a project with no party owed a milestone it stays the project manager's mark, below. Their own
    // "ready" still counts for a party no pack was ever prepared for, as one handed over on paper before
    // packs existed, or on a project archived since; for a party a pack was prepared for, only its answer does.
    if (key === 'handover' && evidence.handover && evidence.handover.owed > 0) {
      const h = evidence.handover;
      const unprepared = Math.max(0, h.owed - (h.prepared ?? h.owed));
      // While a party owed has had no pack, the item takes the project manager's mark, so it is not code's alone.
      const auto = unprepared === 0;
      // Nobody is said to keep us waiting for an answer to a pack that isn't there.
      const waiting = h.owed - unprepared - h.answered.length;
      if (waiting > 0) return { key, status: 'missing', auto, reason: 'handover_waiting', count: waiting, plan: null, note: null };
      if (unprepared > 0 && mark?.status !== 'ready') return { key, status: 'missing', auto, reason: 'handover_unprepared', count: unprepared, plan: null, note: null };
      const latest = h.answered[h.answered.length - 1];
      if (!latest) return { key, status: 'ready', auto, reason: 'marked_ready', count: null, plan: null, note: mark?.note ?? null };
      return { key, status: 'ready', auto, reason: 'handover_met', count: null, plan: null, note: auto ? null : (mark?.note ?? null), handover: { on: latest.on, party: latest.party, via: latest.via } };
    }
    if (!auto && mark?.status === 'ready') return { key, status: 'ready', auto, reason: 'marked_ready', count: null, plan: null, note: mark.note };
    if (!check) return { key, status: 'missing', auto, reason: 'needs_your_mark', count: null, plan: null, note: null };
    const outcome = check(evidence);
    return { key, status: outcome.status, auto, reason: outcome.reason, count: outcome.count ?? null, ...(outcome.questions !== undefined ? { questions: outcome.questions } : {}), plan: outcome.plan ?? null, note: null };
  });
}
