/**
 * The Overview's one next step (UX-10), ranked across delivery and setup for each role, so the card
 * follows the project's biggest problem instead of falling back to a fixed sentence.
 *
 * The manager and co-manager: their own overdue contract milestone, then the root of the largest
 * blocked chain, then a meeting in the next two days, then a stage ready to move on (the project
 * manager alone moves it), then the setup and plan work. The contract's dates and money ("Set the
 * contract's dates", "Approve Payment request 1") come between the plan work and "Read the contract";
 * the Overview puts them there (livingStep), since they load from their own sources.
 * A team member: their next commitment. The sponsor: the key date against its deadline, or the
 * commitment most at risk. A client or vendor: what their side owes most urgently.
 *
 * "Read the contract" is offered only until the person has opened it once; when nothing is urgent
 * the card says so and offers nothing.
 */
import type { Href } from 'expo-router';
import { byRisk, isAtRisk, type ProjectRole, type Stage } from '@almodeer/domain';
import { interpolate, pluralise, type Locale, type Messages } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { briefWho } from '../commitments/briefWords';
import type { BriefListItem, Commitment, CommitmentsData } from '../commitments/data';
import { day } from '../plan/format';
import type { PlanList } from '../plans/data';
import { isRunning } from '../plans/status';

export type StepTarget = { href: Href } | { task: string };

export type StepRule =
  | 'ownMilestone'
  | 'chain'
  | 'brief'
  | 'stage'
  | 'setup'
  | 'myNext'
  | 'keyDate'
  | 'atRisk'
  | 'guest'
  | 'contract'
  | 'nothing';

export interface NextStep {
  /** Which rule chose it. */
  rule: StepRule;
  why: string;
  /** The button; none when nothing needs the person. */
  action: { label: string; target: StepTarget } | null;
}

type ReadingState = AppRouterOutputs['reading']['state'];
type SetupStep = { title: string; why: string; href: Href };

/** The project manager's step while the documents are added, read and reviewed; null once that work is done. */
function readingStep(m: Messages, locale: Locale, r: ReadingState, docs: readonly { kind: string; status: string }[]): SetupStep | null {
  const o = m.overview;
  if (!docs.some((d) => d.kind === 'contract' && d.status !== 'refused' && d.status !== 'failed')) return { title: o.addContract, why: o.addContractWhy, href: '/plan/documents?add=1' };
  const run = r.run;
  if (run?.status === 'queued' || run?.status === 'running') return { title: o.seeReading, why: o.seeReadingWhy, href: '/plan/documents' };
  if (run?.status === 'failed') return { title: o.readingStopped, why: o.readingStoppedWhy, href: '/plan/documents' };
  if (!r.counts) return r.ai.available && r.documents.parsed > 0 && r.documents.pending === 0 ? { title: o.startReading, why: o.startReadingWhy, href: '/plan/documents' } : null;
  const c = r.counts;
  if (c.proposed > 0) return { title: o.reviewFacts, why: pluralise(locale, o.reviewFactsWhy, c.proposed), href: '/plan/documents/review' };
  if (c.findingsOpen > 0) return { title: o.reviewIssues, why: pluralise(locale, o.reviewIssuesWhy, c.findingsOpen), href: '/plan/documents/review?tab=issues' };
  if (c.questionsOpen > 0) return { title: o.answerQuestions, why: pluralise(locale, o.answerQuestionsWhy, c.questionsOpen), href: '/plan/documents/review?tab=questions' };
  return null;
}

/**
 * The manager's step on the plan set once the reading is reviewed; null when every plan is approved.
 * A plan's open points are counted against all the open points, so the step and the "Waiting for
 * your decision" rows give the same numbers (UX-23).
 */
function plansStep(m: Messages, locale: Locale, list: PlanList): SetupStep | null {
  const o = m.overview;
  if (!list.visible || !list.canManage) return null;
  if (list.plans.some((p) => isRunning(p.draftRun?.status))) return { title: o.draftingPlans, why: o.draftingPlansWhy, href: '/plan/plans' };
  if (list.factCount > 0 && list.plans.some((p) => !p.current)) return { title: o.draftPlans, why: o.draftPlansWhy, href: '/plan/plans' };
  const drafts = list.plans.filter((p) => p.current?.status === 'draft');
  const total = drafts.reduce((n, p) => n + (p.review?.open ?? 0), 0);
  for (const p of drafts) {
    const plan = m.planKindsInSentence[p.kind];
    const review = p.review;
    if (review && review.open > 0) {
      const why = review.open < total ? pluralise(locale, o.answerReviewOfWhy, review.open, { total, plan }) : pluralise(locale, o.answerReviewWhy, review.open, { plan });
      return { title: pluralise(locale, o.answerReview, review.open, { plan }), why, href: `/plan/plans/${p.kind}?focus=second-opinion` };
    }
  }
  for (const p of drafts) {
    const plan = m.planKindsInSentence[p.kind];
    const href: Href = `/plan/plans/${p.kind}`;
    const review = p.review;
    if (isRunning(review?.status)) continue;
    if (!review || review.stale) return { title: o.askReview, why: interpolate(o.askReviewWhy, { plan }), href };
    return list.canApprove ? { title: o.approvePlan, why: interpolate(o.approvePlanWhy, { plan }), href } : { title: o.awaitingApproval, why: interpolate(o.awaitingApprovalWhy, { plan }), href };
  }
  return null;
}

/** The setup and plan work for the manager and co-manager: the reading first, then the plan set. */
export function setupStep(
  m: Messages,
  locale: Locale,
  sources: { reading: ReadingState | undefined; docs: readonly { kind: string; status: string }[]; plans: PlanList | undefined },
): SetupStep | null {
  if (!sources.reading?.canManage) return null;
  return readingStep(m, locale, sources.reading, sources.docs) ?? (sources.plans ? plansStep(m, locale, sources.plans) : null);
}

export interface NextStepSources {
  role: ProjectRole | null;
  today: string;
  commitments?: CommitmentsData;
  briefs?: readonly BriefListItem[];
  /** The stage the project can move on to, given only to the project manager, who moves it. */
  stageReady?: { stage: Stage; next: Stage } | null;
  setup?: SetupStep | null;
  keyDate?: { name: string; deadline: string; planned: string; late: boolean } | null;
  /** For a client or vendor: what their side owes most urgently, in words. */
  guestWhy?: string | null;
  /** The contract the person can read, and whether they have opened it on this device. */
  contract?: { id: string; opened: boolean } | null;
}

const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/** "Write the solution design document is 24 days late." or the forecast, or simply at risk. */
function lateSentence(m: Messages, locale: Locale, c: Commitment): string {
  const o = m.overview;
  if (c.overdue) return pluralise(locale, o.chainLate, c.lateBy, { name: c.name });
  if (c.lateBy > 0) return pluralise(locale, o.chainForecast, c.lateBy, { name: c.name });
  return interpolate(o.chainAtRisk, { name: c.name });
}

const step = (rule: StepRule, why: string, label: string, target: StepTarget): NextStep => ({ rule, why, action: { label, target } });

export function nextStep(m: Messages, locale: Locale, s: NextStepSources): NextStep {
  const o = m.overview;
  const data = s.commitments;
  const index = new Map((data?.commitments ?? []).map((c) => [c.taskId, c]));
  const contract = s.contract && !s.contract.opened ? step('contract', o.readContractWhy, o.readContract, { href: `/plan/documents/${s.contract.id}` }) : null;
  const nothing: NextStep = { rule: 'nothing', why: o.nothingWhy, action: null };

  if (s.role === 'manager' || s.role === 'co_manager') {
    const me = data?.myPersonId;
    const own = (data?.commitments ?? [])
      .filter((c) => c.milestone && c.overdue && !c.kept && c.owners.some((x) => x.personId === me) && (c.owedToPartyId !== null || c.dueSource === 'deadline'))
      .sort((a, b) => b.lateBy - a.lateBy || a.row - b.row)[0];
    if (own) return step('ownMilestone', pluralise(locale, o.ownMilestoneWhy, own.lateBy, { name: own.name }), o.openTask, { task: own.taskId });

    const chain = data?.chains[0];
    const root = chain ? index.get(chain.steps[0]!) : undefined;
    if (chain && root) {
      return step('chain', `${lateSentence(m, locale, root)} ${pluralise(locale, o.chainWaits, chain.downstream)}`, o.openChain, { href: '/run/commitments?view=chains' });
    }

    const soon = (s.briefs ?? []).filter((b) => !b.past && daysBetween(s.today, b.meetsOn) <= 2).sort((a, b) => a.meetsOn.localeCompare(b.meetsOn))[0];
    if (soon) {
      const who = briefWho(locale, m, { title: soon.title, with: soon.with, partyName: soon.partyName });
      const ahead = daysBetween(s.today, soon.meetsOn);
      const why = ahead === 0 ? interpolate(o.briefToday, { who }) : ahead === 1 ? interpolate(o.briefTomorrow, { who }) : interpolate(o.briefOn, { who, date: day(locale, soon.meetsOn) });
      return step('brief', why, o.openBrief, { href: `/today/brief/${soon.id}` });
    }

    if (s.stageReady) {
      const words = { stage: m.stages[s.stageReady.stage], next: m.stages[s.stageReady.next] };
      return step('stage', interpolate(o.stageReadyWhy, words), interpolate(o.moveStage, { stage: words.next }), { href: '/report/stages' });
    }

    if (s.setup) return step('setup', s.setup.why, s.setup.title, { href: s.setup.href });
    return contract ?? nothing;
  }

  if (s.role === 'team') {
    const next = data?.mine?.next ? index.get(data.mine.next) : undefined;
    if (next) {
      const why = next.overdue ? pluralise(locale, o.myNextLateWhy, next.lateBy, { name: next.name }) : interpolate(o.myNextWhy, { name: next.name, date: day(locale, next.due) });
      return step('myNext', why, o.openTask, { task: next.taskId });
    }
    return contract ?? nothing;
  }

  if (s.role === 'sponsor') {
    const key = s.keyDate;
    if (key?.late) return step('keyDate', interpolate(o.keyLateWhy, { name: key.name, planned: day(locale, key.planned), due: day(locale, key.deadline) }), o.seePlan, { href: '/plan/schedule' });
    const top = (data?.commitments ?? []).filter(isAtRisk).sort(byRisk)[0];
    if (top) {
      const why = top.overdue ? lateSentence(m, locale, top) : interpolate(o.riskTopWhy, { name: top.name, date: day(locale, top.due) });
      return step('atRisk', why, o.seeAtRisk, { href: '/run/commitments?view=list&filter=risk' });
    }
    return contract ?? nothing;
  }

  if (s.role === 'client_rep' || s.role === 'vendor_rep') {
    if (s.guestWhy) return step('guest', s.guestWhy, o.guestOpen, { href: '/run/commitments' });
    return contract ?? nothing;
  }

  // Observers and organisation owners or administrators with no role on the project.
  return contract ?? nothing;
}
