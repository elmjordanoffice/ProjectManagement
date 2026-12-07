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
  },
): DecisionRow[] {
  const { counts, data, promptCount, pm } = sources;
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
  // Phase 3a adds its rows here, after the plan set's and before the commitments': the contract's dates to set and payment requests to approve.
  add({ key: 'willMiss', count: willMiss, label: pluralise(locale, m.today.willMiss, willMiss), hint: m.today.willMissHint, href: '/commitments?view=list&filter=risk' });
  // Private to the project manager, and opened on the Overview itself, where the prompts are.
  if (pm) add({ key: 'people', count: promptCount, label: pluralise(locale, m.today.people, promptCount), hint: m.peoplePrompts.private, opens: 'people' });
  return rows;
}
