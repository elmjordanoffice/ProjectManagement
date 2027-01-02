/**
 * What needs a person, counted once (docs/ui/house-style.md section 8). A matter is one thing that needs
 * them, however many records it touches: two late tasks on one path are one matter, and so is one
 * approval that a question, an issue, a dependency and a risk all rest on (`joinQuestions`).
 *
 * `managerMatters` and `mattersOf` give a project's matters in the page's order: what holds other work
 * up, what waits on another company, what our side has to plan or decide, and what to look back on. The
 * list's length is the number, wherever it shows: the page, the sidebar, the rail, the phone's tab and
 * All my projects. Talking to someone is no matter, and neither is a private review or what has no
 * answer yet: they are shown, and never counted.
 */
import { blockedChains, canBeAsked, lateOrder, mergeChains, type Commitment, type Confidence, type MeetingWith } from './commitments';
import type { DayOff } from './dayOff';
import type { ChangePart } from './decisions';
import { calendarDaysBetween } from './workCalendar';
import type { DecisionOption, RaidKind } from './registers';
import type { Stage } from './path';
import type { SprintCard, SprintDay } from './sprintMoments';
import {
  sprintMomentKey,
  waitingRows,
  type SponsorAskedBack,
  type SponsorQuestion,
  type TodayCommitment,
  type TodayCounts,
  type TodayDelivery,
  type TodayDigest,
  type TodayGiven,
  type TodayMoments,
  type TodayMoveUnfinished,
  type TodayPack,
  type TodayToSign,
  type TodayValueDue,
  type WaitingRow,
  type WaitingRowKind,
} from './today';
import { addCalendarDays } from './workCalendar';

/** The kinds, in the page's order: one's own and what one is asked first, for those who manage nothing. */
export const MATTER_KINDS = [
  'own', 'asked', 'decide', 'answer', 'pack', 'sign', 'given',
  'chain', 'late', 'will_miss', 'unassigned',
  'questions', 'delivery', 'sponsor', 'asked_back', 'exceptions',
  'facts', 'request', 'carry', 'decision', 'entry', 'past_contract', 'unlinked', 'replan', 'sprint', 'value', 'accepted',
  'look_back',
] as const;
export type MatterKind = (typeof MATTER_KINDS)[number];

/** A day has passed on it, or it only waits to be done. */
export type MatterState = 'late' | 'open';

interface MatterBase<K extends MatterKind> {
  kind: K;
  /** The same matter keeps its key from day to day, so its stone can leave with it. */
  key: string;
  state: MatterState;
  /** The day it was due, or is needed; null for what can be done any day. Orders matters across projects. */
  on: string | null;
  /**
   * What it is made of: its tasks, its questions, the day one of them passed. "Not this week" puts these off and
   * not the matter's name, so it comes back as soon as anything is added to it (`matterLeft`).
   */
  parts: string[];
}

/**
 * Someone who has to do something, by name and never by id: a matter also shows in All my projects, where
 * nothing may join one person's records on two projects (docs/one-today.md section 7).
 */
export interface MatterPerson {
  name: string;
  side: 'internal' | 'client' | 'vendor' | 'other';
}

/** A commitment inside a matter. */
export interface MatterTask {
  taskId: string;
  name: string;
  /** A milestone is a date of the contract, and in Arabic its lateness has a form of its own. */
  milestone: boolean;
  due: string;
  /** The contract's second date for it while neither is settled: `due`, the earlier, is then never said alone. */
  otherDue: string | null;
  /** The contract's own day for it, where that is a day off and `due` the last working day before it. There only for whoever may read the clause. */
  off?: DayOff;
  daysLate: number;
  percent: number;
  owners: MatterPerson[];
  /** Those of them the app can ask, by name (`canBeAsked`). Where there are none, it is asked in person. */
  reached: string[];
  /** When it was asked about, while the ask stands. */
  askedOn: string | null;
  /** The day its owner gives for it, once they have given one that has not passed. */
  expectedOn: string | null;
  /** Nobody has given a day for it, and nobody has been asked. */
  needsDay: boolean;
}

/** Who can answer a question: the party, and the person of it who can be written to. */
export interface QuestionFor {
  partyId: string;
  partyName: string;
  side: 'client' | 'vendor';
  person: { name: string; hasAccount: boolean } | null;
}

/** A quote a question stands on, with where it is read. */
export interface QuestionQuote {
  passageId: string;
  documentId: string;
  documentTitle: string;
  language: 'en' | 'ar';
  clause: string | null;
  quote: string;
}

/** One question to another company, with every record that rests on it. */
export interface OpenQuestion {
  key: string;
  question: { id: string; version: number; text: string; why: string; /** What was said of it last, where that left it open: that there is no answer yet, or an answer that was opened again. */ said: { words: string; by: string | null; on: string | null } | null } | null;
  findings: { id: string; version: number; title: string; explanation: string }[];
  entries: { id: string; kind: 'dependency' | 'risk' | 'issue'; label: string | null; title: string; version: number; dueOn: string | null; owner: string | null; hasOwner: boolean }[];
  /** The ways to fail of the latest rehearsal that rest on it. */
  ways: { id: string; title: string }[];
  /** The tasks that wait for its answer. */
  taskIds: string[];
  /** The soonest day a dependency of it is needed by. */
  neededBy: string | null;
  quotes: QuestionQuote[];
  /** Its answers, where code can word them from its own quotes: two dates, two rhythms. */
  options: DecisionOption[] | null;
  /** The work the contract dates twice, when those two dates are this question's two answers: answering it settles the date in the Schedule too. */
  dated: { taskId: string; version: number; dates: { on: string; source: string | null }[] } | null;
  /** The decision open on it, when a manager has opened one. */
  decisionId: string | null;
}

export type Matter =
  /** Late work that others wait on: every late piece of one path, and how much waits behind it. */
  | (MatterBase<'chain'> & { tasks: MatterTask[]; holds: number; next: { taskId: string; name: string }[] })
  /** Late work that can move and that nothing waits on. */
  | (MatterBase<'late'> & { tasks: MatterTask[] })
  /**
   * An owner says it will miss its day, which has not come yet: who said so last, and on which day, and how many commitments wait
   * for it. Once a decision has answered that, it is no matter.
   */
  | (MatterBase<'will_miss'> & { tasks: MatterTask[]; said: { name: string; on: string } | null; decisionId: string | null; holds: number })
  /** Work that is to be done by now and that nobody has, all of it together. */
  | (MatterBase<'unassigned'> & { work: WorkWithNobody[] })
  | (MatterBase<'questions'> & { for: QuestionFor | null; questions: OpenQuestion[] })
  /** A delivery whose review ended without an answer. */
  | (MatterBase<'delivery'> & { delivery: UnansweredDelivery })
  /** A decision the sponsor was asked for, past its day. */
  | (MatterBase<'sponsor'> & { decision: DecisionToMake })
  /** What the sponsor asked before answering a decision, and nobody has answered. */
  | (MatterBase<'asked_back'> & { decision: DecisionToMake; asked: SponsorAskedBack })
  /** A handover accepted with exceptions, until somebody makes work of them. */
  | (MatterBase<'exceptions'> & { pack: PackExceptions })
  | (MatterBase<'facts'> & { count: number })
  | (MatterBase<'request'> & { request: RequestToCheck })
  /** A change that both sides signed, with what the project hasn't taken from it yet. */
  | (MatterBase<'carry'> & { change: ChangeToCarry })
  | (MatterBase<'decision'> & { decision: DecisionToMake })
  /** A risk, an issue or a dependency past its day. */
  | (MatterBase<'entry'> & { entry: EntryPastItsDay })
  /** Milestones that the plan itself puts after the contract's date for them, while that date has still to come, all of them together. */
  | (MatterBase<'past_contract'> & { milestones: MilestonePastContract[] })
  /** Milestones of the contract that no work in the plan leads to yet, all of them together (docs/reports-and-sponsor.md section 6.3). */
  | (MatterBase<'unlinked'> & { milestones: MilestoneWithoutWork[] })
  /** Unfinished work still planned before today. */
  | (MatterBase<'replan'> & { replan: Replan })
  | (MatterBase<'sprint'> & { card: SprintCard; sprint: number | null })
  | (MatterBase<'value'> & { value: TodayValueDue })
  /** A milestone its party has accepted, which nobody has marked met in the Schedule yet: that stays the managers' own to edit. */
  | (MatterBase<'accepted'> & { milestone: AcceptedMilestone })
  | (MatterBase<'look_back'> & { decision: DecisionToLookBackOn })
  /** One's own commitment, late and able to move; `askedBy` when the project manager has asked about it. */
  | (MatterBase<'own'> & { commitment: TodayCommitment; askedBy: string | null; askedOn: string | null })
  /** Asked about one's own commitment, which is not late. */
  | (MatterBase<'asked'> & { taskId: string; taskName: string; askedBy: string; askedOn: string })
  /** A question the project manager put to the sponsor. */
  | (MatterBase<'decide'> & { ask: SponsorQuestion })
  /** A delivery that waits for the client's answer. */
  | (MatterBase<'answer'> & { delivery: TodayDelivery })
  /** A closure pack that waits for the answer of the reader's own party. */
  | (MatterBase<'pack'> & { pack: TodayPack })
  /** A change request that waits for the signature of the reader's own party. */
  | (MatterBase<'sign'> & { paper: TodayToSign })
  /** A report or a payment request that was given to the reader, until they have opened it. */
  | (MatterBase<'given'> & { paper: TodayGiven });

export interface UnansweredDelivery { id: string; taskId: string; taskName: string; round: number; deliveredOn: string; reviewDue: string | null }
export interface DecisionToMake { decisionId: string; question: string; decideBy: string | null }
/** What a party accepted a closure pack with, in its own words. */
export interface PackExceptions { packId: string; party: string; words: string; acceptedOn: string }
export interface RequestToCheck { changeId: string; title: string; assessBy: string | null }
/** A signed change, and the parts of it that are neither done nor set aside. */
export interface ChangeToCarry { changeId: string; title: string; signedOn: string | null; parts: ChangePart[] }
export interface EntryPastItsDay { entryId: string; kind: 'dependency' | 'risk' | 'issue'; label: string | null; title: string; dueOn: string }
/** What the contract says of a milestone that nothing leads to: its date, and the second while two are open, or its own day where that is a day off. */
export interface MilestoneWithoutWork { taskId: string; name: string; due: string; otherDue: string | null; off?: DayOff; source: string | null; goLive: boolean }
/** What the contract says of a milestone, and the later day the plan has for it. */
export interface MilestonePastContract { taskId: string; name: string; due: string; otherDue: string | null; off?: DayOff; planned: string; daysAfter: number }
/** A piece of work that nobody has, and how it stands. */
export interface WorkWithNobody {
  taskId: string;
  name: string;
  /** The day the plan starts it. */
  start: string;
  begun: boolean;
  /** Something before it still keeps it from starting. */
  waits: boolean;
  daysLate: number;
  /** Who had it and is no longer on the project, by name: it is theirs by name until somebody else has it. Left out where nobody had it. */
  had?: string[];
}
export interface AcceptedMilestone {
  taskId: string;
  name: string;
  /** The day it was accepted, or counts as accepted from under the contract (`deemed`). */
  acceptedOn: string;
  deemed: boolean;
  version: number;
  /** What the Schedule still says of it, which is there again once the mark is taken back. */
  recorded: { status: 'not_started' | 'in_progress'; percent: number };
}
export interface DecisionToLookBackOn { decisionId: string; question: string; lookBackOn: string; decidedOn: string | null }
/** Moving unfinished work to after today, with the first day of the week it is offered in, so "not this week" is over with the week. */
export interface Replan extends TodayMoveUnfinished { week: string }

export interface ManagerSources {
  /** The project manager; a co-manager is not given what is theirs alone: unanswered deliveries, signed changes to carry out and decisions to make. */
  pm: boolean;
  today: string;
  /** Facts of the reading that nobody has checked, and which reading they are from. */
  factsToCheck: number;
  reading: string | null;
  commitments: readonly Commitment[];
  /** `here`: still on the project. Whoever has left it is asked for nothing. */
  people: ReadonlyMap<string, { name: string; side: MatterPerson['side']; account: boolean; here: boolean }>;
  /** The late commitments asked about, while the ask stands. */
  asked: ReadonlyMap<string, { on: string }>;
  slips: readonly { id: string; taskId: string | null; raisedOn: string; open: boolean }[];
  questions: readonly OpenQuestion[];
  /** Who can answer the questions the contract leaves open: the client. */
  questionsFor: QuestionFor | null;
  deliveries: readonly UnansweredDelivery[];
  /** What the sponsor was asked, each with what they asked back and nobody has answered. */
  sponsorAsks: readonly (DecisionToMake & { askedBack: SponsorAskedBack | null })[];
  exceptions: readonly PackExceptions[];
  requests: readonly RequestToCheck[];
  /** The signed changes that have something left. */
  toCarry: readonly ChangeToCarry[];
  decisions: readonly DecisionToMake[];
  entries: readonly EntryPastItsDay[];
  /** `withNobody` of the plan. */
  unassigned: readonly WorkWithNobody[];
  /** `pastTheContract` of the plan. */
  pastContract: readonly MilestonePastContract[];
  /** The contract's milestones that no work leads to, in the order they are due. */
  unlinked: readonly MilestoneWithoutWork[];
  replan: Replan | null;
  sprint: TodayMoments | null;
  due: readonly TodayValueDue[];
  accepted: readonly AcceptedMilestone[];
  lookBacks: readonly DecisionToLookBackOn[];
}

/** What the plan says of a piece of it, as far as this goes. */
interface PlanPiece {
  id: string;
  name: string;
  summary: boolean;
  milestone: boolean;
  inSprints: boolean;
  sprintDated: boolean;
  status: 'not_started' | 'in_progress' | 'done';
  percentComplete: number;
  delivered?: object | null;
  start: string;
  due: string | null;
  late: boolean;
  waiting: boolean;
  assignees: readonly { personId: string }[];
  /** The contract's own dates for it. */
  deadlines: readonly unknown[];
  /** A milestone of the contract that no work leads to: a matter of its own. */
  unlinked: boolean;
}

/**
 * Open work that nobody has and that somebody is to be given. A milestone is no work to begin, so it is that only once its contract's
 * date has passed. An item of a sprint is left out: the Sprint page says which of them nobody has, and gives them.
 */
export const needsSomebody = (t: Omit<PlanPiece, 'id' | 'name' | 'start' | 'due' | 'percentComplete' | 'waiting'>): boolean =>
  !t.summary && (!t.milestone || (t.late && t.deadlines.length > 0 && !t.unlinked)) && !t.inSprints && !t.sprintDated && t.status !== 'done' && !t.delivered && t.assignees.length === 0;

/**
 * Of that work (`needsSomebody`), what starts today, or should have by now, or is under way: what is late first, the longest late before
 * the rest, and then the soonest planned.
 *
 * Work whose people have all left the project needs somebody as well, whatever it is: no one else would say that it waits.
 */
export function withNobody(tasks: readonly PlanPiece[], people: readonly { id: string; name: string; onProject: boolean }[], today: string): WorkWithNobody[] {
  const gone = new Map(people.filter((p) => !p.onProject).map((p) => [p.id, p.name]));
  const hadBy = (t: PlanPiece) => t.assignees.flatMap((a) => gone.get(a.personId) ?? []);
  const left = (t: PlanPiece) => !t.summary && t.status !== 'done' && !t.delivered && (!t.milestone || (t.late && !t.unlinked)) && t.assignees.length > 0 && t.assignees.every((a) => gone.has(a.personId));
  return tasks
    .filter((t) => needsSomebody(t) || left(t))
    .map((t) => ({
      taskId: t.id,
      name: t.name,
      start: t.start,
      begun: t.status === 'in_progress' || t.percentComplete > 0,
      waits: t.waiting,
      daysLate: t.late && t.due ? calendarDaysBetween(t.due, today) : 0,
      ...(t.assignees.length > 0 ? { had: hadBy(t) } : null),
    }))
    // What is past its contract's date is late, however far ahead the plan has put it.
    .filter((w) => w.start <= today || w.begun || w.daysLate > 0)
    .sort((a, b) => b.daysLate - a.daysLate || a.start.localeCompare(b.start));
}

/** What the plan says of a milestone, as far as this goes. The contract's dates for it, the earlier first. */
interface PlannedMilestone {
  id: string;
  name: string;
  milestone: boolean;
  status: 'not_started' | 'in_progress' | 'done';
  delivered?: object | null;
  finish: string;
  deadlines: readonly { date: string }[];
  off?: DayOff | null;
  unlinked: boolean;
}

/**
 * The milestones that the plan, with everything in it going as planned, reaches after the contract's date for them, the soonest due
 * first. Only while that date has still to come: once it has passed the work is late, which is another matter. Work that is late now
 * isn't counted either, since the plan keeps its days until somebody moves it.
 */
export function pastTheContract(tasks: readonly PlannedMilestone[], today: string): MilestonePastContract[] {
  return tasks
    .flatMap(({ id, name, milestone, status, delivered, finish, deadlines: [due, other], off, unlinked }) =>
      milestone && !unlinked && status !== 'done' && !delivered && due && due.date >= today && finish > due.date
        ? [{ taskId: id, name, due: due.date, otherDue: other?.date ?? null, ...(off ? { off } : {}), planned: finish, daysAfter: calendarDaysBetween(due.date, finish) }]
        : [],
    )
    .sort((a, b) => a.due.localeCompare(b.due));
}

const earliest = (days: readonly (string | null)[]): string | null => days.filter((d): d is string => d !== null).sort()[0] ?? null;
const stateOn = (on: string | null, today: string): MatterState => (on !== null && on < today ? 'late' : 'open');

/** A part of a matter. One whose day has passed since it was put off is another part, so its matter comes back. */
const part = (id: string, state: MatterState = 'open'): string => (state === 'late' ? `${id}:late` : id);
const oneOf = (key: string, state: MatterState) => ({ key, state, parts: [part(key, state)] });

/** Whether the person has put off everything the matter is made of. The matters of every role are left by this one rule. */
export const matterLeft = (matter: Pick<Matter, 'parts'>, putOff: ReadonlySet<string>): boolean => matter.parts.every((p) => putOff.has(p));

/** A sprint's cards and a value due, which every role that has them is given the same way. */
function momentMatters(moments: TodayMoments | null): Matter[] {
  return (moments?.cards ?? []).map((card) => ({ kind: 'sprint', ...oneOf(sprintMomentKey(card, moments?.sprint ?? null), 'open'), on: 'on' in card ? card.on : null, card, sprint: moments?.sprint ?? null }));
}
const valueMatters = (due: readonly TodayValueDue[]): Matter[] => due.map((value) => ({ kind: 'value', ...oneOf(`value:${value.benefitId}`, 'open'), on: value.since, value }));

/** What waits only to be read: it comes after what asks something of them. */
const givenMatters = (given: readonly TodayGiven[]): Matter[] => given.map((paper) => ({ kind: 'given', ...oneOf(`given:${paper.id}`, 'open'), on: null, paper }));

/** The matters of someone who manages the project. */
export function managerMatters(s: ManagerSources): Matter[] {
  const byId = new Map(s.commitments.map((c) => [c.taskId, c]));
  const taskOf = (c: Commitment): MatterTask => {
    const asked = s.asked.get(c.taskId) ?? null;
    const expectedOn = c.expectedOn !== null && c.expectedOn >= s.today ? c.expectedOn : null;
    const owners = c.owners.flatMap((o) => s.people.get(o.personId) ?? []);
    return {
      taskId: c.taskId,
      name: c.name,
      milestone: c.milestone,
      due: c.due,
      otherDue: c.otherDue,
      ...(c.off ? { off: c.off } : {}),
      daysLate: c.overdue ? calendarDaysBetween(c.due, s.today) : 0,
      percent: c.percentComplete,
      owners: owners.map(({ name, side }) => ({ name, side })),
      reached: owners.filter((p) => canBeAsked({ ours: p.side === 'internal', account: p.account })).map((p) => p.name),
      askedOn: asked?.on ?? null,
      expectedOn,
      needsDay: c.overdue && !c.heldUp && expectedOn === null && !asked,
    };
  };
  const out: Matter[] = [];
  // What belongs to people who have left is asked of nobody: it is counted among the work that needs somebody.
  const has = (c: Commitment) => c.owners.some((o) => s.people.get(o.personId)?.here ?? true);

  const inOrder = lateOrder(s.commitments);
  const byPath = (a: MatterTask, b: MatterTask) => inOrder(a.taskId, b.taskId);

  // Late work that others wait on: one matter a path, while a late piece of it has no day and nobody has been asked for one.
  const inChain = new Set<string>();
  for (const chain of mergeChains(blockedChains(s.commitments), s.commitments)) {
    const late = chain.roots.map((r) => byId.get(r.taskId)!).filter((c) => c.overdue && has(c));
    if (late.length === 0) continue;
    for (const c of late) inChain.add(c.taskId);
    // On one path the latest first, since how late each is stands beside it.
    const tasks = late.map(taskOf).sort(byPath);
    if (!tasks.some((t) => t.needsDay)) continue;
    out.push({
      // Named for the work that has been late longest, which is on no other path.
      kind: 'chain', key: `chain:${tasks.findLast((t) => t.daysLate === tasks[0]!.daysLate)!.taskId}`, state: 'late', on: earliest(tasks.map((t) => t.due)), parts: tasks.map((t) => part(`chain:${t.taskId}`)),
      tasks, holds: chain.downstream, next: chain.steps.map((id) => ({ taskId: id, name: byId.get(id)!.name })),
    });
  }
  const late = s.commitments.filter((c) => c.overdue && has(c) && !inChain.has(c.taskId)).map(taskOf).filter((t) => t.needsDay);
  if (late.length > 0) out.push({ kind: 'late', key: 'late', state: 'late', on: earliest(late.map((t) => t.due)), parts: late.map((t) => part(`late:${t.taskId}`)), tasks: late.sort(byPath) });
  for (const c of s.commitments) {
    if (c.kept || c.overdue || c.confidence !== 'will_miss' || !has(c)) continue;
    const slips = s.slips.filter((d) => d.taskId === c.taskId);
    const open = slips.find((d) => d.open);
    const miss = c.owners.flatMap((o) => (o.confidence === 'will_miss' && o.checkedOn !== null ? [{ of: s.people.get(o.personId), on: o.checkedOn }] : [])).sort((a, b) => b.on.localeCompare(a.on))[0];
    // What was said before a slip was raised is what it answered. Said again since, it opens another (composeSlips).
    if (!open && miss && slips.some((d) => d.raisedOn >= miss.on)) continue;
    out.push({ kind: 'will_miss', ...oneOf(`will_miss:${c.taskId}`, 'open'), on: c.due, tasks: [taskOf(c)], said: miss?.of ? { name: miss.of.name, on: miss.on } : null, decisionId: open?.id ?? null, holds: c.downstream });
  }
  // Late work is asked about above, which takes somebody to ask. Where nobody has it, it is counted here.
  if (s.unassigned.length > 0) {
    const longest = Math.max(...s.unassigned.map((w) => w.daysLate));
    out.push({
      kind: 'unassigned', key: 'unassigned', state: longest > 0 ? 'late' : 'open', on: addCalendarDays(s.today, -longest),
      parts: s.unassigned.map((w) => part(`unassigned:${w.taskId}`, w.daysLate > 0 ? 'late' : 'open')), work: [...s.unassigned],
    });
  }

  // What another company has to answer. No question is asked from facts nobody has checked: checking them is the matter then.
  const asks = s.factsToCheck > 0 ? [] : s.questions;
  if (asks.length > 0) {
    const on = earliest(asks.map((q) => q.neededBy));
    out.push({ kind: 'questions', key: `questions:${s.questionsFor?.partyId ?? ''}`, state: stateOn(on, s.today), on, parts: asks.map((q) => part(q.key, stateOn(q.neededBy, s.today))), for: s.questionsFor, questions: [...asks] });
  }
  if (s.pm) for (const d of s.deliveries) out.push({ kind: 'delivery', ...oneOf(`delivery:${d.id}`, 'late'), on: d.reviewDue, delivery: d });
  for (const { askedBack, ...d } of s.sponsorAsks) {
    // The sponsor who asks back waits for us: there is nothing to remind them of.
    if (askedBack) out.push({ kind: 'asked_back', ...oneOf(`asked_back:${askedBack.commentId}`, stateOn(d.decideBy, s.today)), on: d.decideBy, decision: d, asked: askedBack });
    else if (d.decideBy !== null && d.decideBy < s.today) out.push({ kind: 'sponsor', ...oneOf(`sponsor:${d.decisionId}`, 'late'), on: d.decideBy, decision: d });
  }

  for (const pack of s.exceptions) out.push({ kind: 'exceptions', ...oneOf(`exceptions:${pack.packId}`, 'open'), on: null, pack });

  // What our side has to check, decide or plan again.
  if (s.factsToCheck > 0) out.push({ kind: 'facts', key: 'facts', state: 'open', on: null, parts: [part(`facts:${s.reading ?? ''}`)], count: s.factsToCheck });
  for (const r of s.requests) out.push({ kind: 'request', ...oneOf(`request:${r.changeId}`, stateOn(r.assessBy, s.today)), on: r.assessBy, request: r });
  // The dates and the fee of the contract, and what a change adds to the work, are the project manager's own to change.
  if (s.pm) for (const c of s.toCarry) out.push({ kind: 'carry', key: `carry:${c.changeId}`, state: 'open', on: null, parts: c.parts.map((p) => part(`carry:${c.changeId}:${p}`)), change: c });
  const held = new Set(asks.flatMap((q) => [...q.entries.map((e) => e.id), ...(q.decisionId ? [q.decisionId] : [])]));
  if (s.pm) {
    for (const d of s.decisions) if (!held.has(d.decisionId)) out.push({ kind: 'decision', ...oneOf(`decision:${d.decisionId}`, stateOn(d.decideBy, s.today)), on: d.decideBy, decision: d });
  }
  for (const e of s.entries) if (!held.has(e.entryId)) out.push({ kind: 'entry', ...oneOf(`entry:${e.entryId}`, 'late'), on: e.dueOn, entry: e });
  if (s.pastContract.length > 0) {
    out.push({ kind: 'past_contract', key: 'past_contract', state: 'open', on: null, parts: s.pastContract.map((m) => part(`past_contract:${m.taskId}`)), milestones: [...s.pastContract] });
  }
  // One that is late and somebody's is asked about above, and is counted once. Where nobody has it, it stays here.
  const owned = (id: string) => { const c = byId.get(id); return !!c && has(c); };
  const milestones = s.unlinked.filter((m) => m.due >= s.today || !owned(m.taskId));
  if (milestones.length > 0) {
    const on = earliest(milestones.map((m) => m.due));
    const state = stateOn(on, s.today);
    out.push({ kind: 'unlinked', key: 'unlinked', state, on: state === 'late' ? on : null, parts: milestones.map((m) => part(`unlinked:${m.taskId}`, stateOn(m.due, s.today))), milestones });
  }
  if (s.replan) out.push({ kind: 'replan', ...oneOf(`replan:${s.replan.week}`, 'open'), on: null, replan: s.replan });
  for (const m of [...momentMatters(s.sprint), ...valueMatters(s.due)]) out.push(m);
  for (const milestone of s.accepted) out.push({ kind: 'accepted', ...oneOf(`accepted:${milestone.taskId}`, 'open'), on: null, milestone });

  for (const d of s.lookBacks) out.push({ kind: 'look_back', ...oneOf(`look_back:${d.decisionId}`, 'open'), on: d.lookBackOn, decision: d });
  return out;
}

/** One's own commitments that need a word: late and able to move, joined with the ask about the same one, then what was asked about and is not late. */
function ownMatters(own: readonly TodayCommitment[], asks: TodayDigest['wordAsks']): Matter[] {
  const askOf = (taskId: string) => asks.find((a) => a.taskId === taskId) ?? null;
  const mine = own.filter((c) => !c.heldUp && !c.checkedToday);
  const shown = new Set(mine.map((c) => c.taskId));
  const asked = (ask: { taskId: string; askedOn: string }) => part(`asked:${ask.taskId}:${ask.askedOn}`);
  return [
    ...mine.map((commitment): Matter => {
      const ask = askOf(commitment.taskId);
      const one = oneOf(`own:${commitment.taskId}`, commitment.overdue ? 'late' : 'open');
      return { kind: 'own', ...one, parts: [...one.parts, ...(ask ? [asked(ask)] : [])], on: commitment.due, commitment, askedBy: ask?.askedBy ?? null, askedOn: ask?.askedOn ?? null };
    }),
    ...asks.filter((a) => !shown.has(a.taskId)).map((a): Matter => ({ kind: 'asked', key: `own:${a.taskId}`, state: 'open', on: a.askedOn, parts: [asked(a)], taskId: a.taskId, taskName: a.taskName, askedBy: a.askedBy, askedOn: a.askedOn })),
  ];
}

/**
 * The matters of anyone but the managers, from what their own Today is given: a team member's own work,
 * a client's or vendor's side of the project, the sponsor's questions. A manager's need more than a
 * digest holds, and come from `managerMatters`.
 */
export function mattersOf(d: Pick<TodayDigest, 'role' | 'today' | 'own' | 'wordAsks' | 'moments' | 'due' | 'guest' | 'packs' | 'toSign' | 'given' | 'asks'>): Matter[] {
  switch (d.role) {
    case 'manager':
    case 'co_manager':
      throw new Error('A manager’s matters are composed by managerMatters');
    case 'team':
      return [...ownMatters(d.own, d.wordAsks), ...givenMatters(d.given), ...momentMatters(d.moments), ...valueMatters(d.due)];
    case 'client_rep':
    case 'vendor_rep': {
      const answers = (d.guest?.deliveries ?? []).map((delivery): Matter => ({ kind: 'answer', ...oneOf(`answer:${delivery.id}`, stateOn(delivery.reviewDue, d.today)), on: delivery.reviewDue, delivery }));
      const packs = d.packs.map((pack): Matter => ({ kind: 'pack', ...oneOf(`pack:${pack.id}`, stateOn(pack.answerBy, d.today)), on: pack.answerBy, pack }));
      const toSign = d.toSign.map((paper): Matter => ({ kind: 'sign', ...oneOf(`sign:${paper.id}`, 'open'), on: null, paper }));
      return [...answers, ...packs, ...toSign, ...ownMatters((d.guest?.owes ?? []).filter((c) => c.overdue), d.wordAsks), ...givenMatters(d.given), ...momentMatters(d.moments), ...valueMatters(d.due)];
    }
    case 'sponsor':
      return [
        ...d.asks.map((ask): Matter => {
          const one = oneOf(`decide:${ask.id}`, ask.late ? 'late' : 'open');
          // A reminder is asked anew.
          return { kind: 'decide', ...one, parts: [...one.parts, ...(ask.remindedOn ? [part(`reminded:${ask.id}:${ask.remindedOn}`)] : [])], on: ask.decideBy, ask };
        }),
        ...givenMatters(d.given),
        ...valueMatters(d.due),
      ];
    case 'observer':
      return [];
  }
}

/** The matters of several projects as one list: the late first, then what its owner says will miss its date, then by the day each is needed, then what can be done any day. Matters that tie keep their project's order. */
export function acrossMatters(projects: readonly { projectId: string; matters: readonly Matter[] }[]): { projectId: string; matter: Matter }[] {
  const rank = (m: Matter) => (m.state === 'late' ? 0 : m.kind === 'will_miss' ? 1 : m.on !== null ? 2 : 3);
  return projects
    .flatMap((p) => p.matters.map((matter) => ({ projectId: p.projectId, matter })))
    .sort((a, b) => rank(a.matter) - rank(b.matter) || (a.matter.on ?? '').localeCompare(b.matter.on ?? ''));
}

// ---------------------------------------------------------------------------------------------
// When you have time
// ---------------------------------------------------------------------------------------------

/** Undated work: shown with its number, and never one of the things that need the person. */
export type LaterRow = Omit<WaitingRow, 'kind'> & {
  kind: WaitingRowKind | 'stage' | 'gaps' | 'lessons' | 'rehearse' | 'approach';
  /** The stage that can start, now that nothing in the one before it is missing. */
  stage?: Stage;
};

/** The rows of "Waiting for your decision" with no day on them. The rest are matters. */
const LATER: readonly WaitingRowKind[] = ['secondOpinion', 'review', 'approve', 'dates', 'documents', 'payment', 'sum', 'drafts'];

/**
 * "When you have time", for the managers. While facts wait to be checked, the reading's issues and
 * questions wait here too: they are asked once the facts they rest on are checked.
 */
export function laterRows(counts: TodayCounts, more: { gaps: number; lessons: number; rehearse: boolean; approach: boolean; stage: Stage | null }): LaterRow[] {
  const facts = (counts.reading?.proposed ?? 0) > 0;
  const rows: LaterRow[] = waitingRows(counts).filter((r) => LATER.includes(r.kind) || (facts && (r.kind === 'issues' || r.kind === 'questions')));
  const add = (kind: 'gaps' | 'lessons' | 'rehearse' | 'approach', count: number) => {
    if (count > 0) rows.push({ key: kind, kind, count });
  };
  if (more.stage) rows.push({ key: 'stage', kind: 'stage', count: 1, stage: more.stage });
  add('approach', more.approach ? 1 : 0);
  add('gaps', more.gaps);
  add('lessons', more.lessons);
  add('rehearse', more.rehearse ? 1 : 0);
  return rows;
}

// ---------------------------------------------------------------------------------------------
// Coming up
// ---------------------------------------------------------------------------------------------

/** How far ahead "Coming up" looks. */
export const COMING_UP_DAYS = 14;

/** What falls on a day, for the managers: everything the project holds with a date in the next two weeks. */
export type ComingUp =
  /** `other`: the contract's second date for it; `off`: its own day, where that is a day off. `confidence` is null while no owner has checked in on it; `waits` while the work before it isn't done. */
  | { kind: 'commitment'; on: string; other: string | null; off?: DayOff; taskId: string; name: string; milestone: boolean; owners: MatterPerson[]; confidence: Confidence | null; waits: boolean }
  | { kind: 'decision'; on: string; decisionId: string; question: string; withSponsor: boolean }
  /** The day a dependency is needed by, an assumption verified by, or a risk or an issue looked at again. */
  | { kind: 'entry'; on: string; entryId: string; entryKind: RaidKind; label: string | null; title: string }
  | { kind: 'contract'; on: string; off?: DayOff; label: string; clause: string | null; ruleId: string | null; factId: string | null }
  | { kind: 'review'; on: string; deliveryId: string; taskId: string; taskName: string }
  | { kind: 'meeting'; on: string; briefId: string; with: MeetingWith; partyName: string | null; title: string | null }
  | { kind: 'look_back'; on: string; decisionId: string; question: string }
  /** The day the status rule foresees the status getting worse. */
  | { kind: 'status'; on: string; status: 'on_track' | 'at_risk' | 'off_track' }
  | SprintDay;

/** What a matter on the page already says with its day. */
function saidBy(matters: readonly Matter[]): { tasks: Set<string>; records: Set<string> } {
  const tasks = new Set<string>();
  const records = new Set<string>();
  for (const m of matters) {
    if ('tasks' in m) for (const t of m.tasks) tasks.add(t.taskId);
    if (m.kind === 'questions') for (const q of m.questions) for (const e of q.entries) records.add(e.id);
    if (m.kind === 'decision' || m.kind === 'sponsor' || m.kind === 'asked_back' || m.kind === 'look_back') records.add(m.decision.decisionId);
    if (m.kind === 'delivery') records.add(m.delivery.id);
    if (m.kind === 'sprint' && (m.card.kind === 'plan_sprint' || m.card.kind === 'start_sprint')) records.add(`start:${m.card.number}`);
    if (m.kind === 'sprint' && m.card.kind === 'review_and_retrospective') records.add(`review:${m.card.number}`);
  }
  return { tasks, records };
}

/**
 * Coming up: every dated thing from today for two weeks, the soonest first, but what a matter on the page
 * already says with its day. With fewer than two in the two weeks, the next three dates, however far.
 * A release planned for the day its milestone falls on is said once, as the milestone, unless something of it isn't done.
 */
export function comingUpDays(rows: readonly ComingUp[], matters: readonly Matter[], today: string): ComingUp[] {
  const said = saidBy(matters);
  const until = addCalendarDays(today, COMING_UP_DAYS);
  const recordOf = (r: ComingUp): string | null => ('entryId' in r ? r.entryId : 'decisionId' in r ? r.decisionId : 'deliveryId' in r ? r.deliveryId : r.kind === 'sprint' ? `${r.moment}:${r.number}` : null);
  const milestones = new Set(rows.flatMap((r) => (r.kind === 'commitment' ? [`${r.taskId}:${r.on}`] : [])));
  const ahead = rows
    .filter((r) => r.on >= today && !(r.kind === 'commitment' && said.tasks.has(r.taskId)) && !said.records.has(recordOf(r) ?? '') && !(r.kind === 'release' && !r.undone && milestones.has(`${r.milestoneId}:${r.on}`)))
    .map((r, i) => ({ r, i }))
    .sort((a, b) => a.r.on.localeCompare(b.r.on) || a.i - b.i)
    .map(({ r }) => r);
  const soon = ahead.filter((r) => r.on <= until);
  return soon.length >= 2 ? soon : ahead.slice(0, 3);
}
