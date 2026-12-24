/**
 * One Today across a person's projects (docs/one-today.md; decisions E132 to E143): what one project
 * gives the person's All my projects, its digest.
 *
 * The server composes a digest for one project as the person, through the routes that project's own
 * Today reads for the role they hold there (apps/server/src/today/digest.ts), and keeps of their answers
 * only what Today's composers need to write its lines: counts, ids, dates, names and the few words a
 * line shows. The app turns each digest into lines with the composers its project's Today uses, so a
 * line reads the same in both places.
 *
 * Nothing in a digest is keyed, counted or ordered by person, and nothing in it joins one person's
 * records on two projects: a commitment says how many wait on it, never who; the people prompts are a
 * count on their own project's row; a person's id is the reader's own, for a check-in from a line.
 */
import type { BenefitMeasure } from './benefits';
import { RISK_REASONS as RISK_ORDER, type Confidence, type MeetingWith, type RiskReason } from './commitments';
import type { CalendarRow } from './dueDates';
import type { Finish } from './finish';
import type { FitReason, OfferAnswer, TouchedRecord } from './lessons';
import type { NotHeardLine } from './notHeard';
import type { PlanKind } from './plans';
import { decisionCounts, type SponsorAsk } from './decisions';
import type { DecisionOption, DecisionOutcome, DecisionStatus } from './registers';
import type { ProjectRole } from './roles';
import type { SprintCard } from './sprintMoments';
import type { ProjectStatus, ShownStatus, StatusReasonView } from './status';

/** The project a digest is for, as its row in Your projects and each of its lines name it. */
export interface TodayProject {
  id: string;
  name: string;
  code: string;
  /** Its identity colour's place in the six, the same wherever it shows. */
  identity: number;
  /** The contract's finish date on the project, which orders a guest's rows. */
  finishesOn: string | null;
}

/**
 * The status as the person reads it, through `app.project_status`: the word, since when, when it was
 * updated, and the finish against the contract date, as every page of the project reads it (`finishOf`).
 * Null for a guest, who reads no live status (docs/prd.md section 3.1).
 */
export interface TodayStatus {
  /** The rule's own status, which orders the projects and is not shown (E144). */
  status: ProjectStatus;
  /** The status as shown: "Finished" once the key date's milestone is done with nothing counting against the project. */
  shown: ShownStatus;
  since: string;
  /** The project's day the rule ran for, and the moment it was recorded. */
  updated: { on: string; at: string };
  /** The project's finish; null for a reader of the status who holds no forecast. */
  finish: Finish | null;
  /** The contract's finish date, which orders the projects; the project's own when the plan carries none. */
  contract: string | null;
}

/** The places a register's drafts wait in, as `drafting.state` counts them. */
export const REGISTER_DRAFT_PLACES = ['risk', 'assumption', 'issue', 'dependency', 'lesson', 'benefit', 'stakeholder', 'letter', 'message', 'check'] as const;
export type RegisterDraftPlace = (typeof REGISTER_DRAFT_PLACES)[number];

/** The registers whose entries can pass their date, as `drafting.state` counts them. */
export const PAST_DATE_PLACES = ['risk', 'issue', 'dependency'] as const;
export type PastDatePlace = (typeof PAST_DATE_PLACES)[number];

/**
 * The counts behind "Waiting for your decision", for the manager and co-manager (decision E138): one
 * rule, `todayCounts`, used by a project's own Today and by its digest. Each row's words stay in the app
 * (`decisionRows`); a count of 0 is a row not shown.
 */
export interface TodayCounts {
  /** The project manager: documents to approve, silent reviews, decisions to make and people to talk to are theirs alone. */
  pm: boolean;
  /** Facts to review, contract issues and questions from the reading; null before a reading was reviewed. */
  reading: { proposed: number; findingsOpen: number; questionsOpen: number } | null;
  /** Each draft plan with second-opinion points open, in the plan set's order. */
  secondOpinion: { kind: PlanKind; open: number }[];
  /** The draft plans waiting for a second opinion, in the plan set's order. */
  toReview: PlanKind[];
  /** Draft plans reviewed with nothing open, for the one who approves. */
  toApprove: number;
  /** The contract's dates to set and paperwork; the documents and silent reviews are the project manager's alone. */
  contract: {
    datesToSet: number;
    draftDocuments: number;
    unanswered: number;
    /** The first delivery left unanswered: its milestone, which the row opens. */
    unansweredTask: string | null;
  };
  /** Client requests to check, decisions to make and to look back on, and the open slip decisions; null until the logs are read. */
  money: { requestsToCheck: number; toDecide: number; toLookBack: number; slips: string[] } | null;
  /**
   * The registers' drafts and proposed changes to confirm, and risks, issues and dependencies past their
   * date, each with the one place that holds them all (null when they are in several); null when the
   * registers are not the person's to keep.
   */
  registers: { drafts: number; draftsIn: RegisterDraftPlace | null; pastDate: number; pastDateIn: PastDatePlace | null } | null;
  /** Open commitments an owner says will miss. */
  willMiss: number;
  /** The project manager's people prompts, as a count, shown and never counted: the prompts themselves never leave their project's Today. */
  people: number;
}

/**
 * Today's warning of a change the sponsor will see (docs/reports-and-sponsor.md section 10), for the
 * managers, as `status.warning` gives it to the project's Today.
 */
export interface TodayWarning {
  today: string;
  status: ProjectStatus;
  worse: { on: string; status: ProjectStatus; reasons: StatusReasonView[] } | null;
  better: { on: string; status: ProjectStatus } | null;
  sponsorName: string | null;
  owedNames: { task: string; owners: string[] }[];
  money: { currency: string; digits: number };
}

/** The Scrum moments' cards for the person, and the active sprint's number (docs/delivery-and-agile.md section 11.2). */
export interface TodayMoments {
  cards: SprintCard[];
  sprint: number | null;
}

/** A piece that holds a commitment up, as a line names it. */
export interface TodayCause {
  taskId: string;
  name: string;
  owners: string[];
  daysLate: number;
  /** The reader's own earlier work (`isOwnCause`). */
  yours: boolean;
}

/**
 * A commitment as a line names it: what it is, when it is due, why it is at risk and how many people
 * wait on it. Never who owns it or waits on it, except where its project's Today names them in its
 * words (`heldUpBy`'s owners).
 */
export interface TodayCommitment {
  taskId: string;
  name: string;
  /** Its due date; null for a guest's commitment the plan has not dated. */
  due: string | null;
  /** The contract's second date for it while neither is settled: `due`, the earlier, is then never said alone. */
  otherDue: string | null;
  overdue: boolean;
  /** Calendar days: how late it is when late, else how late the plan lands it. */
  lateBy: number;
  /** Why it is late or at risk, the most serious first; for a guest's commitment, overdue alone, and only when it can start. */
  reasons: RiskReason[];
  /** It cannot start until earlier work is done, and nothing is asked of its owner until it can (`troubleOf`; for a guest, `betweenSides`). */
  heldUp: boolean;
  /**
   * The pieces that hold it up, with their owners' names and how late each is. For a guest, their own
   * side's alone, without owners.
   */
  heldUpBy: TodayCause[];
  /** For a guest: work of ours comes before it, which their page words as "the project team", whether or not it is late. */
  forProjectTeam: boolean;
  /** How many people wait on it, for a guest those of their own side alone. Never who. */
  waiting: number;
  /** For a guest: someone outside their own side waits on it, which their page words as "the project team" (E165). */
  teamWaits: boolean;
  /** How many unfinished commitments wait on it, further on too, as `byRisk` weighs it. */
  downstream: number;
  /** Its row on the plan, `byRisk`'s last tie-break. */
  row: number;
  /**
   * A check-in on it today, by the person (or, for a guest's commitment, by anyone on their side): it
   * still shows, but no longer counts as open in the ring.
   */
  checkedToday: boolean;
}

/** One of the commitments at risk that matter most, for the managers, with its owners as their project's Today shows them. */
export interface TodayAtRisk extends TodayCommitment {
  /** The reader owns it: to them, held-up work is waiting and never late, though the project counts it so. */
  mine: boolean;
  owners: { name: string; confidence: Confidence | null; checkedOn: string | null }[];
  /** The lowest of the owners' latest check-ins, and its date. */
  confidence: Confidence | null;
  confidenceOn: string | null;
  /** The latest date an owner expects overdue work to land. */
  expectedOn: string | null;
  /** Past its due date with no owner's date for it. */
  stale: boolean;
  dueSource: 'deadline' | 'baseline' | 'plan';
  finish: string;
  /** An item of continuous flow in progress with no deadline: the day it entered progress. */
  inProgressSince: string | null;
}

/** A delivery waiting for the client's answer, as `acceptance.waiting` gives it. */
export interface TodayDelivery {
  id: string;
  taskId: string;
  taskName: string;
  round: number;
  deliveredOn: string;
  reviewDue: string | null;
  version: number;
}

/** A client's or vendor's side of the project, as their guest home shows it, read through their party. */
export interface TodayGuest {
  partyName: string | null;
  /** What their side owes and has not kept, the earliest due first. */
  owes: TodayCommitment[];
  /** For a client, the deliveries waiting for their answer; a vendor is asked none. */
  deliveries: TodayDelivery[];
}

/** A question the project manager asked the sponsor, as block 5 of their home shows it. */
export interface SponsorQuestion {
  id: string;
  version: number;
  asks: SponsorAsk;
  question: string;
  why: string | null;
  decideBy: string | null;
  /** Past its "decide by" date with the question still open. */
  late: boolean;
  /** The day the project manager last reminded them of it, if they did. */
  remindedOn: string | null;
  options: DecisionOption[];
}

/** An ask for word on the person's own commitment, read beside it with its one-tap check-in. */
export interface TodayWordAsk {
  id: string;
  taskId: string;
  taskName: string;
  /** Who asked, by name, as the note on their project's Today says it. */
  askedBy: string;
  askedOn: string;
}

/** A private review prepared for the project manager and not yet read: only they ever receive it. */
export interface TodayReview {
  id: string;
  /** The milestone's name as the review recorded it; null where it had none. */
  milestone: string | null;
  milestoneOn: string;
}

/** A value due on a benefit the person owns: its oldest period due (docs/closure-and-portfolio.md section 5.7). */
export interface TodayValueDue {
  benefitId: string;
  label: string | null;
  title: string;
  every: BenefitMeasure['every'];
  period: string;
  since: string;
  /** How many periods are due in all. */
  periods: number;
}

/** A meeting brief, as the list of briefs gives it. */
export interface TodayBrief {
  id: string;
  meetsOn: string;
  with: MeetingWith;
  partyName: string | null;
  title: string | null;
}

/** A lesson from an earlier project offered to this one and not answered yet. */
export interface TodayLessonOffer {
  lessonId: string;
  projectName: string;
  projectCode: string;
  title: string;
  whatHappened: string | null;
  nextTime: string | null;
  tags: string[];
  recordedOn: string;
  score: number;
  why: FitReason[];
  answer: OfferAnswer | null;
  riskId: string | null;
  /** The open risks and dependencies of this project it is about. */
  touches: TouchedRecord[];
}

/** "Move unfinished work to after today", when moving would change something. */
export interface TodayMoveUnfinished {
  plannedBeforeToday: number;
  keyDate: { name: string; deadline: string; before: string; after: string } | null;
  /** Active sprints past their end, to close first. */
  closeFirst: { number: number; name: string | null }[];
}

/** The offers under "Show more", for the managers. */
export interface TodayOffers {
  /** The first lesson offered and not answered, and how many more wait. */
  lesson: TodayLessonOffer | null;
  moreLessons: number;
  /** "Rehearse how the project could fail" is offered. */
  rehearse: boolean;
  moveUnfinished: TodayMoveUnfinished | null;
}

/**
 * One project's part of the person's All my projects, composed under the role they hold there. Each
 * part is empty, null or false where their role on the project is not given it on its own Today.
 */
export interface TodayDigest {
  project: TodayProject;
  role: ProjectRole;
  /** The project's day. */
  today: string;
  /** Null for a guest. */
  status: TodayStatus | null;
  /** The person on this project, for a check-in from a line; null where they are no person on it. */
  personId: string | null;
  /** "Waiting for your decision", for the managers. */
  counts: TodayCounts | null;
  /** The sponsor-change warning, for the managers; null when the status rule foresees no change. */
  warning: TodayWarning | null;
  /** "Choose how the work will run" waits for the managers. */
  chooseApproach: boolean;
  /** The Scrum moments; null where the person has none. */
  moments: TodayMoments | null;
  /**
   * "Your commitments": a team member's own commitments at risk; a manager's own stuck commitments
   * that others wait on, as Run's home names them.
   */
  own: TodayCommitment[];
  /** The commitments at risk that matter most, at most five, for the managers. */
  atRisk: TodayAtRisk[];
  /** A client's or vendor's side; null for anyone on our side. */
  guest: TodayGuest | null;
  /** The questions addressed to the person as sponsor, the earliest "decide by" first. */
  asks: SponsorQuestion[];
  /** Asks for word on the person's own commitments, for owners other than the project manager. */
  wordAsks: TodayWordAsk[];
  /** Not heard yet: the three needed soonest and how many more lines there are, for the managers. */
  notHeard: { lines: NotHeardLine[]; more: number } | null;
  /** The project manager's private reviews ready and not read. */
  reviews: TodayReview[];
  /** Values due on the benefits the person owns. */
  due: TodayValueDue[];
  /** Coming up: contract dates whose reminder started, at most five, for the managers. */
  comingUp: CalendarRow[];
  /** Briefs for meetings in the next two working days, for the managers. */
  briefs: TodayBrief[];
  /** The offers under "Show more", for the managers. */
  offers: TodayOffers | null;
  /** "Since you last looked" holds a line not yet opened: the row's mark, with no count (decision E140). */
  since: boolean;
}

/** An archived project's values due to the person (decision E142), read in one request. */
export interface TodayArchivedDue {
  project: TodayProject;
  today: string;
  archivedOn: string;
  due: TodayValueDue[];
}

// ---------------------------------------------------------------------------------------------
// The counts behind "Waiting for your decision" (decision E138)
// ---------------------------------------------------------------------------------------------

/** Deputy's work on a plan (drafting, a second opinion) is under way. */
const running = (status: string | null | undefined): boolean => status === 'queued' || status === 'running';

/**
 * What the counts are read from: the answers of the routes a project's Today reads, as the app's hooks
 * and the server's digest both have them. A source not read, or not given to the person, is null.
 */
export interface TodayCountSources {
  /** The project manager or the co-manager: they alone are shown "Waiting for your decision". */
  manages: boolean;
  /** The project manager. */
  pm: boolean;
  /** `reading.state`. */
  reading: { counts: { proposed: number; findingsOpen: number; questionsOpen: number } | null } | null | undefined;
  /** `plans.list`. */
  plans:
    | { visible: false }
    | {
        visible: true;
        canManage: boolean;
        canApprove: boolean;
        plans: readonly {
          kind: PlanKind;
          current: { status: 'draft' | 'approved' } | null;
          draftRun: { status: string } | null;
          review: { status: string | null; stale: boolean; open: number } | null;
        }[];
      }
    | null
    | undefined;
  /** `commitments.list`. */
  commitments: { commitments: readonly { kept: boolean; confidence: Confidence | null }[] } | null | undefined;
  /** `dates.view`, for the managers. */
  dates: { groups: { needs_a_date: readonly unknown[] } } | null | undefined;
  /** `outgoing.list` (the outgoing view), for the project manager. */
  outgoing: readonly { status: string }[] | null | undefined;
  /** `acceptance.forProject`, for the managers. */
  deliveries: { unansweredInTime: number; deliveries: readonly { reviewState: string; task: { id: string } }[] } | null | undefined;
  /** `decisions.list`. */
  decisions:
    | {
        today: string;
        decisions: readonly { id: string; status: DecisionStatus; kind: string; askedOfSponsor: boolean; decideBy: string | null; lookBackOn: string | null; outcome: DecisionOutcome | null }[];
      }
    | null
    | undefined;
  /** `changes.list`. */
  changes: { log: readonly { status: string }[] } | null | undefined;
  /** `drafting.state`. */
  drafting: { visible: false } | { visible: true; drafts: Readonly<Record<RegisterDraftPlace, number>>; proposals: number; pastDate: Readonly<Record<PastDatePlace, number>> } | null | undefined;
  /** How many people prompts the project manager holds now, once refreshed. */
  prompts: number;
}

/** The one place that holds every count, or null when they are spread over several or there are none. */
function onlyPlace<K extends string>(counts: Readonly<Record<K, number>>, keys: readonly K[]): K | null {
  const held = keys.filter((k) => (counts[k] ?? 0) > 0);
  return held.length === 1 ? held[0]! : null;
}

/**
 * The counts behind "Waiting for your decision" (docs/commitments.md section 6; docs/one-today.md
 * section 9.2): one rule for a project's own Today and the digest of All my projects (decision E138).
 * Null for anyone but the manager and the co-manager, who alone are shown it.
 */
export function todayCounts(s: TodayCountSources): TodayCounts | null {
  if (!s.manages) return null;
  const planList = s.plans?.visible ? s.plans : null;
  const drafts = (planList?.plans ?? []).filter((p) => p.current?.status === 'draft');
  // Drafts never reviewed, or changed since, while nothing is being drafted or reviewed (UX-50).
  const toReview = planList?.canManage ? drafts.filter((p) => !running(p.draftRun?.status) && !running(p.review?.status) && (!p.review || p.review.stale)) : [];
  const toApprove = planList?.canApprove ? drafts.filter((p) => p.review && !p.review.stale && p.review.open === 0 && !running(p.review.status)).length : 0;
  const unanswered = s.pm ? (s.deliveries?.deliveries ?? []).find((d) => d.reviewState === 'ended') : undefined;
  const decisions = s.decisions;
  const drafting = s.drafting?.visible ? s.drafting : null;
  return {
    pm: s.pm,
    reading: s.reading?.counts ? { proposed: s.reading.counts.proposed, findingsOpen: s.reading.counts.findingsOpen, questionsOpen: s.reading.counts.questionsOpen } : null,
    secondOpinion: drafts.map((p) => ({ kind: p.kind, open: p.review?.open ?? 0 })).filter((p) => p.open > 0),
    toReview: toReview.map((p) => p.kind),
    toApprove,
    contract: {
      datesToSet: s.dates?.groups.needs_a_date.length ?? 0,
      draftDocuments: s.pm ? (s.outgoing ?? []).filter((d) => d.status === 'draft').length : 0,
      unanswered: s.pm ? (s.deliveries?.unansweredInTime ?? 0) : 0,
      unansweredTask: unanswered?.task.id ?? null,
    },
    money: decisions
      ? {
          requestsToCheck: (s.changes?.log ?? []).filter((c) => c.status === 'assessing').length,
          // A request's decision is counted as a request to check, and a slip as a commitment that will miss, not again as a decision to make.
          toDecide: decisionCounts(decisions.decisions.filter((d) => d.kind === 'general'), decisions.today).toMake,
          toLookBack: decisionCounts(decisions.decisions, decisions.today).toLookBack,
          slips: decisions.decisions.filter((d) => d.status === 'open' && d.kind === 'slip').map((d) => d.id),
        }
      : null,
    registers: drafting
      ? {
          drafts: REGISTER_DRAFT_PLACES.reduce((n, k) => n + (drafting.drafts[k] ?? 0), 0) + drafting.proposals,
          // Plan's home lists every register's drafts and the proposed changes: a single place only when nothing else waits.
          draftsIn: drafting.proposals === 0 ? onlyPlace(drafting.drafts, REGISTER_DRAFT_PLACES) : null,
          pastDate: PAST_DATE_PLACES.reduce((n, k) => n + (drafting.pastDate[k] ?? 0), 0),
          pastDateIn: onlyPlace(drafting.pastDate, PAST_DATE_PLACES),
        }
      : null,
    willMiss: (s.commitments?.commitments ?? []).filter((c) => !c.kept && c.confidence === 'will_miss').length,
    people: s.pm ? s.prompts : 0,
  };
}

/** What a row of "Waiting for your decision" counts, which decides its one button. */
export const WAITING_ROW_KINDS = [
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
export type WaitingRowKind = (typeof WAITING_ROW_KINDS)[number];

/**
 * Whether a row is one thing that needs the person, in the ring, the page's sentence and every badge.
 * The people to talk to are shown and never counted: talking to someone is not a task with an end.
 */
export const countsInRing = (kind: WaitingRowKind): boolean => kind !== 'people';

/** A row of "Waiting for your decision" without its words: its key, what it counts, and how many. */
export interface WaitingRow {
  key: string;
  kind: WaitingRowKind;
  count: number;
  /** The plan a second-opinion row opens. */
  plan?: PlanKind;
  /** The plans a review row names. */
  plans?: PlanKind[];
}

/**
 * The rows of "Waiting for your decision", in their order, each only when it counts something: the
 * reading's, the plan set's, the contract's (after the plans and before the commitments,
 * docs/living-plans.md 3), client requests and decisions, the registers', the commitments that will
 * miss, and the people prompts. Documents, silent reviews, decisions to make and the people prompts
 * are the project manager's alone.
 */
export function waitingRows(c: TodayCounts): WaitingRow[] {
  const rows: WaitingRow[] = [];
  const add = (row: WaitingRow) => {
    if (row.count > 0) rows.push(row);
  };
  if (c.reading) {
    add({ key: 'facts', kind: 'facts', count: c.reading.proposed });
    add({ key: 'issues', kind: 'issues', count: c.reading.findingsOpen });
    add({ key: 'questions', kind: 'questions', count: c.reading.questionsOpen });
  }
  for (const p of c.secondOpinion) add({ key: `second-${p.kind}`, kind: 'secondOpinion', count: p.open, plan: p.kind });
  add({ key: 'review', kind: 'review', count: c.toReview.length, plans: [...c.toReview] });
  add({ key: 'approve', kind: 'approve', count: c.toApprove });
  add({ key: 'dates', kind: 'dates', count: c.contract.datesToSet });
  if (c.pm) {
    add({ key: 'documents', kind: 'documents', count: c.contract.draftDocuments });
    add({ key: 'unanswered', kind: 'unanswered', count: c.contract.unanswered });
  }
  if (c.money) {
    add({ key: 'requests', kind: 'requests', count: c.money.requestsToCheck });
    if (c.pm) add({ key: 'decide', kind: 'decide', count: c.money.toDecide });
    add({ key: 'lookBack', kind: 'lookBack', count: c.money.toLookBack });
  }
  if (c.registers) {
    add({ key: 'drafts', kind: 'drafts', count: c.registers.drafts });
    add({ key: 'pastDate', kind: 'pastDate', count: c.registers.pastDate });
  }
  add({ key: 'willMiss', kind: 'willMiss', count: c.willMiss });
  if (c.pm) add({ key: 'people', kind: 'people', count: c.people });
  return rows;
}

// ---------------------------------------------------------------------------------------------
// The ring (decision E141)
// ---------------------------------------------------------------------------------------------

/** The key the Today ring counts a Scrum moment's card under while it applies. */
export function sprintMomentKey(card: SprintCard, sprint: number | null): string {
  return `sprint:${card.kind}:${'number' in card ? card.number : (sprint ?? '')}`;
}

/**
 * The keys of what one project's digest counts in the Today ring, as that project's Today counts them
 * (docs/spaces-and-registers.md section 4; docs/one-today.md section 5.4): the managers' rows of
 * "Waiting for your decision" but the people to talk to, the warning and the Scrum moments; a team member's own commitments late
 * or at risk that can start, not checked in on today, and their moments; a client's deliveries waiting for an answer and
 * their side's late commitments that can start, not checked in on today, and their moments; a sponsor's
 * questions waiting. Nothing for an observer. The ring across projects is the sum, each project's keys
 * kept under that project.
 */
export function ringKeys(d: TodayDigest): string[] {
  const moments = (d.moments?.cards ?? []).map((c) => sprintMomentKey(c, d.moments?.sprint ?? null));
  switch (d.role) {
    case 'manager':
    case 'co_manager': {
      const rows = d.counts ? waitingRows(d.counts).filter((r) => countsInRing(r.kind)).map((r) => `row:${r.key}`) : [];
      const warned = d.warning?.worse ? [`sponsorWarning:${d.warning.worse.on}:${d.warning.worse.status}`] : [];
      return [...rows, ...warned, ...moments];
    }
    case 'team':
      return [...d.own.filter((c) => !c.heldUp && !c.checkedToday).map((c) => `commitment:${c.taskId}`), ...moments];
    case 'client_rep':
    case 'vendor_rep': {
      const deliveries = d.role === 'client_rep' ? (d.guest?.deliveries ?? []).map((x) => `delivery:${x.id}`) : [];
      const owed = (d.guest?.owes ?? []).filter((c) => c.overdue && !c.heldUp && !c.checkedToday).map((c) => `commitment:${c.taskId}`);
      return [...deliveries, ...owed, ...moments];
    }
    case 'sponsor':
      return d.asks.map((a) => `ask:${a.id}`);
    case 'observer':
      return [];
  }
}

// ---------------------------------------------------------------------------------------------
// Order across projects (decision E136)
// ---------------------------------------------------------------------------------------------

/** What a project's place reads: its status as the person reads it (none for a guest), its contract date and its name. */
export interface TodayPlace {
  projectId: string;
  status: ProjectStatus | null;
  contract: string | null;
  name: string;
}

/** The place a digest gives its project: the status's contract date where the person reads one, else the project's own. */
export function projectPlaceOf(d: Pick<TodayDigest, 'project' | 'status'>): TodayPlace {
  return { projectId: d.project.id, status: d.status?.status ?? null, contract: d.status?.contract ?? d.project.finishesOn, name: d.project.name };
}

const STATUS_RANK: Record<ProjectStatus, number> = { off_track: 0, at_risk: 1, on_track: 2 };

/**
 * The projects worst first, as the sponsor's list and the portfolio order them: off track, at risk, on
 * track, then no status (or one the person does not read); then the nearest contract date; then the
 * name. A guest reads no status, so theirs follow the contract date, then the name. Never by who runs
 * them.
 */
export function placeOrder(places: readonly TodayPlace[]): TodayPlace[] {
  return [...places].sort(
    (a, b) =>
      (a.status ? STATUS_RANK[a.status] : 3) - (b.status ? STATUS_RANK[b.status] : 3) ||
      (a.contract ?? '9999-12-31').localeCompare(b.contract ?? '9999-12-31') ||
      a.name.localeCompare(b.name) ||
      a.projectId.localeCompare(b.projectId),
  );
}

/** A line of one project, as the order across projects reads it: its project, and its date where it has one. */
export interface AcrossLine {
  projectId: string;
  /** The date the line is ordered by: due, needed, decide by, due since; null or absent for a line without one. */
  date?: string | null;
}

/**
 * The order of a card's lines across projects (docs/one-today.md section 5.3): lines with a date first,
 * by it, so past ones come first, the longest past first, then the soonest; then lines without a date,
 * by their project's place. Given `by`, a kind's own order (`byRisk` for commitments) comes first
 * instead, then the project's place. A project's own lines keep the order its own Today gives them, and
 * no line moves because of who owns it.
 */
export function acrossOrder<L extends AcrossLine>(lines: readonly L[], places: readonly TodayPlace[], by?: (a: L, b: L) => number): L[] {
  const rank = new Map(placeOrder(places).map((p, i) => [p.projectId, i]));
  const placeRank = (l: L) => rank.get(l.projectId) ?? rank.size;
  return lines
    .map((line, index) => ({ line, index }))
    .sort((a, b) => {
      if (by) return by(a.line, b.line) || placeRank(a.line) - placeRank(b.line) || a.index - b.index;
      const da = a.line.date ?? null;
      const db = b.line.date ?? null;
      if (da !== null && db !== null) return da.localeCompare(db) || placeRank(a.line) - placeRank(b.line) || a.index - b.index;
      if (da !== null) return -1;
      if (db !== null) return 1;
      return placeRank(a.line) - placeRank(b.line) || a.index - b.index;
    })
    .map((x) => x.line);
}

/**
 * Commitments most at risk first, as `byRisk` orders them on a project (the first reason's rank, then how
 * much waits on it, then the soonest due, then the plan's row); one with no due date after those with one.
 */
export function riskFirst(a: Pick<TodayCommitment, 'reasons' | 'downstream' | 'due' | 'row'>, b: Pick<TodayCommitment, 'reasons' | 'downstream' | 'due' | 'row'>): number {
  const rank = (c: Pick<TodayCommitment, 'reasons'>) => (c.reasons.length > 0 ? RISK_ORDER.indexOf(c.reasons[0]!) : RISK_ORDER.length);
  return rank(a) - rank(b) || b.downstream - a.downstream || (a.due ?? '9999-12-31').localeCompare(b.due ?? '9999-12-31') || a.row - b.row;
}

// ---------------------------------------------------------------------------------------------
// Who is offered All my projects (decision E132)
// ---------------------------------------------------------------------------------------------

/**
 * The projects that count towards All my projects: those where the person holds a project role and
 * that are not archived. It is offered with two or more. A person who is sponsor on every one of them
 * keeps the sponsor's short list as their All my projects (decision E134).
 */
export function heldProjects<P extends { myRole: ProjectRole | null; archivedOn: string | null }>(projects: readonly P[]): { held: P[]; offered: boolean; sponsorOnly: boolean } {
  const held = projects.filter((p) => p.myRole !== null && p.archivedOn === null);
  return { held, offered: held.length >= 2, sponsorOnly: held.length > 0 && held.every((p) => p.myRole === 'sponsor') };
}
