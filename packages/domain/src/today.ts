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
import type { Confidence, MeetingWith, RiskReason } from './commitments';
import type { CalendarRow } from './dueDates';
import type { FitReason, OfferAnswer } from './lessons';
import type { NotHeardLine } from './notHeard';
import type { PlanKind } from './plans';
import type { SponsorAsk } from './decisions';
import type { DecisionOption } from './registers';
import type { ProjectRole } from './roles';
import type { SprintCard } from './sprintMoments';
import type { ProjectStatus, StatusReasonView } from './status';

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
 * updated, the likely finish against the contract date, and the day the milestone carrying the
 * contract date was done. Null for a guest, who reads no live status (docs/prd.md section 3.1).
 */
export interface TodayStatus {
  status: ProjectStatus;
  since: string;
  /** The project's day the rule ran for, and the moment it was recorded. */
  updated: { on: string; at: string };
  /** The likely finish, or the earliest standing in for it; null when the forecast gives neither. */
  likely: string | null;
  contract: string | null;
  /** The day the milestone carrying the contract date was done; null while it is not. */
  doneOn: string | null;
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
  /** The project manager's people prompts, as a count: the prompts themselves never leave their project's Today. */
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
  overdue: boolean;
  /** Calendar days late: past the due date by today if overdue, else how late the plan lands it. */
  lateBy: number;
  /** Why it is at risk, the most serious first; for a guest's commitment, overdue alone, as their home says. */
  reasons: RiskReason[];
  /** The earlier commitment at risk that holds it up, with its owners' names and how late it is. */
  heldUpBy: { taskId: string; name: string; owners: string[]; lateBy: number } | null;
  /** How many people wait on it. Never who. */
  waiting: number;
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
  milestone: string;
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
  whatHappened: string;
  nextTime: string | null;
  tags: string[];
  recordedOn: string;
  score: number;
  why: FitReason[];
  answer: OfferAnswer | null;
  riskId: string | null;
}

/** "Move unfinished work to after today", when moving would change something. */
export interface TodayMoveUnfinished {
  plannedBeforeToday: number;
  keyDate: { name: string; deadline: string; before: string; after: string } | null;
  /** Active sprints past their end, to close first. */
  closeFirst: { number: number; name: string }[];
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
