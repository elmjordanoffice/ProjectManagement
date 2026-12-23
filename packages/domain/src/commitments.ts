/**
 * Commitments (Phase 2, docs/commitments.md). A commitment is an assigned task of the Project plan
 * seen as a promise: who owes it, who waits on it, by when, and how sure its owners are. These are
 * the words the product, the database and Deputy share.
 */
import { deadlinesOf } from './deadlines';
import { calendarDaysBetween } from './workCalendar';
import { heldBackBy, isAtRisk, isLateOrAtRisk, nextStepsTo, troubleOf, type Delivered, type DeliveredTo, type DueSource } from './trouble';

/** An owner's own estimate that a commitment lands on its due date, from most to least sure. */
export const CONFIDENCE_LEVELS = ['sure', 'likely', 'at_risk', 'will_miss'] as const;
export type Confidence = (typeof CONFIDENCE_LEVELS)[number];

/** Who a meeting brief is for. */
export const MEETING_WITH = ['client', 'sponsor', 'team', 'vendor'] as const;
export type MeetingWith = (typeof MEETING_WITH)[number];

export const PEOPLE_PROMPT_KINDS = ['overloaded', 'quiet', 'conversation'] as const;
export type PeoplePromptKind = (typeof PEOPLE_PROMPT_KINDS)[number];

/** Open; "we talked"; "not now". */
export const PEOPLE_PROMPT_STATUSES = ['open', 'talked', 'not_now'] as const;
export type PeoplePromptStatus = (typeof PEOPLE_PROMPT_STATUSES)[number];

/**
 * Why a commitment is late or at risk, the most serious first (packages/domain/src/trouble.ts holds the
 * rules). `overdue` is the reason of a late one and never of one at risk. `held_up`: it cannot start
 * until earlier work is done, and that is why it is late or will be, so nothing is asked of its owner
 * (`heldUpBy` names the work). `stuck_today`: an item in a sprint whose owner said on today's stand-up
 * that something blocks it (docs/delivery-and-agile.md section 17.2); like `at_risk` it comes from the
 * owner and never reaches the sponsor.
 */
export const RISK_REASONS = ['overdue', 'will_miss', 'lands_late', 'at_risk', 'stuck_today', 'held_up', 'behind'] as const;
export type RiskReason = (typeof RISK_REASONS)[number];

/** The lower of two confidence levels: a shared commitment is only as sure as its least sure owner. */
export function lowerConfidence(a: Confidence | null, b: Confidence | null): Confidence | null {
  if (a === null) return b;
  if (b === null) return a;
  return CONFIDENCE_LEVELS.indexOf(a) >= CONFIDENCE_LEVELS.indexOf(b) ? a : b;
}

// ---------------------------------------------------------------------------------------------
// Building commitments from the plan
// ---------------------------------------------------------------------------------------------

export type TaskProgress = 'not_started' | 'on_track' | 'behind' | 'late' | 'done';

/** What the plan says about a task, after its schedule is computed. */
export interface CommitmentTaskInput {
  id: string;
  name: string;
  row: number;
  summary: boolean;
  milestone: boolean;
  start: string;
  finish: string;
  deadline: string | null;
  /** The contract's second date for it, while the contract gives two and neither is settled. */
  altDeadline?: string | null;
  /** The finish in the saved baseline, if there is one. */
  baselineFinish: string | null;
  percentComplete: number;
  status: 'not_started' | 'in_progress' | 'done';
  progress: TaskProgress;
  critical: boolean;
  totalSlack: number;
  /** The pieces that still keep it from starting (`waitingOnOf`), in the plan's order, with an owner or without. */
  waitingOn: string[];
  /** Person ids. */
  assignees: string[];
  owedToPartyId: string | null;
  notes: string | null;
  /**
   * An item of continuous flow in progress with no deadline (docs/delivery-and-agile.md section 14.1):
   * the day it first entered progress. It has no due date, so it is never late, and reads "In progress
   * since {date}".
   */
  inProgressSince?: string | null;
  /** The day it was done, once it is; null or left out when no day is recorded. */
  doneOn?: string | null;
  /** The day of a milestone's delivery that stands, while it is not done (`isDelivered` in trouble.ts); null or left out for anything else. */
  deliveredOn?: string | null;
  /** Whom that delivery waits for. */
  deliveredTo?: DeliveredTo;
}

export interface CommitmentLinkInput {
  predecessorId: string;
  successorId: string;
  type: 'FS' | 'SS' | 'FF' | 'SF';
}

export interface CheckinInput {
  id: string;
  taskId: string;
  personId: string;
  confidence: Confidence;
  percent: number | null;
  note: string | null;
  noteSource: 'owner' | 'draft' | null;
  /** The project's date when it was made. */
  checkedOn: string;
  /** When it was made, as an ISO timestamp: the order within a day. */
  createdAt: string;
  /** The name of whoever recorded it, when that was not the owner. */
  recordedBy: string | null;
  /** For an overdue commitment, when the owner now expects it to land. */
  expectedOn?: string | null;
}

export interface CommitmentOwner {
  personId: string;
  confidence: Confidence | null;
  checkedOn: string | null;
  /** The date this owner last lowered their confidence to at risk or will miss, if their latest says so. */
  raisedOn: string | null;
  /** When this owner's latest check-in says the overdue work will land. */
  expectedOn: string | null;
  /**
   * The owner's confidence no longer answers anything: the due date has passed and they have not
   * said when it will land. Shown greyed as out of date rather than as a live estimate. Never while the
   * work is held up: its owner cannot say more until it can start.
   */
  stale: boolean;
  /**
   * While their confidence stays at risk or will miss, the latest note they gave with it: why, or
   * what would help. A client's or vendor's "What would help?" reaches the manager this way.
   */
  note: string | null;
  /** Who recorded the owner's latest check-in, when that was not the owner: the manager, "as told to" them. */
  recordedBy: string | null;
}

/** A piece of work that explains why a later one cannot start, and nothing before it explains in turn. */
export interface HeldUpBy {
  taskId: string;
  name: string;
  /** Every owner of it, as person ids; none when nobody is assigned to it. */
  owners: string[];
  /** Calendar days from its due date to today; 0 when it is at risk and not late. */
  daysLate: number;
}

/** A piece of work another one waits for, with everyone who has it: none when nobody is assigned to it. */
export interface WaitedFor {
  taskId: string;
  name: string;
  owners: string[];
  /** There when it is a milestone delivered and waiting for its party: the wait is for the party's answer, not for its owners. */
  delivered?: Delivered;
}

export interface Commitment {
  taskId: string;
  name: string;
  row: number;
  milestone: boolean;
  /** It carries the contract's finish date: when it lands is the project's finish (`finishOf`), and its untouched planned day is never said. */
  key: boolean;
  owners: CommitmentOwner[];
  /** The lowest of the owners' latest check-ins. */
  confidence: Confidence | null;
  /** The date of the check-in that gave that confidence. */
  confidenceOn: string | null;
  /** The latest date an owner expects the overdue work to land, once one has said. */
  expectedOn: string | null;
  /** Past its due date, able to start, and no owner's date for it: the confidence shown is out of date. */
  stale: boolean;
  /** People who wait on it: those on the unfinished tasks that wait for it, or the project manager. */
  waiting: string[];
  /**
   * Where `waiting` comes from: tasks linked after it, or, when there are none and it is owed to no
   * party, the project manager, who waits on everything the plan holds. Only linked waiting counts
   * for focus and the map of who waits on whom; the manager's is said on the commitment itself.
   */
  waitingSource: 'linked' | 'manager' | 'none';
  owedToPartyId: string | null;
  /** Unfinished commitments this one waits for. */
  waitsOn: string[];
  /** Unfinished commitments that wait for this one. */
  waitedOnBy: string[];
  /** Its due date (`dueOf`). For an item of continuous flow with none (`inProgressSince`), today, so it sorts with today's work; it is shown no due date. */
  due: string;
  dueSource: DueSource;
  /** The later of the contract's two dates for it, while it gives two and neither is settled: `due`, the earlier, is then never said alone. */
  otherDue: string | null;
  /** An item of continuous flow in progress with no deadline: the day it first entered progress; it is never late. */
  inProgressSince: string | null;
  /** The plan's current start and finish. */
  start: string;
  finish: string;
  kept: boolean;
  /** The day it was done, once kept; null while it is open and when no day is recorded. Never its due or planned day. */
  doneOn: string | null;
  /**
   * There when it is delivered and waits for its party (`isDelivered`, E168): it is neither kept nor late, nothing
   * is asked of its owners, and what they said of it before, "at risk" or "sure", no longer counts, so no
   * confidence is given for it.
   */
  delivered?: Delivered;
  /** Late (`isLate`): not done, not delivered and past its due date. */
  overdue: boolean;
  /** Calendar days: how late it is when late, else how late the plan lands it. */
  lateBy: number;
  /** It cannot start yet: work before it is not done, or not started where they start together (`isWaiting`). */
  waitsToStart: boolean;
  /** It waits, and that is why it is late or will be: nothing is asked of its owner until it can start (`troubleOf`). */
  heldUp: boolean;
  reasons: RiskReason[];
  /** The root of a blocked chain this commitment sits in, if something it waits on is late or at risk. */
  blockedBy: string | null;
  /**
   * Who holds it up, when it is held up: in the plan's order, every late or at-risk piece before it that
   * nothing earlier explains, with an owner or without. Empty when it is held up by work that is itself
   * on track.
   */
  heldUpBy: HeldUpBy[];
  /** The nearest open work before it, while it waits to start: what a row says it waits for, and whose that is. In the plan's order. */
  waitsFor: WaitedFor[];
  /** Who can move it, while it waits: the open work furthest back that nothing holds up (`nextStepsTo`), which may be the same work. In the plan's order. */
  nextSteps: WaitedFor[];
  /** How many unfinished commitments wait on it, directly or further on. */
  downstream: number;
  critical: boolean;
  slack: number;
  percentComplete: number;
  notes: string | null;
}

/** Check-ins in the order they were made: by the project's date, then by time within the day. */
const inOrder = (a: CheckinInput, b: CheckinInput) => a.checkedOn.localeCompare(b.checkedOn) || a.createdAt.localeCompare(b.createdAt);

/** Each owner's check-ins on each task, oldest first, keyed "task:person". */
export function checkinHistory(checkins: readonly CheckinInput[]): Map<string, CheckinInput[]> {
  const history = new Map<string, CheckinInput[]>();
  for (const c of [...checkins].sort(inOrder)) {
    const key = `${c.taskId}:${c.personId}`;
    history.set(key, [...(history.get(key) ?? []), c]);
  }
  return history;
}

const LOW: readonly Confidence[] = ['at_risk', 'will_miss'];

/** The date an owner's confidence fell to at risk or will miss and has stayed there since. */
function raisedOn(history: readonly CheckinInput[]): string | null {
  let since: string | null = null;
  for (const c of history) {
    if (LOW.includes(c.confidence)) since ??= c.checkedOn;
    else since = null;
  }
  return since;
}

/**
 * While an owner's latest check-ins say at risk or will miss, the latest note among them: a later
 * "still at risk" without a note does not lose the reason given when it was raised. Null once their
 * confidence rises again. `history` is one owner's check-ins on one task, oldest first.
 */
export function lowNote(history: readonly Pick<CheckinInput, 'confidence' | 'note'>[]): string | null {
  let note: string | null = null;
  for (const c of history) {
    if (!LOW.includes(c.confidence)) note = null;
    else if (c.note) note = c.note;
  }
  return note;
}

/** Links through which a task waits for another to finish or start: the rule My tasks uses. */
const WAITS = new Set(['FS', 'SS']);

export function buildCommitments(input: {
  today: string;
  tasks: readonly CommitmentTaskInput[];
  links: readonly CommitmentLinkInput[];
  checkins: readonly CheckinInput[];
  /** The project manager's person record, who waits on what nobody else does. */
  managerPersonId: string | null;
  /** The task that carries the contract's finish date, when one does. */
  keyTaskId?: string | null;
}): Commitment[] {
  const { today } = input;
  const byId = new Map(input.tasks.map((t) => [t.id, t]));
  const isCommitment = (t: CommitmentTaskInput | undefined): t is CommitmentTaskInput => !!t && !t.summary && t.assignees.length > 0;
  const history = checkinHistory(input.checkins);
  const successors = new Map<string, string[]>();
  const predecessors = new Map<string, string[]>();
  for (const l of input.links) {
    if (!WAITS.has(l.type)) continue;
    successors.set(l.predecessorId, [...(successors.get(l.predecessorId) ?? []), l.successorId]);
    predecessors.set(l.successorId, [...(predecessors.get(l.successorId) ?? []), l.predecessorId]);
  }

  // Late, waiting and held up are read of every piece of the plan, with an owner or without: work nobody is assigned to holds up what follows it too.
  const work = input.tasks.filter((t) => !t.summary);
  const trouble = troubleOf(work, today);

  const list: Commitment[] = [];
  for (const t of input.tasks) {
    if (!isCommitment(t)) continue;
    const kept = t.status === 'done';
    const { due: dueOn, dueSource, late: overdue, daysLate, landsLateBy, waiting: waitsToStart, heldUp, behind, delivered } = trouble.get(t.id)!;
    const due = dueOn ?? today;
    const owners: CommitmentOwner[] = t.assignees.map((personId) => {
      // Once it is delivered, what was said of how it would land no longer counts.
      const said = delivered ? [] : (history.get(`${t.id}:${personId}`) ?? []);
      const l = said.at(-1) ?? null;
      const expectedOn = l?.expectedOn ?? null;
      return {
        personId,
        confidence: l?.confidence ?? null,
        checkedOn: l?.checkedOn ?? null,
        raisedOn: l && LOW.includes(l.confidence) ? raisedOn(said) : null,
        expectedOn,
        stale: overdue && !heldUp && l !== null && expectedOn === null,
        note: lowNote(said),
        recordedBy: l?.recordedBy ?? null,
      };
    });
    const confidence = owners.reduce<Confidence | null>((low, o) => lowerConfidence(low, o.confidence), null);
    // The latest check-in among the owners who gave that confidence.
    const confidenceOn = owners.filter((o) => o.confidence === confidence && o.checkedOn).map((o) => o.checkedOn!).sort().at(-1) ?? null;
    const expectedOn = owners.map((o) => o.expectedOn).filter((d): d is string => d !== null).sort().at(-1) ?? null;
    const next = (successors.get(t.id) ?? []).map((id) => byId.get(id)).filter(isCommitment);
    // Only someone whose own task is still to do waits: a finished task, as after a start-to-start
    // link, no longer waits for anything.
    const stillWaiting = next.filter((s) => s.status !== 'done');
    const waitingSet = new Set<string>();
    for (const s of stillWaiting) for (const p of s.assignees) if (!t.assignees.includes(p)) waitingSet.add(p);
    let waitingSource: Commitment['waitingSource'] = waitingSet.size > 0 ? 'linked' : 'none';
    if (waitingSet.size === 0 && !t.owedToPartyId && input.managerPersonId && !t.assignees.includes(input.managerPersonId)) {
      waitingSet.add(input.managerPersonId);
      waitingSource = 'manager';
    }
    const reasons: RiskReason[] = [];
    if (!kept) {
      if (overdue) reasons.push('overdue');
      if (owners.some((o) => o.confidence === 'will_miss')) reasons.push('will_miss');
      if (landsLateBy > 0) reasons.push('lands_late');
      if (owners.some((o) => o.confidence === 'at_risk')) reasons.push('at_risk');
      if (heldUp) reasons.push('held_up');
      if (behind) reasons.push('behind');
    }
    list.push({
      taskId: t.id,
      name: t.name,
      row: t.row,
      milestone: t.milestone,
      key: t.id === input.keyTaskId,
      owners,
      confidence,
      confidenceOn,
      expectedOn,
      stale: overdue && !heldUp && confidence !== null && expectedOn === null,
      waiting: [...waitingSet],
      waitingSource,
      owedToPartyId: t.owedToPartyId,
      waitsOn: (predecessors.get(t.id) ?? []).filter((id) => {
        const p = byId.get(id);
        return isCommitment(p) && p.status !== 'done';
      }),
      waitedOnBy: kept ? [] : stillWaiting.map((s) => s.id),
      due,
      dueSource: dueSource ?? 'plan',
      otherDue: dueSource === 'deadline' ? (deadlinesOf({ deadline: t.deadline, altDeadline: t.altDeadline ? { date: t.altDeadline, source: null } : null })[1]?.date ?? null) : null,
      inProgressSince: dueOn === null ? (t.inProgressSince ?? null) : null,
      start: t.start,
      finish: t.finish,
      kept,
      doneOn: kept ? (t.doneOn ?? null) : null,
      ...(delivered ? { delivered } : {}),
      overdue,
      lateBy: overdue ? daysLate : landsLateBy,
      waitsToStart,
      heldUp,
      reasons,
      blockedBy: null,
      heldUpBy: [],
      waitsFor: [],
      nextSteps: [],
      downstream: 0,
      critical: t.critical,
      slack: t.totalSlack,
      percentComplete: t.percentComplete,
      notes: t.notes,
    });
  }

  // Downstream counts and blocked chains.
  const index = new Map(list.map((c) => [c.taskId, c]));
  for (const c of list) c.downstream = downstreamOf(index, c.taskId).length;
  for (const root of chainRoots(list)) {
    for (const id of downstreamOf(index, root.taskId)) index.get(id)!.blockedBy ??= root.taskId;
  }
  // What holds up a commitment is named, every piece of it, so the manager chases the right people and
  // the commitment's own owners are not blamed.
  const pieces = new Map(work.map((t) => [t.id, t]));
  const troubled = (id: string) => {
    const c = index.get(id);
    const t = trouble.get(id);
    return c ? isLateOrAtRisk(c) : !!t && (t.late || t.landsLateBy > 0 || t.heldUp || t.behind);
  };
  const waitedFor = (ids: readonly string[]): WaitedFor[] =>
    ids
      .map((id) => pieces.get(id))
      .filter((t): t is CommitmentTaskInput => t !== undefined)
      .sort((a, b) => a.row - b.row)
      .map((t) => ({ taskId: t.id, name: t.name, owners: [...t.assignees], ...(trouble.get(t.id)!.delivered ? { delivered: trouble.get(t.id)!.delivered! } : {}) }));
  for (const c of list) {
    if (!c.waitsToStart) continue;
    c.waitsFor = waitedFor(pieces.get(c.taskId)!.waitingOn);
    c.nextSteps = waitedFor(nextStepsTo(c.taskId, pieces));
    if (!c.heldUp) continue;
    const before = heldBackBy(c.taskId, pieces).filter(troubled);
    c.heldUpBy = before
      .filter((id) => !heldBackBy(id, pieces).some(troubled))
      .map((id) => pieces.get(id)!)
      .sort((a, b) => a.row - b.row)
      .map((t) => ({ taskId: t.id, name: t.name, owners: [...t.assignees], daysLate: trouble.get(t.id)!.daysLate }));
  }
  return list;
}

/**
 * Whether what holds a row up is the reader's own earlier work: they own both, and nobody owns the
 * earlier piece who does not own the row. It is then told as "Waits for your own ...", never as somebody
 * holding them up.
 */
export const isOwnCause = (cause: Pick<HeldUpBy, 'owners'>, owners: readonly string[], me: string | null): boolean => me !== null && cause.owners.includes(me) && hasSameOwners(cause, owners);

/** Everyone who owns the earlier work also owns the work that waits for it, so nobody else holds it up. */
export const hasSameOwners = (cause: Pick<HeldUpBy, 'owners'>, owners: readonly string[]): boolean => cause.owners.length > 0 && cause.owners.every((id) => owners.includes(id));

/** A link between two rows of a client's or vendor's page, as `app.my_party_links` answers it. */
export interface PartyLink {
  predecessorId: string;
  successorId: string;
  /** The earlier row keeps the later one from starting. */
  holds: boolean;
  /** Something late that is not on their page keeps the earlier row itself from starting. */
  lateBehind: boolean;
}

/** What a row of a client's or vendor's page waits for, in what they may read of it. */
export interface PartyWait {
  /** It cannot start until earlier work is done, so it is never told as late. */
  waitsToStart: boolean;
  /** The rows of their own page that hold it up, by name: the late ones nothing earlier explains, or with none late, the rows it waits for. */
  heldUpBy: { taskId: string; name: string; daysLate: number }[];
  /** Something else before it is late: "the project team", never which, whose or how many. */
  forProjectTeam: boolean;
}

/** `heldUpBy` for a client's or vendor's page, from its own rows and the links between them alone. */
export function partyWaitOf(taskId: string, rows: ReadonlyMap<string, { name: string; due: string | null; kept: boolean; delivered?: boolean }>, links: readonly PartyLink[], today: string): PartyWait {
  // A row that has been delivered waits for nothing before it.
  const into = (id: string) => (rows.get(id)?.delivered ? [] : links.filter((l) => l.holds && l.successorId === id));
  const behind = (id: string) => {
    const seen = new Set<string>();
    const queue = into(id).map((l) => l.predecessorId);
    while (queue.length > 0) {
      const next = queue.shift()!;
      if (seen.has(next) || next === id) continue;
      seen.add(next);
      queue.push(...into(next).map((l) => l.predecessorId));
    }
    return [...seen];
  };
  const lateBy = (id: string) => {
    const r = rows.get(id);
    return r && !r.kept && !r.delivered && r.due !== null && r.due < today ? calendarDaysBetween(r.due, today) : 0;
  };
  const direct = into(taskId);
  if (direct.length === 0) return { waitsToStart: false, heldUpBy: [], forProjectTeam: false };
  const forProjectTeam = direct.some((l) => l.lateBehind);
  const explained = (id: string) => behind(id).some((b) => lateBy(b) > 0) || links.some((l) => l.holds && l.predecessorId === id && l.lateBehind);
  const late = behind(taskId).filter((id) => lateBy(id) > 0 && !explained(id));
  const named = late.length > 0 || forProjectTeam ? late : direct.map((l) => l.predecessorId);
  const byDue = (a: string, b: string) => (rows.get(a)!.due ?? '9999-12-31').localeCompare(rows.get(b)!.due ?? '9999-12-31') || rows.get(a)!.name.localeCompare(rows.get(b)!.name);
  return { waitsToStart: true, heldUpBy: named.sort(byDue).map((id) => ({ taskId: id, name: rows.get(id)!.name, daysLate: lateBy(id) })), forProjectTeam };
}

/** Most serious first: by the first reason's rank, then how much waits on it, then the soonest due. */
export function byRisk(a: Pick<Commitment, 'reasons' | 'downstream' | 'due' | 'row'>, b: Pick<Commitment, 'reasons' | 'downstream' | 'due' | 'row'>): number {
  const rank = (c: Pick<Commitment, 'reasons'>) => (c.reasons.length > 0 ? RISK_REASONS.indexOf(c.reasons[0]!) : RISK_REASONS.length);
  return rank(a) - rank(b) || b.downstream - a.downstream || a.due.localeCompare(b.due) || a.row - b.row;
}

/** Unfinished commitments that wait on this one, directly or further on. */
function downstreamOf(index: ReadonlyMap<string, Commitment>, from: string): string[] {
  const seen = new Set<string>();
  const queue = [...(index.get(from)?.waitedOnBy ?? [])];
  while (queue.length > 0) {
    const id = queue.shift()!;
    if (seen.has(id) || id === from) continue;
    seen.add(id);
    queue.push(...(index.get(id)?.waitedOnBy ?? []));
  }
  return [...seen];
}

/** Commitments late or at risk that nothing earlier explains: nothing they wait on, directly or further back, is late or at risk. */
function chainRoots(list: readonly Commitment[]): Commitment[] {
  const index = new Map(list.map((c) => [c.taskId, c]));
  const inTrouble = list.filter(isLateOrAtRisk);
  const explained = new Set(inTrouble.flatMap((c) => downstreamOf(index, c.taskId)));
  return inTrouble.filter((c) => !explained.has(c.taskId)).sort(byRisk);
}

export interface Chain {
  /** The commitment at the root, then the path of commitments that wait on it. */
  steps: string[];
  /** Unfinished commitments further on than the path shows. */
  more: number;
  /** Everything that waits on the root. */
  downstream: number;
}

const MAX_STEPS = 6;

/** The path of what waits on a commitment, itself first: the critical path before the rest, then the least slack. */
function pathFrom(index: ReadonlyMap<string, Commitment>, start: Commitment): string[] {
  const steps = [start.taskId];
  let at = start;
  while (steps.length < MAX_STEPS) {
    const options = at.waitedOnBy.map((id) => index.get(id)!).filter((c) => !steps.includes(c.taskId));
    if (options.length === 0) break;
    options.sort((a, b) => Number(b.critical) - Number(a.critical) || a.slack - b.slack || a.finish.localeCompare(b.finish) || a.row - b.row);
    at = options[0]!;
    steps.push(at.taskId);
  }
  return steps;
}

/** Blocked chains: each root late or at risk with something waiting on it, following the critical path first, then the least slack. */
export function blockedChains(list: readonly Commitment[]): Chain[] {
  const index = new Map(list.map((c) => [c.taskId, c]));
  return chainRoots(list)
    .filter((root) => root.waitedOnBy.length > 0)
    .map((root) => {
      const steps = pathFrom(index, root);
      return { steps, more: Math.max(0, root.downstream - (steps.length - 1)), downstream: root.downstream };
    })
    .sort((a, b) => b.downstream - a.downstream);
}

/**
 * Blocked chains that meet, as one (UX-56). Two late commitments that feed the same path tell one
 * story: both roots are named on top, each with the steps that lead from it to where the paths
 * meet, then the shared path once. A chain that meets no other stays as it is.
 */
export interface MergedChain {
  /** Where it is held up: each root late or at risk, then the steps from it to the shared path. */
  roots: { taskId: string; via: string[] }[];
  /** The path the roots hold up, shown once. */
  steps: string[];
  /** Unfinished commitments further on than the card shows. */
  more: number;
  /** Everything that waits on any of the roots, each counted once. */
  downstream: number;
}

export function mergeChains(chains: readonly Chain[], list: readonly Commitment[]): MergedChain[] {
  const index = new Map(list.map((c) => [c.taskId, c]));
  const groups: { roots: { taskId: string; via: string[] }[]; steps: string[] }[] = [];
  for (const chain of chains) {
    const [root, ...path] = chain.steps;
    if (!root) continue;
    let joined = false;
    for (const group of groups) {
      const k = path.findIndex((id) => group.steps.includes(id));
      if (k < 0) continue;
      // Where the paths meet: the group's steps before it lead only from the roots already there.
      const j = group.steps.indexOf(path[k]!);
      const lead = group.steps.slice(0, j);
      for (const r of group.roots) r.via = [...r.via, ...lead];
      group.steps = group.steps.slice(j);
      // The newcomer's path may run on further than the group's.
      const tail = path.slice(k);
      if (tail.length > group.steps.length && tail.slice(0, group.steps.length).every((id, i) => id === group.steps[i])) group.steps = tail;
      group.roots.push({ taskId: root, via: path.slice(0, k) });
      joined = true;
      break;
    }
    if (!joined) groups.push({ roots: [{ taskId: root, via: [] }], steps: path });
  }
  return groups
    .map((group) => {
      const waiting = new Set(group.roots.flatMap((r) => downstreamOf(index, r.taskId)));
      // A root can itself wait on another root, so the roots count as shown too.
      const shown = new Set([...group.roots.flatMap((r) => [r.taskId, ...r.via]), ...group.steps].filter((id) => waiting.has(id)));
      return { roots: group.roots, steps: group.steps, more: Math.max(0, waiting.size - shown.size), downstream: waiting.size };
    })
    .sort((a, b) => b.downstream - a.downstream);
}

/** The chain a commitment is in, read from it in each direction. */
export interface ChainAround {
  /** What it waits on: each piece that holds it up, then the steps from that piece to this one. A step two of them share is shown once. */
  before: { taskId: string; via: string[] }[];
  /** What waits on it, in the order a blocked chain follows. */
  after: string[];
  /** Unfinished commitments further on than `after` shows. */
  more: number;
}

/** The steps between two commitments, by the shortest way from the earlier one to the later. */
function stepsBetween(index: ReadonlyMap<string, Commitment>, from: string, to: string): string[] {
  const cameFrom = new Map<string, string>();
  const queue = [from];
  while (queue.length > 0 && !cameFrom.has(to)) {
    const id = queue.shift()!;
    for (const next of index.get(id)?.waitedOnBy ?? []) {
      if (next === from || cameFrom.has(next)) continue;
      cameFrom.set(next, id);
      queue.push(next);
    }
  }
  const steps: string[] = [];
  for (let id = cameFrom.get(to); id !== undefined && id !== from; id = cameFrom.get(id)) steps.unshift(id);
  return steps;
}

/** For one commitment's own page: what it waits on and what waits on it, each empty for work that nothing late or at risk touches. */
export function chainAround(list: readonly Commitment[], taskId: string): ChainAround {
  const index = new Map(list.map((c) => [c.taskId, c]));
  const c = index.get(taskId);
  if (!c || c.kept || !(isLateOrAtRisk(c) || c.blockedBy)) return { before: [], after: [], more: 0 };
  const causes = chainRoots(list)
    .filter((root) => downstreamOf(index, root.taskId).includes(taskId))
    .sort((a, b) => a.row - b.row)
    .map((root) => root.taskId);
  const shown = new Set(causes);
  const before = causes.map((id) => {
    const via = stepsBetween(index, id, taskId).filter((x) => !shown.has(x));
    via.forEach((x) => shown.add(x));
    return { taskId: id, via };
  });
  const after = pathFrom(index, c).slice(1);
  return { before, after, more: Math.max(0, c.downstream - after.length) };
}

// ---------------------------------------------------------------------------------------------
// One person's view: What matters now, and the map of who waits on whom
// ---------------------------------------------------------------------------------------------

export interface WhatMattersNow {
  /** The most urgent open commitment, or null when there is none. */
  next: string | null;
  /** Open commitments, the most urgent first. */
  mine: string[];
  /** Commitments others wait on or on the critical path: the ones to do first. */
  focus: string[];
  /** Who waits on this person, and for what. */
  waitingOnMe: { personId: string; taskIds: string[] }[];
  /** Other people's unfinished commitments this person waits for, the soonest due first. */
  iWaitOn: string[];
}

/** Someone other than `me` waits on it through a link, or a party outside the team is owed it. */
export const othersWaitOn = (c: Pick<Commitment, 'waitingSource' | 'waiting' | 'owedToPartyId'>, me: string): boolean => (c.waitingSource === 'linked' && c.waiting.some((p) => p !== me)) || c.owedToPartyId !== null;

function urgency(a: Commitment, b: Commitment, me: string): number {
  const othersWait = (c: Commitment) => othersWaitOn(c, me);
  return (
    Number(!!a.delivered) - Number(!!b.delivered) ||
    Number(b.overdue) - Number(a.overdue) ||
    Number(b.reasons.length > 0) - Number(a.reasons.length > 0) ||
    Number(othersWait(b) || b.critical) - Number(othersWait(a) || a.critical) ||
    a.due.localeCompare(b.due) ||
    a.row - b.row
  );
}

export function whatMattersNow(list: readonly Commitment[], personId: string): WhatMattersNow {
  const index = new Map(list.map((c) => [c.taskId, c]));
  const mine = list.filter((c) => !c.kept && c.owners.some((o) => o.personId === personId)).sort((a, b) => urgency(a, b, personId));
  // What they delivered asks nothing more of them: it stays in their list, last, and is never the thing to do.
  const toDo = mine.filter((c) => !c.delivered);
  const waiting = new Map<string, string[]>();
  for (const c of toDo) if (c.waitingSource === 'linked') for (const p of c.waiting) if (p !== personId) waiting.set(p, [...(waiting.get(p) ?? []), c.taskId]);
  const upstream = new Set<string>();
  for (const c of mine) for (const id of c.waitsOn) if (!index.get(id)?.owners.some((o) => o.personId === personId)) upstream.add(id);
  return {
    next: toDo[0]?.taskId ?? null,
    mine: mine.map((c) => c.taskId),
    focus: toDo.filter((c) => c.critical || othersWaitOn(c, personId)).slice(0, 3).map((c) => c.taskId),
    waitingOnMe: [...waiting.entries()].map(([p, taskIds]) => ({ personId: p, taskIds })).sort((a, b) => b.taskIds.length - a.taskIds.length),
    iWaitOn: [...upstream].map((id) => index.get(id)!).sort((a, b) => a.due.localeCompare(b.due) || a.row - b.row).map((c) => c.taskId),
  };
}

/** Why an owner's word on a commitment is wanted today, the most pressing first. */
export const CHECK_IN_REASONS = ['overdue', 'low', 'soon', 'waited_on', 'quiet'] as const;
export type CheckInReason = (typeof CHECK_IN_REASONS)[number];

/** A commitment due within this many days asks for a word now. */
export const CHECK_IN_SOON_DAYS = 28;
/** An answer at least this many days old asks for a fresh one. */
export const CHECK_IN_AGE_DAYS = 14;

/**
 * Whether an owner's check-in on a commitment is wanted today, and why: it is late, they said it
 * is at risk or will miss, it is due within four weeks, someone else waits on it now, or their last
 * answer is two weeks old. Anything else can wait under "Later commitments", where it can still be
 * answered, so the daily check-in asks only what needs a word now. Null for a commitment they do
 * not own, one already kept, one delivered, which waits for its party, or one held up: nothing is
 * asked of its owner until it can start.
 *
 * In a linked plan almost everything has someone further along it, so waiting counts only for work
 * that can move now: under way, or with nothing unfinished before it. Work months off that cannot
 * start yet, like hypercare after go-live, waits under "Later" until it is due or someone's wait
 * really rests on it.
 */
export function checkInReason(c: Commitment, personId: string, today: string): CheckInReason | null {
  const owner = c.owners.find((o) => o.personId === personId);
  if (!owner || c.kept || c.delivered || c.heldUp) return null;
  if (c.overdue) return 'overdue';
  if (owner.confidence === 'at_risk' || owner.confidence === 'will_miss') return 'low';
  if (calendarDaysBetween(today, c.due) <= CHECK_IN_SOON_DAYS) return 'soon';
  if (othersWaitOn(c, personId) && (c.waitsOn.length === 0 || c.percentComplete > 0)) return 'waited_on';
  if (owner.checkedOn && calendarDaysBetween(owner.checkedOn, today) >= CHECK_IN_AGE_DAYS) return 'quiet';
  return null;
}

export interface PersonLinks {
  personId: string;
  /** Open commitments they own. */
  owes: string[];
  /** People who wait on them. */
  waitedOnBy: string[];
  /** People they wait on. */
  waitsOn: string[];
  /** Their late commitments. */
  late: number;
  /** Their open commitments at risk, the late ones apart. */
  atRisk: number;
}

/** Who waits on whom, person by person. Only people with an open commitment or someone waiting on them appear. */
export function peopleLinks(list: readonly Commitment[]): PersonLinks[] {
  const index = new Map(list.map((c) => [c.taskId, c]));
  const people = new Map<string, { owes: Set<string>; waitedOnBy: Set<string>; waitsOn: Set<string>; late: number; atRisk: number }>();
  const get = (id: string) => {
    let p = people.get(id);
    if (!p) people.set(id, (p = { owes: new Set(), waitedOnBy: new Set(), waitsOn: new Set(), late: 0, atRisk: 0 }));
    return p;
  };
  for (const c of list) {
    if (c.kept) continue;
    for (const o of c.owners) {
      const p = get(o.personId);
      p.owes.add(c.taskId);
      if (c.overdue) p.late += 1;
      if (isAtRisk(c)) p.atRisk += 1;
      // Who waits on what was delivered waits for its party, not for the person who delivered it.
      if (c.waitingSource === 'linked' && !c.delivered) for (const w of c.waiting) if (w !== o.personId) p.waitedOnBy.add(w);
      for (const id of c.waitsOn) for (const up of index.get(id)?.delivered ? [] : (index.get(id)?.owners ?? [])) if (up.personId !== o.personId) p.waitsOn.add(up.personId);
    }
    if (c.waitingSource !== 'linked' || c.delivered) continue;
    for (const w of c.waiting) {
      const p = get(w);
      for (const o of c.owners) if (o.personId !== w) p.waitsOn.add(o.personId);
    }
  }
  return [...people.entries()].map(([personId, p]) => ({
    personId,
    owes: [...p.owes],
    waitedOnBy: [...p.waitedOnBy],
    waitsOn: [...p.waitsOn],
    late: p.late,
    atRisk: p.atRisk,
  }));
}
