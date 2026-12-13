/**
 * Ceremonies without meetings (docs/delivery-and-agile.md section 10; decisions E54 and E55): the
 * stand-up is an answer each person gives on their own Today; the sprint review and the retrospective
 * are records the team keeps. Code composes every count here.
 *
 * - The stand-up's summary counts the answers given and those still to come, and never says who has
 *   not answered (D6): it takes how many are expected as a number, never the people.
 * - The review counts what was done, and the product owner's answers, accepted and returned.
 * - Retrospective notes carry no name for anyone but their author, who sees "Yours" on their own.
 */
import type { ColumnCategory } from './model';

export const STANDUP_LIMITS = { today: 280, stuck: 500 } as const;
export const REVIEW_LIMITS = { feedback: 500, next: 500, returnReason: 500 } as const;
export const RETRO_LIMITS = { note: 300 } as const;

/**
 * Who is asked on a working day of an active sprint: everyone who owns an item in it, done or not,
 * because the whole team plans the day. The server counts them; the summary takes the count alone.
 */
export function standupAsked(items: readonly { ownerIds: readonly string[] }[]): number {
  return new Set(items.flatMap((i) => i.ownerIds)).size;
}

/** An answer as the summary reads it: whose it is, the items it says are stuck, and when it was given. */
export interface StandupAnswer {
  personId: string;
  stuck: readonly { itemId: string; line: string }[];
  /** The line for the day, if any. */
  today: string | null;
  /** Recorded by the team lead or a manager for the person, "as told to" them. */
  recordedBy: string | null;
  at: string;
}

/**
 * - not_running: "The stand-up runs while a sprint is running.";
 * - none_in: no answer yet;
 * - some_in: "{a} of {n} answers are in." and "{m} answers are still to come.";
 * - all_in: "All {n} answers are in."
 */
export type StandupCase = 'not_running' | 'none_in' | 'some_in' | 'all_in';

export interface StandupSummary {
  case: StandupCase;
  /** How many are asked, answered, and still to come: counts, never names. */
  asked: number;
  answered: number;
  toCome: number;
  /** Items said to be stuck today, each counted once. */
  stuck: number;
}

/** The summary of a day's stand-up (section 10.1), from how many are asked and the answers given, all of them from people asked. */
export function standupSummary(asked: number, answers: readonly StandupAnswer[], running: boolean): StandupSummary {
  const answered = new Set(answers.map((a) => a.personId)).size;
  const stuck = new Set(answers.flatMap((a) => a.stuck.map((s) => s.itemId))).size;
  return standupFromCounts({ asked, answered, stuck }, running);
}

/**
 * The summary from the counts `app.standup_summary` gives: how many hold an item in the sprint, how
 * many of them have answered, and how many items are stuck. An answer from someone no longer asked,
 * whose item went to someone else that day, is not counted, as Today's card does not count it.
 */
export function standupFromCounts(counts: { asked: number; answered: number; stuck: number }, running: boolean): StandupSummary {
  const answered = Math.min(counts.answered, counts.asked);
  const toCome = counts.asked - answered;
  const kase: StandupCase = !running ? 'not_running' : answered === 0 ? 'none_in' : toCome === 0 ? 'all_in' : 'some_in';
  return { case: kase, asked: counts.asked, answered, toCome, stuck: counts.stuck };
}

/** The answers as the summary lists them: stuck ones first, then in the order given. */
export function answersInOrder<T extends StandupAnswer>(answers: readonly T[]): T[] {
  return [...answers].sort((a, b) => Number(b.stuck.length > 0) - Number(a.stuck.length > 0) || Date.parse(a.at) - Date.parse(b.at));
}

/** Whether an item's owner said in today's stand-up that something holds it up: the commitment reason "Stuck today" (section 17.2). */
export function stuckToday(itemId: string, answers: readonly Pick<StandupAnswer, 'stuck'>[]): boolean {
  return answers.some((a) => a.stuck.some((s) => s.itemId === itemId));
}

// ---------------------------------------------------------------------------------------------
// The sprint review
// ---------------------------------------------------------------------------------------------

/** The product owner's answer on an item (section 8.2), the latest of its append-only rows; `minutes` evidence is held back until step 3e (`item_acceptance_evidence_3f`). */
export type AcceptanceOutcome = 'accepted' | 'returned';
export const ITEM_ACCEPTANCE_EVIDENCE = ['in_app', 'said_in_review', 'email', 'letter'] as const;
export type ItemAcceptanceEvidence = (typeof ITEM_ACCEPTANCE_EVIDENCE)[number];

export interface ItemAcceptance {
  itemId: string;
  outcome: AcceptanceOutcome;
  reason: string | null;
  evidence: ItemAcceptanceEvidence;
  /** Who recorded it, when a manager recorded a client's answer; null for the product owner's own tap. */
  recordedBy: string | null;
  at: string;
}

/** Each item's latest answer. */
export function latestAnswers(answers: readonly ItemAcceptance[]): Map<string, ItemAcceptance> {
  const out = new Map<string, ItemAcceptance>();
  for (const a of [...answers].sort((x, y) => Date.parse(x.at) - Date.parse(y.at))) out.set(a.itemId, a);
  return out;
}

/**
 * The review's sentence (section 10.2): "Sprint {n}: {done} of {scope} points done; {accepted} items
 * accepted, {returned} returned." With none returned, the last part is left out; with none answered
 * yet, the product owner has not answered yet.
 */
export interface ReviewFigures {
  number: number;
  done: number;
  scope: number;
  accepted: number;
  returned: number;
  /** Done items with no answer yet. */
  unanswered: number;
  case: 'answered' | 'none_answered';
}

export function reviewFigures(number: number, done: number, scope: number, doneItems: readonly string[], answers: readonly ItemAcceptance[]): ReviewFigures {
  const latest = latestAnswers(answers.filter((a) => doneItems.includes(a.itemId)));
  const accepted = [...latest.values()].filter((a) => a.outcome === 'accepted').length;
  const returned = [...latest.values()].filter((a) => a.outcome === 'returned').length;
  return { number, done, scope, accepted, returned, unanswered: doneItems.length - latest.size, case: latest.size === 0 ? 'none_answered' : 'answered' };
}

/** Items waiting for the product owner: done, and neither accepted nor returned since they were last done ("{n} items wait for your acceptance."). */
export function waitingForAcceptance(items: readonly { id: string; category: ColumnCategory; doneAt: string | null }[], answers: readonly ItemAcceptance[]): string[] {
  const latest = latestAnswers(answers);
  return items.filter((i) => i.category === 'done' && !(latest.has(i.id) && i.doneAt !== null && Date.parse(latest.get(i.id)!.at) >= Date.parse(i.doneAt))).map((i) => i.id);
}

// ---------------------------------------------------------------------------------------------
// The retrospective
// ---------------------------------------------------------------------------------------------

export const RETRO_LISTS = ['helped', 'held_back', 'try'] as const;
export type RetroList = (typeof RETRO_LISTS)[number];

/** A note as the database keeps it; the author is read only to mark the reader's own. */
export interface RetroNote {
  id: string;
  list: RetroList;
  text: string;
  /** What it became: a task in the next sprint, or a draft lesson. */
  became: { kind: 'task' | 'lesson'; id: string } | null;
}

/** A note as anyone reads it: no author, and "Yours" on the reader's own. */
export interface RetroNoteView extends RetroNote {
  yours: boolean;
}

/**
 * The retrospective as a reader sees it (section 10.3): each note without its author, marked "Yours"
 * when the reader wrote it, as `app.my_retro_notes` tells the server; the counts read as counts,
 * never as a score.
 */
export function retroView(notes: readonly RetroNote[], mine: readonly string[]): { lists: Record<RetroList, RetroNoteView[]>; counts: Record<RetroList, number> } {
  const own = new Set(mine);
  const lists: Record<RetroList, RetroNoteView[]> = { helped: [], held_back: [], try: [] };
  for (const n of notes) lists[n.list].push({ id: n.id, list: n.list, text: n.text, became: n.became, yours: own.has(n.id) });
  return { lists, counts: { helped: lists.helped.length, held_back: lists.held_back.length, try: lists.try.length } };
}

/** What a note can become with one tap (D7): a "What we will try" note a task in the next sprint; a "held us back" or "will try" note a draft lesson. */
export function noteBecomes(list: RetroList): ('task' | 'lesson')[] {
  return list === 'try' ? ['task', 'lesson'] : list === 'held_back' ? ['lesson'] : [];
}

/** Last time's tries, opening the next retrospective: each "What we will try" note and the state of what it became. */
export function lastTries(previous: readonly RetroNote[], states: ReadonlyMap<string, ColumnCategory>): { noteId: string; text: string; state: 'done' | 'not_done' | 'not_made' }[] {
  return previous
    .filter((n) => n.list === 'try')
    .map((n) => ({ noteId: n.id, text: n.text, state: n.became?.kind === 'task' ? (states.get(n.became.id) === 'done' ? 'done' : 'not_done') : 'not_made' }));
}
