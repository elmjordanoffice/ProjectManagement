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
import { blockedChains, mergeChains, type Commitment, type MeetingWith } from './commitments';
import { calendarDaysBetween } from './forecast';
import type { DecisionOption } from './registers';
import type { SprintCard } from './sprintMoments';
import { sprintMomentKey, type SponsorQuestion, type TodayCommitment, type TodayDelivery, type TodayDigest, type TodayMoments, type TodayMoveUnfinished, type TodayValueDue } from './today';

/** The kinds, in the page's order: one's own and what one is asked first, for those who manage nothing. */
export const MATTER_KINDS = [
  'own', 'asked', 'decide', 'answer',
  'chain', 'late', 'will_miss',
  'questions', 'delivery', 'sponsor',
  'facts', 'request', 'decision', 'entry', 'replan', 'sprint', 'value',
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
}

/** Someone who has to do something, as the managers read them. */
export interface MatterPerson {
  id: string;
  name: string;
  side: 'internal' | 'client' | 'vendor' | 'other';
}

/** A commitment inside a matter. */
export interface MatterTask {
  taskId: string;
  name: string;
  due: string;
  daysLate: number;
  percent: number;
  owners: MatterPerson[];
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
  person: { id: string; name: string; hasAccount: boolean } | null;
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
  question: { id: string; version: number; text: string; why: string } | null;
  findings: { id: string; version: number; title: string; explanation: string }[];
  entries: { id: string; kind: 'dependency' | 'risk' | 'issue'; label: string | null; title: string; version: number; dueOn: string | null; owner: string | null; hasOwner: boolean }[];
  /** The rehearsal's signs that rest on it. */
  signIds: string[];
  /** The tasks that wait for its answer. */
  taskIds: string[];
  /** The soonest day a dependency of it is needed by. */
  neededBy: string | null;
  quotes: QuestionQuote[];
  /** Its answers, where code can word them from its own quotes: two dates, two rhythms. */
  options: DecisionOption[] | null;
  /** The decision open on it, when a manager has opened one. */
  decisionId: string | null;
}

export type Matter =
  /** Late work that others wait on: every late piece of one path, and how much waits behind it. */
  | (MatterBase<'chain'> & { tasks: MatterTask[]; holds: number; next: { taskId: string; name: string }[] })
  /** Late work that can move and that nothing waits on. */
  | (MatterBase<'late'> & { tasks: MatterTask[] })
  /** An owner says it will miss its day, which has not come yet. */
  | (MatterBase<'will_miss'> & { tasks: MatterTask[]; decisionId: string | null })
  | (MatterBase<'questions'> & { for: QuestionFor | null; questions: OpenQuestion[] })
  /** A delivery whose review ended without an answer. */
  | (MatterBase<'delivery'> & { delivery: UnansweredDelivery })
  /** A decision the sponsor was asked for, past its day. */
  | (MatterBase<'sponsor'> & { decision: DecisionToMake })
  | (MatterBase<'facts'> & { count: number })
  | (MatterBase<'request'> & { request: RequestToCheck })
  | (MatterBase<'decision'> & { decision: DecisionToMake })
  /** A risk, an issue or a dependency past its day. */
  | (MatterBase<'entry'> & { entry: EntryPastItsDay })
  /** Unfinished work still planned before today. */
  | (MatterBase<'replan'> & { replan: Replan })
  | (MatterBase<'sprint'> & { card: SprintCard; sprint: number | null })
  | (MatterBase<'value'> & { value: TodayValueDue })
  | (MatterBase<'look_back'> & { decision: DecisionToLookBackOn })
  /** One's own commitment, late and able to move; `askedBy` when the project manager has asked about it. */
  | (MatterBase<'own'> & { commitment: TodayCommitment; askedBy: string | null; askedOn: string | null })
  /** Asked about one's own commitment, which is not late. */
  | (MatterBase<'asked'> & { taskId: string; taskName: string; askedBy: string; askedOn: string })
  /** A question the project manager put to the sponsor. */
  | (MatterBase<'decide'> & { ask: SponsorQuestion })
  /** A delivery that waits for the client's answer. */
  | (MatterBase<'answer'> & { delivery: TodayDelivery });

export interface UnansweredDelivery { id: string; taskId: string; taskName: string; round: number; deliveredOn: string; reviewDue: string | null }
export interface DecisionToMake { decisionId: string; question: string; decideBy: string | null }
export interface RequestToCheck { changeId: string; title: string; assessBy: string | null }
export interface EntryPastItsDay { entryId: string; kind: 'dependency' | 'risk' | 'issue'; label: string | null; title: string; dueOn: string }
export interface DecisionToLookBackOn { decisionId: string; question: string; lookBackOn: string; decidedOn: string | null }
/** Moving unfinished work to after today, with the first day of the week it is offered in, so "not this week" is over with the week. */
export interface Replan extends TodayMoveUnfinished { week: string }

export interface ManagerSources {
  /** The project manager; a co-manager is not given what is theirs alone: unanswered deliveries and decisions to make. */
  pm: boolean;
  today: string;
  /** Facts of the reading that nobody has checked. */
  factsToCheck: number;
  commitments: readonly Commitment[];
  people: ReadonlyMap<string, { name: string; side: MatterPerson['side'] }>;
  /** The late commitments asked about, while the ask stands. */
  asked: ReadonlyMap<string, { on: string }>;
  slips: readonly { id: string; taskId: string | null }[];
  questions: readonly OpenQuestion[];
  /** Who can answer the questions the contract leaves open: the client. */
  questionsFor: QuestionFor | null;
  deliveries: readonly UnansweredDelivery[];
  sponsorAsks: readonly DecisionToMake[];
  requests: readonly RequestToCheck[];
  decisions: readonly DecisionToMake[];
  entries: readonly EntryPastItsDay[];
  replan: Replan | null;
  sprint: TodayMoments | null;
  due: readonly TodayValueDue[];
  lookBacks: readonly DecisionToLookBackOn[];
  /** The keys the person has put off, until their day comes. */
  left: ReadonlySet<string>;
}

const earliest = (days: readonly (string | null)[]): string | null => days.filter((d): d is string => d !== null).sort()[0] ?? null;
const stateOn = (on: string | null, today: string): MatterState => (on !== null && on < today ? 'late' : 'open');

/** A sprint's cards and a value due, which every role that has them is given the same way. */
function momentMatters(moments: TodayMoments | null): Matter[] {
  return (moments?.cards ?? []).map((card) => ({ kind: 'sprint', key: sprintMomentKey(card, moments?.sprint ?? null), state: 'open', on: 'on' in card ? card.on : null, card, sprint: moments?.sprint ?? null }));
}
const valueMatters = (due: readonly TodayValueDue[]): Matter[] => due.map((value) => ({ kind: 'value', key: `value:${value.benefitId}`, state: 'open', on: value.since, value }));

/** The matters of someone who manages the project. */
export function managerMatters(s: ManagerSources): Matter[] {
  const byId = new Map(s.commitments.map((c) => [c.taskId, c]));
  const taskOf = (c: Commitment): MatterTask => {
    const asked = s.asked.get(c.taskId) ?? null;
    const expectedOn = c.expectedOn !== null && c.expectedOn >= s.today ? c.expectedOn : null;
    return {
      taskId: c.taskId,
      name: c.name,
      due: c.due,
      daysLate: c.overdue ? calendarDaysBetween(c.due, s.today) : 0,
      percent: c.percentComplete,
      owners: c.owners.flatMap((o) => {
        const p = s.people.get(o.personId);
        return p ? [{ id: o.personId, name: p.name, side: p.side }] : [];
      }),
      askedOn: asked?.on ?? null,
      expectedOn,
      needsDay: c.overdue && !c.heldUp && expectedOn === null && !asked,
    };
  };
  const out: Matter[] = [];
  const put = (m: Matter) => {
    if (!s.left.has(m.key)) out.push(m);
  };

  // Late work that others wait on: one matter a path, while a late piece of it has no day and nobody has been asked for one.
  const inChain = new Set<string>();
  for (const chain of mergeChains(blockedChains(s.commitments), s.commitments)) {
    const late = chain.roots.map((r) => byId.get(r.taskId)!).filter((c) => c.overdue);
    if (late.length === 0) continue;
    for (const c of late) inChain.add(c.taskId);
    const tasks = late.map(taskOf).sort((a, b) => a.daysLate - b.daysLate || a.name.localeCompare(b.name));
    if (!tasks.some((t) => t.needsDay)) continue;
    put({
      kind: 'chain', key: `chain:${tasks.map((t) => t.taskId).sort().join('+')}`, state: 'late', on: earliest(tasks.map((t) => t.due)),
      tasks, holds: chain.downstream, next: chain.steps.map((id) => ({ taskId: id, name: byId.get(id)!.name })),
    });
  }
  const late = s.commitments.filter((c) => c.overdue && !inChain.has(c.taskId)).map(taskOf).filter((t) => t.needsDay);
  if (late.length > 0) put({ kind: 'late', key: 'late', state: 'late', on: earliest(late.map((t) => t.due)), tasks: late.sort((a, b) => a.due.localeCompare(b.due) || a.name.localeCompare(b.name)) });
  for (const c of s.commitments) {
    if (c.kept || c.overdue || c.confidence !== 'will_miss') continue;
    put({ kind: 'will_miss', key: `will_miss:${c.taskId}`, state: 'open', on: c.due, tasks: [taskOf(c)], decisionId: s.slips.find((d) => d.taskId === c.taskId)?.id ?? null });
  }

  // What another company has to answer. No question is asked from facts nobody has checked: checking them is the matter then.
  const asks = s.factsToCheck > 0 ? [] : s.questions;
  if (asks.length > 0) {
    const on = earliest(asks.map((q) => q.neededBy));
    put({ kind: 'questions', key: `questions:${s.questionsFor?.partyId ?? ''}`, state: stateOn(on, s.today), on, for: s.questionsFor, questions: [...asks] });
  }
  if (s.pm) for (const d of s.deliveries) put({ kind: 'delivery', key: `delivery:${d.id}`, state: 'late', on: d.reviewDue, delivery: d });
  for (const d of s.sponsorAsks) {
    if (d.decideBy !== null && d.decideBy < s.today) put({ kind: 'sponsor', key: `sponsor:${d.decisionId}`, state: 'late', on: d.decideBy, decision: d });
  }

  // What our side has to check, decide or plan again.
  if (s.factsToCheck > 0) put({ kind: 'facts', key: 'facts', state: 'open', on: null, count: s.factsToCheck });
  for (const r of s.requests) put({ kind: 'request', key: `request:${r.changeId}`, state: stateOn(r.assessBy, s.today), on: r.assessBy, request: r });
  const held = new Set(asks.flatMap((q) => [...q.entries.map((e) => e.id), ...(q.decisionId ? [q.decisionId] : [])]));
  if (s.pm) {
    for (const d of s.decisions) if (!held.has(d.decisionId)) put({ kind: 'decision', key: `decision:${d.decisionId}`, state: stateOn(d.decideBy, s.today), on: d.decideBy, decision: d });
  }
  for (const e of s.entries) if (!held.has(e.entryId)) put({ kind: 'entry', key: `entry:${e.entryId}`, state: 'late', on: e.dueOn, entry: e });
  if (s.replan) put({ kind: 'replan', key: `replan:${s.replan.week}`, state: 'open', on: null, replan: s.replan });
  for (const m of [...momentMatters(s.sprint), ...valueMatters(s.due)]) put(m);

  for (const d of s.lookBacks) put({ kind: 'look_back', key: `look_back:${d.decisionId}`, state: 'open', on: d.lookBackOn, decision: d });
  return out;
}

/** One's own commitments that need a word: late and able to move, joined with the ask about the same one, then what was asked about and is not late. */
function ownMatters(own: readonly TodayCommitment[], asks: TodayDigest['wordAsks']): Matter[] {
  const askOf = (taskId: string) => asks.find((a) => a.taskId === taskId) ?? null;
  const mine = own.filter((c) => !c.heldUp && !c.checkedToday);
  const shown = new Set(mine.map((c) => c.taskId));
  return [
    ...mine.map((commitment): Matter => {
      const ask = askOf(commitment.taskId);
      return { kind: 'own', key: `own:${commitment.taskId}`, state: commitment.overdue ? 'late' : 'open', on: commitment.due, commitment, askedBy: ask?.askedBy ?? null, askedOn: ask?.askedOn ?? null };
    }),
    ...asks.filter((a) => !shown.has(a.taskId)).map((a): Matter => ({ kind: 'asked', key: `own:${a.taskId}`, state: 'open', on: a.askedOn, taskId: a.taskId, taskName: a.taskName, askedBy: a.askedBy, askedOn: a.askedOn })),
  ];
}

/**
 * The matters of anyone but the managers, from what their own Today is given: a team member's own work,
 * a client's or vendor's side of the project, the sponsor's questions. A manager's need more than a
 * digest holds, and come from `managerMatters`.
 */
export function mattersOf(d: TodayDigest): Matter[] {
  switch (d.role) {
    case 'manager':
    case 'co_manager':
      throw new Error('A manager’s matters are composed by managerMatters');
    case 'team':
      return [...ownMatters(d.own, d.wordAsks), ...momentMatters(d.moments), ...valueMatters(d.due)];
    case 'client_rep':
    case 'vendor_rep': {
      const answers = (d.guest?.deliveries ?? []).map((delivery): Matter => ({ kind: 'answer', key: `answer:${delivery.id}`, state: stateOn(delivery.reviewDue, d.today), on: delivery.reviewDue, delivery }));
      return [...answers, ...ownMatters((d.guest?.owes ?? []).filter((c) => c.overdue), d.wordAsks), ...momentMatters(d.moments), ...valueMatters(d.due)];
    }
    case 'sponsor':
      return [...d.asks.map((ask): Matter => ({ kind: 'decide', key: `decide:${ask.id}`, state: ask.late ? 'late' : 'open', on: ask.decideBy, ask })), ...valueMatters(d.due)];
    case 'observer':
      return [];
  }
}

/** The matters of several projects as one list: the late first, then by the day each is needed, then what can be done any day. Matters that tie keep their project's order. */
export function acrossMatters(projects: readonly { projectId: string; matters: readonly Matter[] }[]): { projectId: string; matter: Matter }[] {
  const rank = (m: Matter) => (m.state === 'late' ? 0 : m.on !== null ? 1 : 2);
  return projects
    .flatMap((p) => p.matters.map((matter) => ({ projectId: p.projectId, matter })))
    .sort((a, b) => rank(a.matter) - rank(b.matter) || (a.matter.on ?? '').localeCompare(b.matter.on ?? ''));
}

// ---------------------------------------------------------------------------------------------
// Coming up
// ---------------------------------------------------------------------------------------------

/** How far ahead "Coming up" looks. */
export const COMING_UP_DAYS = 14;

/** What falls on a day, for the managers: everything the project holds with a date in the next two weeks. */
export type ComingUp =
  | { kind: 'commitment'; on: string; taskId: string; name: string; milestone: boolean; owners: MatterPerson[]; waits: boolean }
  | { kind: 'decision'; on: string; decisionId: string; question: string; withSponsor: boolean }
  | { kind: 'dependency'; on: string; entryId: string; label: string | null; title: string }
  | { kind: 'contract'; on: string; label: string; clause: string | null; ruleId: string | null; factId: string | null }
  | { kind: 'review'; on: string; deliveryId: string; taskId: string; taskName: string }
  | { kind: 'meeting'; on: string; briefId: string; with: MeetingWith; partyName: string | null; title: string | null }
  | { kind: 'look_back'; on: string; decisionId: string; question: string }
  /** The day the status rule foresees the status getting worse. */
  | { kind: 'status'; on: string; status: 'on_track' | 'at_risk' | 'off_track' };

/** What a matter on the page already says with its day. */
function saidBy(matters: readonly Matter[]): { tasks: Set<string>; records: Set<string> } {
  const tasks = new Set<string>();
  const records = new Set<string>();
  for (const m of matters) {
    if ('tasks' in m) for (const t of m.tasks) tasks.add(t.taskId);
    if (m.kind === 'questions') for (const q of m.questions) for (const e of q.entries) records.add(e.id);
    if (m.kind === 'decision' || m.kind === 'sponsor' || m.kind === 'look_back') records.add(m.decision.decisionId);
    if (m.kind === 'delivery') records.add(m.delivery.id);
  }
  return { tasks, records };
}

/** Coming up: every dated thing from today for two weeks, the soonest first, but what a matter on the page already says with its day. */
export function comingUpDays(rows: readonly ComingUp[], matters: readonly Matter[], today: string): ComingUp[] {
  const said = saidBy(matters);
  const until = new Date(Date.parse(`${today}T00:00:00Z`) + COMING_UP_DAYS * 86_400_000).toISOString().slice(0, 10);
  const recordOf = (r: ComingUp): string | null => ('entryId' in r ? r.entryId : 'decisionId' in r ? r.decisionId : 'deliveryId' in r ? r.deliveryId : null);
  return rows
    .filter((r) => r.on >= today && r.on <= until)
    .filter((r) => !(r.kind === 'commitment' && said.tasks.has(r.taskId)) && !said.records.has(recordOf(r) ?? ''))
    .map((r, i) => ({ r, i }))
    .sort((a, b) => a.r.on.localeCompare(b.r.on) || a.i - b.i)
    .map(({ r }) => r);
}
