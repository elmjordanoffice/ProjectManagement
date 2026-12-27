/**
 * What readiness leads to (UX-25): the page that settles each item not ready yet, and whether the
 * current stage is ready for the project to move on. Shared by Stages and Today, so they always agree.
 */
import { type PlanKind, type ReadinessItem, type ReadinessReason } from '@almodeer/domain';
import { interpolate, type Messages } from '@almodeer/i18n';

export interface CheckWay {
  href: string;
  words: string;
}

/** The reasons that a plan's own words settle: it isn't approved yet, or what it says isn't enough. */
const PLAN: ReadonlySet<ReadinessReason> = new Set<ReadinessReason>(['plan_not_approved', 'purpose_missing', 'scope_draft_without_acceptance', 'milestones_late', 'buffer_missing', 'changes_missing']);

/** The reasons that a page of the project settles, under its own name. */
const PAGES: Partial<Record<ReadinessReason, (m: Messages) => [href: string, name: string]>> = {
  reading_not_done: (m) => ['/plan/documents', m.nav.documents],
  contract_by_hand: (m) => ['/plan/contract', m.nav.contract],
  deliverables_without_acceptance: (m) => ['/plan/scope', m.registerPages.pages.scope],
  acceptance_waiting: (m) => ['/plan/scope', m.registerPages.pages.scope],
  no_acceptance_yet: (m) => ['/plan/scope', m.registerPages.pages.scope],
  changes_unsent: (m) => ['/plan/scope?view=changes', m.registerPages.pages.scope],
  requests_late: (m) => ['/plan/scope?view=changes', m.registerPages.pages.scope],
  requests_undated: (m) => ['/plan/scope?view=changes', m.registerPages.pages.scope],
  responsibilities_empty: (m) => ['/plan/scope', m.registerPages.pages.scope],
  rows_without_accountable: (m) => ['/plan/team?view=responsibilities', m.nav.team],
  parties_unknown: (m) => ['/plan/stakeholders', m.registerPages.pages.stakeholders],
  parties_unreached: (m) => ['/plan/stakeholders?view=communication', m.registerPages.pages.stakeholders],
  no_risks: (m) => ['/plan/risks', m.registerPages.pages.risks],
  risks_without_owner: (m) => ['/plan/risks', m.registerPages.pages.risks],
  risks_past_review: (m) => ['/plan/risks', m.registerPages.pages.risks],
  risks_without_review: (m) => ['/plan/risks', m.registerPages.pages.risks],
  no_decision_yet: (m) => ['/plan/decisions', m.registerPages.pages.decisions],
  decisions_late: (m) => ['/plan/decisions', m.registerPages.pages.decisions],
  no_report_rule: (m) => ['/report/reports', m.reports.page.title],
  reports_unsent: (m) => ['/report/reports', m.reports.page.title],
  reports_late: (m) => ['/report/reports', m.reports.page.title],
  payments_unclaimed: (m) => ['/plan/budget', m.money.nav.budget],
  no_release: (m) => ['/plan/backlog', m.agile.pages.backlog],
  release_unestimated: (m) => ['/plan/backlog', m.agile.pages.backlog],
  sprints_unreviewed: (m) => ['/run/sprint', m.agile.pages.sprint],
};

/** Where a check that isn't ready yet is settled, with the words that lead there. None where only a person's word settles it. */
export function wayOf(m: Messages, item: Pick<ReadinessItem, 'status' | 'reason' | 'plan'>): CheckWay | null {
  if (item.status !== 'missing') return null;
  const w = m.stagesView.ways;
  if (item.plan && PLAN.has(item.reason)) return { href: `/plan/plans/${item.plan}`, words: planWay(m, item.plan) };
  switch (item.reason) {
    case 'facts_waiting':
      return { href: '/plan/documents/review', words: w.facts };
    case 'issues_open':
      return { href: '/plan/documents/review?tab=issues', words: w.gaps };
    case 'sponsor_missing':
      return { href: '/plan/team', words: w.sponsor };
    case 'rehearsal_not_held':
      return { href: '/plan/rehearsal', words: w.rehearsal };
    case 'product_owner_missing':
    case 'done_empty':
      return { href: '/settings/project', words: w.approach };
  }
  const page = PAGES[item.reason]?.(m);
  return page ? { href: page[0], words: interpolate(w.page, { page: page[1] }) } : null;
}

const planWay = (m: Messages, plan: PlanKind) => interpolate(m.stagesView.ways.plan, { plan: m.planKindsInSentence[plan] });
