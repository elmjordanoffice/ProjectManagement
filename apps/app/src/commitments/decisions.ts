/**
 * What waits for the manager's decision (docs/commitments.md section 6), row by row. The Overview
 * lists these rows, and the Overview's badge in the navigation is their total, so the two always
 * agree.
 */
import type { Href } from 'expo-router';
import { pluralise, type Locale, type Messages } from '@almodeer/i18n';
import type { PlanList } from '../plans/data';
import { isRunning } from '../plans/status';
import { joinList } from '../plan/format';
import type { CommitmentsData } from './data';

/** What a row counts, which decides its one button (todayScreen.cardActions). */
export const DECISION_KINDS = [
  'facts',
  'issues',
  'questions',
  'secondOpinion',
  'review',
  'approve',
  'dates',
  'documents',
  'unanswered',
  'requests',
  'decide',
  'lookBack',
  'drafts',
  'pastDate',
  'willMiss',
  'people',
] as const;
export type DecisionKind = (typeof DECISION_KINDS)[number];

export interface DecisionRow {
  key: string;
  kind: DecisionKind;
  /** How many things the row stands for: facts, points, plans, commitments or people. */
  count: number;
  label: string;
  hint?: string;
  href?: Href;
  /** The row opens the people prompts on the Overview itself, rather than another page. */
  opens?: 'people';
  /** The row opens this task's sheet: the milestone whose delivery waits for an answer. */
  task?: string;
  /** Its button's words when they are not its kind's: the will-miss row that opens a slip decision. */
  action?: string;
}

/** The contract's dates and paperwork waiting for the managers (useContractDecisions). */
export interface ContractCounts {
  datesToSet: number;
  /** Payment requests and other outgoing documents waiting for the project manager's approval. */
  draftDocuments: number;
  /** Deliveries whose review ended without the client's answer, for the project manager. */
  unanswered: number;
  /** The first such delivery's milestone, which the row opens. */
  unansweredTask: string | null;
}

/**
 * Client requests and decisions waiting (docs/spaces-and-registers.md section 4): requests still being
 * assessed, decisions to make (the project manager's to decide) and decisions to look back on.
 */
export interface MoneyCounts {
  requestsToCheck: number;
  toDecide: number;
  toLookBack: number;
  /** The open slip decisions, which the row of commitments that will miss opens (docs/spaces-and-registers.md section 10). */
  slips: readonly string[];
}

/**
 * The registers waiting for the managers (docs/spaces-and-registers.md section 4): drafts and proposed
 * changes to confirm, and risks, issues and dependencies past their date, each with the list it opens.
 */
export interface RegisterCounts {
  drafts: number;
  draftsHref: Href;
  pastDate: number;
  pastDateHref: Href;
}

interface ReadingCounts {
  proposed: number;
  findingsOpen: number;
  questionsOpen: number;
}

/** Each row's one button, by what the row counts: every kind has its own, so none falls back to another's. */
export function decisionAction(m: Messages, kind: DecisionKind): string {
  const a = m.todayScreen.cardActions;
  switch (kind) {
    case 'facts':
      return a.facts;
    case 'issues':
      return a.issues;
    case 'questions':
      return a.questions;
    case 'secondOpinion':
      return a.secondOpinion;
    case 'review':
      return a.review;
    case 'approve':
      return a.approve;
    case 'dates':
      return a.dates;
    case 'documents':
      return a.documents;
    case 'unanswered':
      return a.unanswered;
    case 'requests':
      return a.requests;
    case 'decide':
      return a.decide;
    case 'lookBack':
      return a.lookBack;
    case 'drafts':
      return a.drafts;
    case 'pastDate':
      return a.pastDate;
    case 'willMiss':
      return a.willMiss;
    case 'people':
      return a.people;
    default: {
      const unknown: never = kind;
      throw new Error(`No button for ${String(unknown)}`);
    }
  }
}

export function decisionRows(
  m: Messages,
  locale: Locale,
  sources: {
    counts: ReadingCounts | null | undefined;
    plans: PlanList | undefined;
    data: CommitmentsData | undefined;
    /** People prompts, which only the project manager holds. */
    promptCount: number;
    pm: boolean;
    contract?: ContractCounts;
    /** Client requests and decisions, for the managers. */
    money?: MoneyCounts;
    /** The registers' drafts and entries past their date, for the managers. */
    registers?: RegisterCounts;
  },
): DecisionRow[] {
  const { counts, data, promptCount, pm, contract, money, registers } = sources;
  const planList = sources.plans?.visible ? sources.plans : null;
  const drafts = (planList?.plans ?? []).filter((p) => p.current?.status === 'draft');
  // Drafts never reviewed, or changed since, while nothing is being drafted or reviewed (UX-50).
  const needReview = planList?.canManage ? drafts.filter((p) => !isRunning(p.draftRun?.status) && !isRunning(p.review?.status) && (!p.review || p.review.stale)) : [];
  const toApprove = planList?.canApprove ? drafts.filter((p) => p.review && !p.review.stale && p.review.open === 0 && !isRunning(p.review.status)).length : 0;
  const willMiss = (data?.commitments ?? []).filter((c) => !c.kept && c.confidence === 'will_miss').length;
  const rows: DecisionRow[] = [];
  const add = (row: DecisionRow) => {
    if (row.count > 0) rows.push(row);
  };
  if (counts) {
    add({ key: 'facts', kind: 'facts', count: counts.proposed, label: pluralise(locale, m.today.facts, counts.proposed), href: '/plan/documents/review' });
    add({ key: 'issues', kind: 'issues', count: counts.findingsOpen, label: pluralise(locale, m.today.issues, counts.findingsOpen), href: '/plan/documents/review?tab=issues' });
    add({ key: 'questions', kind: 'questions', count: counts.questionsOpen, label: pluralise(locale, m.today.questions, counts.questionsOpen), href: '/plan/documents/review?tab=questions' });
  }
  // One row per plan with open points, each opening that plan at its second opinion (UX-23).
  for (const p of drafts) {
    const open = p.review?.open ?? 0;
    add({ key: `second-${p.kind}`, kind: 'secondOpinion', count: open, label: pluralise(locale, m.today.secondOpinionPlan, open, { plan: m.planKinds[p.kind] }), href: `/plan/plans/${p.kind}?focus=second-opinion` });
  }
  add({
    key: 'review',
    kind: 'review',
    count: needReview.length,
    label: pluralise(locale, m.today.plansNeedReview, needReview.length),
    hint: joinList(locale, needReview.map((p) => m.planKinds[p.kind])),
    href: '/plan/plans',
  });
  add({ key: 'approve', kind: 'approve', count: toApprove, label: pluralise(locale, m.today.plansToApprove, toApprove), href: '/plan/plans' });
  // The contract's rows come after the plan set's and before the commitments' (docs/living-plans.md 3).
  if (contract) {
    add({ key: 'dates', kind: 'dates', count: contract.datesToSet, label: pluralise(locale, m.today.datesToSet, contract.datesToSet), hint: m.today.datesToSetHint, href: '/plan/contract?view=dates' });
    // The project manager alone approves documents and answers for a silent review: a co-manager sees neither row.
    if (pm) {
      add({ key: 'documents', kind: 'documents', count: contract.draftDocuments, label: pluralise(locale, m.today.documentsToApprove, contract.draftDocuments), href: '/plan/documents?view=outgoing' });
      add({
        key: 'unanswered',
        kind: 'unanswered',
        count: contract.unanswered,
        label: pluralise(locale, m.today.unanswered, contract.unanswered),
        hint: m.today.unansweredHint,
        task: contract.unansweredTask ?? undefined,
      });
    }
  }
  // Client requests and decisions (step 3b): the managers check requests and look back; the project manager alone decides.
  if (money) {
    add({ key: 'requests', kind: 'requests', count: money.requestsToCheck, label: pluralise(locale, m.money.today.requests, money.requestsToCheck), href: '/plan/scope?view=changes' });
    if (pm) add({ key: 'decide', kind: 'decide', count: money.toDecide, label: pluralise(locale, m.money.today.decide, money.toDecide), href: '/run/decisions' });
    add({ key: 'lookBack', kind: 'lookBack', count: money.toLookBack, label: pluralise(locale, m.money.today.lookBack, money.toLookBack), href: '/run/decisions?view=lookback' });
  }
  // The registers (step 3b): both managers confirm drafts and act on an entry past its date.
  if (registers) {
    add({ key: 'drafts', kind: 'drafts', count: registers.drafts, label: pluralise(locale, m.today.registerDrafts, registers.drafts), href: registers.draftsHref });
    add({
      key: 'pastDate',
      kind: 'pastDate',
      count: registers.pastDate,
      label: pluralise(locale, m.today.entriesPastDate, registers.pastDate),
      hint: m.today.entriesPastDateHint,
      href: registers.pastDateHref,
    });
  }
  // For the managers the row opens the slip decision, or Run → Decisions when there are several; for anyone else, the commitments at risk.
  const slips = money?.slips ?? [];
  const willMissHref: Href = slips.length === 1 ? (`/run/decisions/${slips[0]}` as Href) : slips.length > 1 ? '/run/decisions' : '/run/commitments?view=list&filter=risk';
  add({
    key: 'willMiss',
    kind: 'willMiss',
    count: willMiss,
    label: pluralise(locale, m.today.willMiss, willMiss),
    hint: m.today.willMissHint,
    href: willMissHref,
    action: slips.length > 0 ? m.money.today.openSlips : undefined,
  });
  // Private to the project manager, and opened on the Overview itself, where the prompts are.
  if (pm) add({ key: 'people', kind: 'people', count: promptCount, label: pluralise(locale, m.today.people, promptCount), hint: m.peoplePrompts.private, opens: 'people' });
  return rows;
}
