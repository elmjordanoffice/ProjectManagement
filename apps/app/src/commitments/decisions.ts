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

export interface DecisionRow {
  key: string;
  /** How many things the row stands for: facts, points, plans, commitments or people. */
  count: number;
  label: string;
  hint?: string;
  href?: Href;
  /** The row opens the people prompts on the Overview itself, rather than another page. */
  opens?: 'people';
  /** The row opens this task's sheet: the milestone whose delivery waits for an answer. */
  task?: string;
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

interface ReadingCounts {
  proposed: number;
  findingsOpen: number;
  questionsOpen: number;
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
  },
): DecisionRow[] {
  const { counts, data, promptCount, pm, contract } = sources;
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
    add({ key: 'facts', count: counts.proposed, label: pluralise(locale, m.today.facts, counts.proposed), href: '/documents/review' });
    add({ key: 'issues', count: counts.findingsOpen, label: pluralise(locale, m.today.issues, counts.findingsOpen), href: '/documents/review?tab=issues' });
    add({ key: 'questions', count: counts.questionsOpen, label: pluralise(locale, m.today.questions, counts.questionsOpen), href: '/documents/review?tab=questions' });
  }
  // One row per plan with open points, each opening that plan at its second opinion (UX-23).
  for (const p of drafts) {
    const open = p.review?.open ?? 0;
    add({ key: `second-${p.kind}`, count: open, label: pluralise(locale, m.today.secondOpinionPlan, open, { plan: m.planKinds[p.kind] }), href: `/plans/${p.kind}?focus=second-opinion` });
  }
  add({
    key: 'review',
    count: needReview.length,
    label: pluralise(locale, m.today.plansNeedReview, needReview.length),
    hint: joinList(locale, needReview.map((p) => m.planKinds[p.kind])),
    href: '/plans',
  });
  add({ key: 'approve', count: toApprove, label: pluralise(locale, m.today.plansToApprove, toApprove), href: '/plans' });
  // The contract's rows come after the plan set's and before the commitments' (docs/living-plans.md 3).
  if (contract) {
    add({ key: 'dates', count: contract.datesToSet, label: pluralise(locale, m.today.datesToSet, contract.datesToSet), hint: m.today.datesToSetHint, href: '/commitments?view=dates' });
    // The project manager alone approves documents and answers for a silent review: a co-manager sees neither row.
    if (pm) {
      add({ key: 'documents', count: contract.draftDocuments, label: pluralise(locale, m.today.documentsToApprove, contract.draftDocuments), href: '/documents?view=outgoing' });
      add({
        key: 'unanswered',
        count: contract.unanswered,
        label: pluralise(locale, m.today.unanswered, contract.unanswered),
        hint: m.today.unansweredHint,
        task: contract.unansweredTask ?? undefined,
      });
    }
  }
  add({ key: 'willMiss', count: willMiss, label: pluralise(locale, m.today.willMiss, willMiss), hint: m.today.willMissHint, href: '/commitments?view=list&filter=risk' });
  // Private to the project manager, and opened on the Overview itself, where the prompts are.
  if (pm) add({ key: 'people', count: promptCount, label: pluralise(locale, m.today.people, promptCount), hint: m.peoplePrompts.private, opens: 'people' });
  return rows;
}
