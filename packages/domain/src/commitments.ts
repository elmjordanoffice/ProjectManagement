/**
 * Commitments (Phase 2, docs/commitments.md). A commitment is an assigned task of the Project plan
 * seen as a promise: who owes it, who waits on it, by when, and how sure its owners are. These are
 * the words the product, the database and Deputy share.
 */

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

/** Why a commitment is at risk, the most serious first. `waiting` is only ever a step in a chain. */
export const RISK_REASONS = ['overdue', 'will_miss', 'lands_late', 'at_risk', 'behind'] as const;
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
  /** The finish in the saved baseline, if there is one. */
  baselineFinish: string | null;
  percentComplete: number;
  status: 'not_started' | 'in_progress' | 'done';
  progress: TaskProgress;
  critical: boolean;
  totalSlack: number;
  /** Person ids. */
  assignees: string[];
  owedToPartyId: string | null;
  notes: string | null;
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
}

export interface CommitmentOwner {
  personId: string;
  confidence: Confidence | null;
  checkedOn: string | null;
  /** The date this owner last lowered their confidence to at risk or will miss, if their latest says so. */
  raisedOn: string | null;
}

export interface Commitment {
  taskId: string;
  name: string;
  row: number;
  milestone: boolean;
  owners: CommitmentOwner[];
  /** The lowest of the owners' latest check-ins. */
  confidence: Confidence | null;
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
  due: string;
  dueSource: 'deadline' | 'baseline' | 'plan';
  /** The plan's current finish. */
  finish: string;
  kept: boolean;
  overdue: boolean;
  reasons: RiskReason[];
  /** The root of a blocked chain this commitment sits in, if something it waits on is at risk. */
  blockedBy: string | null;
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

/** Links through which a task waits for another to finish or start: the rule My tasks uses. */
const WAITS = new Set(['FS', 'SS']);

export function buildCommitments(input: {
  today: string;
  tasks: readonly CommitmentTaskInput[];
  links: readonly CommitmentLinkInput[];
  checkins: readonly CheckinInput[];
  /** The project manager's person record, who waits on what nobody else does. */
  managerPersonId: string | null;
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

  const list: Commitment[] = [];
  for (const t of input.tasks) {
    if (!isCommitment(t)) continue;
    const kept = t.status === 'done';
    const owners: CommitmentOwner[] = t.assignees.map((personId) => {
      const key = `${t.id}:${personId}`;
      const l = history.get(key)?.at(-1) ?? null;
      return {
        personId,
        confidence: l?.confidence ?? null,
        checkedOn: l?.checkedOn ?? null,
        raisedOn: l && LOW.includes(l.confidence) ? raisedOn(history.get(key) ?? []) : null,
      };
    });
    const confidence = owners.reduce<Confidence | null>((low, o) => lowerConfidence(low, o.confidence), null);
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
    const due = t.deadline ?? t.baselineFinish ?? t.finish;
    const dueSource = t.deadline ? 'deadline' : t.baselineFinish ? 'baseline' : 'plan';
    const overdue = !kept && due < today;
    const reasons: RiskReason[] = [];
    if (!kept) {
      if (overdue) reasons.push('overdue');
      if (owners.some((o) => o.confidence === 'will_miss')) reasons.push('will_miss');
      if (!overdue && t.finish > due) reasons.push('lands_late');
      if (owners.some((o) => o.confidence === 'at_risk')) reasons.push('at_risk');
      if (!overdue && (t.progress === 'behind' || t.progress === 'late')) reasons.push('behind');
    }
    list.push({
      taskId: t.id,
      name: t.name,
      row: t.row,
      milestone: t.milestone,
      owners,
      confidence,
      waiting: [...waitingSet],
      waitingSource,
      owedToPartyId: t.owedToPartyId,
      waitsOn: (predecessors.get(t.id) ?? []).filter((id) => {
        const p = byId.get(id);
        return isCommitment(p) && p.status !== 'done';
      }),
      waitedOnBy: kept ? [] : stillWaiting.map((s) => s.id),
      due,
      dueSource,
      finish: t.finish,
      kept,
      overdue,
      reasons,
      blockedBy: null,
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
  return list;
}

export const isAtRisk = (c: Commitment): boolean => !c.kept && c.reasons.length > 0;

/** Most serious first: by the first reason's rank, then how much waits on it, then the soonest due. */
export function byRisk(a: Commitment, b: Commitment): number {
  const rank = (c: Commitment) => (c.reasons.length > 0 ? RISK_REASONS.indexOf(c.reasons[0]!) : RISK_REASONS.length);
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

/** Commitments at risk that nothing earlier explains: nothing they wait on, directly or further back, is at risk. */
function chainRoots(list: readonly Commitment[]): Commitment[] {
  const index = new Map(list.map((c) => [c.taskId, c]));
  const atRisk = list.filter(isAtRisk);
  const explained = new Set(atRisk.flatMap((c) => downstreamOf(index, c.taskId)));
  return atRisk.filter((c) => !explained.has(c.taskId)).sort(byRisk);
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

/** Blocked chains: each root at risk with something waiting on it, following the critical path first, then the least slack. */
export function blockedChains(list: readonly Commitment[]): Chain[] {
  const index = new Map(list.map((c) => [c.taskId, c]));
  return chainRoots(list)
    .filter((root) => root.waitedOnBy.length > 0)
    .map((root) => {
      const steps = [root.taskId];
      let at = root;
      while (steps.length < MAX_STEPS) {
        const options = at.waitedOnBy.map((id) => index.get(id)!).filter((c) => !steps.includes(c.taskId));
        if (options.length === 0) break;
        options.sort((a, b) => Number(b.critical) - Number(a.critical) || a.slack - b.slack || a.finish.localeCompare(b.finish) || a.row - b.row);
        at = options[0]!;
        steps.push(at.taskId);
      }
      return { steps, more: Math.max(0, root.downstream - (steps.length - 1)), downstream: root.downstream };
    })
    .sort((a, b) => b.downstream - a.downstream);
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
const linkedWait = (c: Commitment, me: string) => (c.waitingSource === 'linked' && c.waiting.some((p) => p !== me)) || c.owedToPartyId !== null;

function urgency(a: Commitment, b: Commitment, me: string): number {
  const othersWait = (c: Commitment) => linkedWait(c, me);
  return (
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
  const waiting = new Map<string, string[]>();
  for (const c of mine) if (c.waitingSource === 'linked') for (const p of c.waiting) if (p !== personId) waiting.set(p, [...(waiting.get(p) ?? []), c.taskId]);
  const upstream = new Set<string>();
  for (const c of mine) for (const id of c.waitsOn) if (!index.get(id)?.owners.some((o) => o.personId === personId)) upstream.add(id);
  return {
    next: mine[0]?.taskId ?? null,
    mine: mine.map((c) => c.taskId),
    focus: mine.filter((c) => c.critical || linkedWait(c, personId)).slice(0, 3).map((c) => c.taskId),
    waitingOnMe: [...waiting.entries()].map(([p, taskIds]) => ({ personId: p, taskIds })).sort((a, b) => b.taskIds.length - a.taskIds.length),
    iWaitOn: [...upstream].map((id) => index.get(id)!).sort((a, b) => a.due.localeCompare(b.due) || a.row - b.row).map((c) => c.taskId),
  };
}

export interface PersonLinks {
  personId: string;
  /** Open commitments they own. */
  owes: string[];
  /** People who wait on them. */
  waitedOnBy: string[];
  /** People they wait on. */
  waitsOn: string[];
  /** Their open commitments at risk. */
  atRisk: number;
}

/** Who waits on whom, person by person. Only people with an open commitment or someone waiting on them appear. */
export function peopleLinks(list: readonly Commitment[]): PersonLinks[] {
  const index = new Map(list.map((c) => [c.taskId, c]));
  const people = new Map<string, { owes: Set<string>; waitedOnBy: Set<string>; waitsOn: Set<string>; atRisk: number }>();
  const get = (id: string) => {
    let p = people.get(id);
    if (!p) people.set(id, (p = { owes: new Set(), waitedOnBy: new Set(), waitsOn: new Set(), atRisk: 0 }));
    return p;
  };
  for (const c of list) {
    if (c.kept) continue;
    for (const o of c.owners) {
      const p = get(o.personId);
      p.owes.add(c.taskId);
      if (isAtRisk(c)) p.atRisk += 1;
      if (c.waitingSource === 'linked') for (const w of c.waiting) if (w !== o.personId) p.waitedOnBy.add(w);
      for (const id of c.waitsOn) for (const up of index.get(id)?.owners ?? []) if (up.personId !== o.personId) p.waitsOn.add(up.personId);
    }
    if (c.waitingSource !== 'linked') continue;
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
    atRisk: p.atRisk,
  }));
}
