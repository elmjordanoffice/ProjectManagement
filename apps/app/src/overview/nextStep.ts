/**
 * The Overview's one next step (UX-10), ranked across delivery and setup for each role, so the card
 * follows the project's biggest problem instead of falling back to a fixed sentence.
 *
 * The manager and co-manager: their own overdue contract milestone that can start, then what holds up
 * the most work, naming every late piece and its owners, then a meeting in the next two days, then a
 * stage ready to move on (the project manager alone moves it), then the setup and plan work, then the
 * contract's dates and money ("Set the contract's dates", "Approve Payment request 1"), then "Read the
 * contract". The plans to draft and approve are offered while the project is starting up or planning;
 * once it is under way "Add the contract" follows the work's own steps, and once it is closing nothing
 * is offered to set up (`setupStep`).
 * A team member: their next commitment, or what it waits for. A client or vendor: what their side owes
 * most urgently.
 *
 * A source that did not load is never read as one with nothing in it: when a rule cannot be read and
 * none above it applies, the step says so and offers to try again.
 *
 * "Read the contract" is offered only until the person has opened it once; when nothing is urgent
 * the card says so and offers nothing.
 */
import type { Href } from 'expo-router';
import { mergeChains, type MergedChain, type ProjectRole, type Stage } from '@almodeer/domain';
import { causesText, interpolate, pluralise, type Locale, type Messages } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { briefWho } from '../commitments/briefWords';
import { reasonText } from '../commitments/estimateWords';
import type { BriefListItem, Commitment, CommitmentsData } from '../commitments/data';
import { day, quotedName } from '../plan/format';
import type { PlanList } from '../plans/data';
import { isRunning } from '../plans/status';

export type StepTarget = { href: Href } | { task: string } | { retry: true };

export type StepRule =
  | 'ownMilestone'
  | 'chain'
  | 'brief'
  | 'stage'
  | 'setup'
  | 'living'
  | 'myNext'
  | 'guest'
  | 'contract'
  | 'failed'
  | 'nothing';

export interface NextStep {
  /** Which rule chose it. */
  rule: StepRule;
  why: string;
  /** The button; none when nothing needs the person. */
  action: { label: string; target: StepTarget } | null;
}

type ReadingState = AppRouterOutputs['reading']['state'];
type SetupStep = { title: string; why: string; href: Href; /** Adding the contract, which on a project under way comes after the work's own steps (`last`). */ addsContract?: boolean; last?: boolean };

/** The project manager's step while the documents are added, read and reviewed; null once that work is done. */
function readingStep(m: Messages, locale: Locale, r: ReadingState, docs: readonly { kind: string; status: string }[]): SetupStep | null {
  const o = m.overview;
  if (!docs.some((d) => d.kind === 'contract' && d.status !== 'refused' && d.status !== 'failed')) return { title: o.addContract, why: o.addContractWhy, href: '/plan/documents?add=1', addsContract: true };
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

/**
 * The setup and plan work for the manager and co-manager: the reading first, then the plan set, by the
 * project's stage. A project under way has its plans or does without them, so none is offered to draft,
 * and its missing contract comes after the work; a closing one has nothing left to set up.
 */
export function setupStep(
  m: Messages,
  locale: Locale,
  sources: { stage: Stage; reading: ReadingState | undefined; docs: readonly { kind: string; status: string }[]; plans: PlanList | undefined },
): SetupStep | null {
  if (!sources.reading?.canManage || sources.stage === 'closing') return null;
  const reading = readingStep(m, locale, sources.reading, sources.docs);
  if (sources.stage === 'executing') return reading?.addsContract ? { ...reading, last: true } : reading;
  return reading ?? (sources.plans ? plansStep(m, locale, sources.plans) : null);
}

/** What each rule is read from, by which a source that did not load is told from one with nothing in it. */
export type StepSource = 'commitments' | 'briefs' | 'stage' | 'setup' | 'living' | 'guest' | 'contract';

export interface NextStepSources {
  role: ProjectRole | null;
  today: string;
  commitments?: CommitmentsData;
  briefs?: readonly BriefListItem[];
  /** The stage the project can move on to, given only to the project manager, who moves it. */
  stageReady?: { stage: Stage; next: Stage } | null;
  setup?: SetupStep | null;
  /** The contract's dates and money (docs/living-plans.md section 3), in words. */
  living?: Pick<NextStep, 'why' | 'action'> | null;
  /** The sources that did not load. */
  failed?: ReadonlySet<StepSource>;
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

/**
 * What holds up the most work: every late or at-risk piece at its root, with its owners, in plan order.
 * "Two pieces are late: Write the solution design document (Yousef Karim, 24 days) and UX design and
 * clickable prototype (Dana Yassin, 28 days). 19 commitments wait on them."
 */
function chainSentence(m: Messages, locale: Locale, chain: MergedChain, roots: readonly Commitment[], nameOf: (id: string) => string): string {
  const o = m.overview;
  const n = roots.length;
  const allLate = roots.every((c) => c.overdue);
  const causes = roots.map((c) => ({ name: c.name, owners: c.owners.map((x) => nameOf(x.personId)).filter(Boolean), daysLate: c.overdue ? c.lateBy : 0 }));
  const pieces = causesText(locale, causes, allLate);
  if (n === 1) {
    const one = allLate && causes[0]!.owners.length > 0 ? interpolate(o.chainOneLate, { pieces }) : lateSentence(m, locale, roots[0]!);
    return `${one} ${pluralise(locale, o.chainWaits, chain.downstream)}`;
  }
  const two = allLate ? o.chainTwoLate : o.chainTwo;
  const many = allLate ? o.chainManyLate : o.chainMany;
  return `${n === 2 ? interpolate(two, { pieces }) : pluralise(locale, many, n, { pieces })} ${pluralise(locale, n === 2 ? o.chainWaitsTwo : o.chainWaitsMany, chain.downstream)}`;
}

const step = (rule: StepRule, why: string, label: string, target: StepTarget): NextStep => ({ rule, why, action: { label, target } });

export function nextStep(m: Messages, locale: Locale, s: NextStepSources): NextStep {
  const o = m.overview;
  const data = s.commitments;
  const index = new Map((data?.commitments ?? []).map((c) => [c.taskId, c]));
  const contract = s.contract && !s.contract.opened ? step('contract', o.readContractWhy, o.readContract, { href: `/plan/documents/${s.contract.id}` }) : null;
  const nothing: NextStep = { rule: 'nothing', why: o.nothingWhy, action: null };
  const failed: NextStep = { rule: 'failed', why: o.nextFailedWhy, action: { label: m.common.retry, target: { retry: true } } };
  const unread = (...sources: StepSource[]) => sources.some((x) => s.failed?.has(x));
  const nameOf = (id: string) => data?.people.find((x) => x.id === id)?.name ?? '';

  if (s.role === 'manager' || s.role === 'co_manager') {
    if (unread('commitments')) return failed;
    const me = data?.myPersonId;
    const own = (data?.commitments ?? [])
      .filter((c) => c.milestone && c.overdue && !c.heldUp && !c.kept && c.owners.some((x) => x.personId === me) && (c.owedToPartyId !== null || c.dueSource === 'deadline'))
      .sort((a, b) => b.lateBy - a.lateBy || a.row - b.row)[0];
    if (own) return step('ownMilestone', pluralise(locale, o.ownMilestoneWhy, own.lateBy, { name: own.name }), o.openTask, { task: own.taskId });

    const chain = data ? mergeChains(data.chains, data.commitments)[0] : undefined;
    const roots = (chain?.roots ?? []).flatMap((r) => index.get(r.taskId) ?? []).sort((a, b) => a.row - b.row);
    if (chain && roots.length > 0) return step('chain', chainSentence(m, locale, chain, roots, nameOf), o.openChain, { href: '/run/commitments?view=chains' });

    if (unread('briefs')) return failed;
    const soon = (s.briefs ?? []).filter((b) => !b.past && daysBetween(s.today, b.meetsOn) <= 2).sort((a, b) => a.meetsOn.localeCompare(b.meetsOn))[0];
    if (soon) {
      const who = briefWho(locale, m, { title: soon.title, with: soon.with, partyName: soon.partyName });
      const ahead = daysBetween(s.today, soon.meetsOn);
      const why = ahead === 0 ? interpolate(o.briefToday, { who }) : ahead === 1 ? interpolate(o.briefTomorrow, { who }) : interpolate(o.briefOn, { who, date: day(locale, soon.meetsOn) });
      return step('brief', why, o.openBrief, { href: `/today/brief/${soon.id}` });
    }

    if (unread('stage')) return failed;
    if (s.stageReady) {
      const words = { stage: m.stages[s.stageReady.stage], next: m.stages[s.stageReady.next] };
      return step('stage', interpolate(o.stageReadyWhy, words), interpolate(o.moveStage, { stage: words.next }), { href: '/report/stages' });
    }

    if (unread('setup')) return failed;
    const setup = s.setup ? step('setup', s.setup.why, s.setup.title, { href: s.setup.href }) : null;
    if (setup && !s.setup?.last) return setup;
    if (unread('living')) return failed;
    if (s.living) return { rule: 'living', ...s.living };
    if (unread('contract')) return failed;
    return setup ?? contract ?? nothing;
  }

  if (s.role === 'team') {
    if (unread('commitments')) return failed;
    const next = data?.mine?.next ? index.get(data.mine.next) : undefined;
    if (next?.heldUp) {
      const waits = next.heldUpBy.length > 0 ? reasonText(locale, next, nameOf, data?.myPersonId ?? null) : null;
      return { rule: 'myNext', why: [interpolate(o.myNextWaitsWhy, { name: quotedName(locale, next.name) }), waits && `${waits}.`].filter(Boolean).join(' '), action: null };
    }
    if (next) {
      const why = next.overdue ? pluralise(locale, o.myNextLateWhy, next.lateBy, { name: quotedName(locale, next.name) }) : interpolate(o.myNextWhy, { name: quotedName(locale, next.name), date: day(locale, next.due) });
      return step('myNext', why, o.openTask, { task: next.taskId });
    }
    if (unread('contract')) return failed;
    return contract ?? nothing;
  }

  if (s.role === 'client_rep' || s.role === 'vendor_rep') {
    if (unread('guest')) return failed;
    if (s.guestWhy) return step('guest', s.guestWhy, o.guestOpen, { href: '/run/commitments' });
    if (unread('contract')) return failed;
    return contract ?? nothing;
  }

  // Observers and organisation owners or administrators with no role on the project. The sponsor's Today is their own
  // home (docs/reports-and-sponsor.md section 3), which has no next step.
  if (unread('contract')) return failed;
  return contract ?? nothing;
}
