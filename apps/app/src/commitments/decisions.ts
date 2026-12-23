/**
 * What waits for the manager's decision (docs/commitments.md section 6), row by row, in words. What
 * each row counts is the domain's one rule (`todayCounts` and `waitingRows` in packages/domain), which
 * a project's own Today and its digest on All my projects both use (decision E138); the words and
 * where each row opens are the app's. The Overview lists these rows; its sentence, its ring and its
 * badge in the navigation count one for each, but for the people to talk to, who are shown and never
 * counted (`countsInRing`).
 */
import type { Href } from 'expo-router';
import { waitingRows, WAITING_ROW_KINDS, type TodayCounts, type WaitingRow, type WaitingRowKind } from '@almodeer/domain';
import { pluralise, type Locale, type Messages } from '@almodeer/i18n';
import { joinList } from '../plan/format';
import { ALL_DRAFTS_HREF, DRAFT_HREF, registerHref } from '../registers/registerHref';

/** What a row counts, which decides its one button (todayScreen.cardActions). */
export const DECISION_KINDS = WAITING_ROW_KINDS;
export type DecisionKind = WaitingRowKind;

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

/** Where the registers' rows open: the one register that holds them all, else the place that lists every one. */
function registerRowsHref(r: NonNullable<TodayCounts['registers']>): { drafts: Href; pastDate: Href } {
  // Plan's home, at its "Drafts to confirm", lists the drafts of every register and the proposed changes themselves; the RAID log lists
  // risks, issues and dependencies together, what needs attention first and the earliest date first among them.
  return { drafts: (r.draftsIn ? DRAFT_HREF[r.draftsIn] : ALL_DRAFTS_HREF) as Href, pastDate: (r.pastDateIn ? DRAFT_HREF[r.pastDateIn] : registerHref('raid')) as Href };
}

/** One row in words, with where it opens. */
function worded(m: Messages, locale: Locale, c: TodayCounts, r: WaitingRow): DecisionRow {
  const base = { key: r.key, kind: r.kind, count: r.count };
  const n = r.count;
  switch (r.kind) {
    case 'facts':
      return { ...base, label: pluralise(locale, m.today.facts, n), href: '/plan/documents/review' };
    case 'issues':
      return { ...base, label: pluralise(locale, m.today.issues, n), href: '/plan/documents/review?tab=issues' };
    case 'questions':
      return { ...base, label: pluralise(locale, m.today.questions, n), href: '/plan/documents/review?tab=questions' };
    // One row per plan with open points, each opening that plan at its second opinion (UX-23).
    case 'secondOpinion':
      return { ...base, label: pluralise(locale, m.today.secondOpinionPlan, n, { plan: m.planKinds[r.plan!] }), href: `/plan/plans/${r.plan}?focus=second-opinion` as Href };
    case 'review':
      return { ...base, label: pluralise(locale, m.today.plansNeedReview, n), hint: joinList(locale, (r.plans ?? []).map((k) => m.planKinds[k])), href: '/plan/plans' };
    case 'approve':
      return { ...base, label: pluralise(locale, m.today.plansToApprove, n), href: '/plan/plans' };
    case 'dates':
      return { ...base, label: pluralise(locale, m.today.datesToSet, n), hint: m.today.datesToSetHint, href: '/plan/contract?view=dates' };
    case 'documents':
      return { ...base, label: pluralise(locale, m.today.documentsToApprove, n), href: '/plan/documents?view=outgoing' };
    case 'unanswered':
      return { ...base, label: pluralise(locale, m.today.unanswered, n), hint: m.today.unansweredHint, task: c.contract.unansweredTask ?? undefined };
    case 'requests':
      return { ...base, label: pluralise(locale, m.money.today.requests, n), href: '/plan/scope?view=changes' };
    case 'decide':
      return { ...base, label: pluralise(locale, m.money.today.decide, n), href: '/run/decisions' };
    case 'lookBack':
      return { ...base, label: pluralise(locale, m.money.today.lookBack, n), href: '/run/decisions?view=lookback' };
    case 'drafts':
      return { ...base, label: pluralise(locale, m.today.registerDrafts, n), href: registerRowsHref(c.registers!).drafts };
    case 'pastDate':
      return { ...base, label: pluralise(locale, m.today.entriesPastDate, n), hint: m.today.entriesPastDateHint, href: registerRowsHref(c.registers!).pastDate };
    case 'willMiss': {
      // For the managers the row opens the slip decision, or Run → Decisions when there are several; otherwise the commitments at risk.
      const slips = c.money?.slips ?? [];
      const href: Href = slips.length === 1 ? (`/run/decisions/${slips[0]}` as Href) : slips.length > 1 ? '/run/decisions' : '/run/commitments?view=list&filter=risk';
      return { ...base, label: pluralise(locale, m.today.willMiss, n), hint: m.today.willMissHint, href, action: slips.length > 0 ? m.money.today.openSlips : undefined };
    }
    // Private to the project manager, and opened on the Overview itself, where the prompts are.
    case 'people':
      return { ...base, label: pluralise(locale, m.today.people, n), hint: m.peoplePrompts.private, opens: 'people' };
    default: {
      const unknown: never = r.kind;
      throw new Error(`No words for ${String(unknown)}`);
    }
  }
}

/** "Waiting for your decision", row by row in its order, from the domain's counts; none where nothing is counted for the person. */
export function decisionRows(m: Messages, locale: Locale, counts: TodayCounts | null | undefined): DecisionRow[] {
  return counts ? waitingRows(counts).map((r) => worded(m, locale, counts, r)) : [];
}
