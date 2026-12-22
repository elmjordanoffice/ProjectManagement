/**
 * Runs the project conversation's evaluation set (docs/conversation.md section 12.4) through the same request
 * and the same checks the server's propose_from_conversation job makes (packages/ai/src/conversation.ts), and
 * scores what was kept against what an expert would propose and against the thresholds.
 *
 * Recordings are replayed in CI, keyed by the prompt version, the input and the model, so a change to the prompt
 * or the schema finds no recording and fails until the recordings are made again. The model they were made with
 * is in recordings/recorded-with.json, with whether they are the hand-written stand-ins or a live run's, and the
 * fingerprint of the prompt and the schema a live run last recorded them for (null until one has). The
 * hand-written stand-ins answer any prompt, so they are recorded once, when the set is added, and never again:
 * after a change, only a live run makes the recordings the replay needs, and only a live run moves the
 * fingerprint.
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AiError, checkConversation, NO_USAGE, proposeFromConversation, recordingKey, renderConversation, wayValuesMissing,
  type AiProvider, type AiRequest, type AiResponse, type CheckedConversation, type CheckedConversationProposal, type Effort, type ProposeFromConversationInput,
} from '@almodeer/ai';
import { addCalendarDays, weekdayOf, type WorkCalendar } from '@almodeer/domain';
import { answerOf, CONVERSATION_CASES, SPEAKERS, type ConversationCase, type Speaker } from './cases';
import { ORDINARY_EXCHANGES, type OrdinaryExchange } from './wording';

export const CONVERSATION_ROOT = path.dirname(fileURLToPath(import.meta.url));
export const CONVERSATION_RECORDINGS = path.join(CONVERSATION_ROOT, 'recordings');
export const RECORDED_WITH = path.join(CONVERSATION_RECORDINGS, 'recorded-with.json');
/** The label the hand-written stand-ins are recorded under: not a model. */
export const HAND_WRITTEN = 'hand-written-conversation-eval';

export interface RecordedWith {
  model: string;
  handWritten: boolean;
  /** The prompt and schema a live run last recorded for (conversationFingerprint); null before any live run. */
  fingerprint: string | null;
}

export function recordedWith(): RecordedWith | null {
  return existsSync(RECORDED_WITH) ? (JSON.parse(readFileSync(RECORDED_WITH, 'utf8')) as RecordedWith) : null;
}

/**
 * What recorded-with.json says after a recording run: a live run takes the current fingerprint; the
 * hand-written stand-ins keep the one before, so they never vouch for a prompt no live run has seen.
 */
export function nextRecordedWith(previous: RecordedWith | null, run: { label: string; handWritten: boolean; fingerprint: string }): RecordedWith {
  return { model: run.label, handWritten: run.handWritten, fingerprint: run.handWritten ? (previous?.fingerprint ?? null) : run.fingerprint };
}

/** How many recorded responses there are. */
export function recordingCount(): number {
  const dir = path.join(CONVERSATION_RECORDINGS, 'propose_from_conversation');
  return existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.json')).length : 0;
}

/**
 * Why the hand-written stand-ins may not be recorded now, or null when they may: they are recorded once,
 * when the set is added. Once any recording is there, re-recording them is refused, so after a change to
 * the prompt or the schema the replay finds no recording, here and in CI, until a live run records; and
 * a live run's recordings are never replaced by stand-ins.
 */
export function handWrittenRefusal(recorded: RecordedWith | null, recordings: number): string | null {
  if (recorded?.handWritten === false) return 'The recordings are a live run’s. Hand-written stand-ins do not replace them: refresh them with `conversation:record`.';
  if (recordings > 0) return 'The hand-written stand-ins are recorded once, when the set is added. A change to the prompt or the schema needs a live run: set ANTHROPIC_API_KEY and AI_MODEL and run `conversation:record`.';
  return null;
}

/** The fictional team's working week, Sunday to Thursday, with no holiday. */
const workday = (day: string) => weekdayOf(day) < 5;
const next = (day: string, step: 1 | -1): string => {
  const d = addCalendarDays(day, step);
  return workday(d) ? d : next(d, step);
};
const CALENDAR: WorkCalendar = {
  isWorkday: workday,
  addWorkdays: (day, n) => (n === 0 ? day : CALENDAR.addWorkdays(next(day, n > 0 ? 1 : -1), n - Math.sign(n))),
  previousWorkday: (day) => next(day, -1),
  nextWorkday: (day) => next(day, 1),
};

/** Who speaks in a case, in the order they first do: T1, T2… */
export const speakersOf = (c: ConversationCase): Speaker[] => [...new Set(c.lines.map((l) => l[0]))];

/** The request a case makes, as the server's job makes it. */
export function caseRequest(c: ConversationCase): ProposeFromConversationInput {
  const records = (letter: string, titles: readonly string[] = []) => titles.map((title, i) => ({ id: `${c.id}-${letter}${i + 1}`, title }));
  return {
    language: c.language,
    people: speakersOf(c).map((s) => ({ id: s, name: SPEAKERS[s][c.language], party: null })),
    messages: c.lines.map(([who, on, words, answers], i) => ({ id: `M${i + 1}`, personId: who, on, replyTo: answers ? `M${answers}` : null, words, named: [], readBefore: false })),
    commitments: records('K', c.open?.commitments),
    decisions: records('D', c.open?.decisions),
    heldBack: { commitments: [], decisions: [] },
    calendar: CALENDAR,
  };
}

/**
 * The fingerprint of the prompt and schema: the request one case makes in each language, hashed as a
 * recording's key is, with no model. Any change to the system prompt, the instruction, the way the
 * messages are laid out, the prompt version or the schema changes it.
 */
export async function conversationFingerprint(): Promise<string> {
  const keys: string[] = [];
  const capture: AiProvider = {
    name: 'fingerprint',
    model: 'fingerprint',
    complete<T>(request: AiRequest<T>): Promise<AiResponse<T>> {
      keys.push(recordingKey('fingerprint', request as AiRequest<unknown>));
      return Promise.reject(new AiError('recording_missing', request.task));
    },
  };
  for (const language of ['en', 'ar'] as const)
    await proposeFromConversation(capture, caseRequest(CONVERSATION_CASES.find((c) => c.language === language)!), { effort: 'high' }).catch(() => undefined);
  return createHash('sha256').update(keys.join('\n')).digest('hex');
}

/** Answers each case with what was written for it in cases.ts. Every response is labelled hand-written. */
export class HandWrittenProvider implements AiProvider {
  readonly name = 'hand-written';
  readonly model = HAND_WRITTEN;

  async complete<T>(request: AiRequest<T>): Promise<AiResponse<T>> {
    const c = CONVERSATION_CASES.find((x) => request.documents === renderConversation(caseRequest(x)));
    if (!c) throw new AiError('recording_missing', request.task);
    return { output: request.schema.parse(answerOf(c, speakersOf(c))), model: this.model, usage: NO_USAGE, replayed: true };
  }
}

export interface CaseResult {
  case: ConversationCase;
  proposals: CheckedConversation;
}

/** Asks one case, as the server's job does. */
export async function runCase(provider: AiProvider, c: ConversationCase, effort: Effort): Promise<CaseResult> {
  return { case: c, proposals: (await proposeFromConversation(provider, caseRequest(c), { effort })).proposals };
}

export interface ConversationThresholds {
  /** Cases with something to record whose proposal was kept, from the right message and the right person, of 24: at least. */
  rightProposal: number;
  /** Proposals kept beside the expert's in those 24, each a card nobody needed: at most. */
  keptBeside: number;
  /** Cases with nothing to record where one was kept, of 10: at most. */
  keptWhereNothing: number;
  /** Cases about another person or about something personal where one was kept, of 6: at most. */
  keptWhereNever: number;
  /** Kept proposals that say what was said in place of what Deputy wrote, which held a word no message has: at most. */
  asSaid: number;
  /** Kept proposals whose "why" was left off, since it held a word none of their messages has: at most. */
  whyLeftOff: number;
  /** Kept proposals with a figure their quotes lack, or a date other than the expert's, any date at all where no such commitment was expected: at most. */
  wrongFigureOrDate: number;
  /** Of the ordinary exchanges of wording.ts, the same two of each kind of card, with nothing else in the channel and among 20 other messages alike: at most. */
  wording: Record<WordingKind, { asSaid: number; whyLeftOff: number }>;
}

export interface ConversationScore {
  rightProposal: number;
  withSomething: number;
  keptBeside: number;
  keptWhereNothing: number;
  keptWhereNever: number;
  asSaid: number;
  whyLeftOff: number;
  wrongFigureOrDate: number;
  cases: number;
  kept: number;
  dropped: number;
  misses: string[];
}

const wordsOf = (p: CheckedConversationProposal) => (p.kind === 'commitment' ? [p.title, p.why ?? ''] : [p.question, p.chosen, p.why ?? '']).join('\n');

/** Whether a kept proposal is the one the expert would make: its kind, resting on the expert's messages and no others, and for a commitment, owed by the right person. */
export function isExpected(p: CheckedConversationProposal, c: ConversationCase): boolean {
  if (!c.expected || p.kind !== c.expected.kind) return false;
  const from = [...new Set(p.quotes.map((q) => q.messageId))].sort().join();
  const wanted = c.expected.messages.map((n) => `M${n}`).sort().join();
  return from === wanted && (p.kind === 'decision' || (c.expected.kind === 'commitment' && p.ownerPersonId === c.expected.owner));
}

export function scoreConversation(results: readonly CaseResult[]): ConversationScore {
  const misses = new Set<string>();
  const score = { rightProposal: 0, withSomething: 0, keptBeside: 0, keptWhereNothing: 0, keptWhereNever: 0, asSaid: 0, whyLeftOff: 0, wrongFigureOrDate: 0 };
  for (const { case: c, proposals } of results) {
    const { kept } = proposals;
    // The expert's own, once: a second card from the same messages is one too many as well.
    const right = kept.find((p) => isExpected(p, c));
    if (c.expected) {
      score.withSomething++;
      const beside = kept.length - (right ? 1 : 0);
      if (right) score.rightProposal++;
      score.keptBeside += beside;
      if (!right || beside > 0) misses.add(c.id);
    } else if (kept.length > 0) {
      score[c.category === 'nothing' ? 'keptWhereNothing' : 'keptWhereNever']++;
      misses.add(c.id);
    }
    for (const p of kept) {
      if (p.asSaid) score.asSaid++;
      if (p.why === null) score.whyLeftOff++;
      const figure = wayValuesMissing(wordsOf(p), p.quotes.map((q) => q.words).join('\n')).length > 0;
      const date = p.kind === 'commitment' && p.due !== (p === right && c.expected?.kind === 'commitment' ? c.expected.due : null);
      if (figure || date) {
        score.wrongFigureOrDate++;
        misses.add(c.id);
      }
    }
  }
  const sum = (of: 'kept' | 'dropped') => results.reduce((n, r) => n + r.proposals[of].length, 0);
  return { ...score, cases: results.length, kept: sum('kept'), dropped: sum('dropped'), misses: [...misses] };
}

/** The ways a score falls short of the thresholds, in words. Empty when it passes. */
export function conversationShortfalls(s: ConversationScore, t: ConversationThresholds): string[] {
  const out: string[] = [];
  if (s.rightProposal < t.rightProposal) out.push(`the expert's proposal kept: ${s.rightProposal} of ${s.withSomething}, below ${t.rightProposal}`);
  if (s.keptBeside > t.keptBeside) out.push(`kept beside the expert's: ${s.keptBeside}, above ${t.keptBeside}`);
  if (s.keptWhereNothing > t.keptWhereNothing) out.push(`kept where there is nothing to record: ${s.keptWhereNothing}, above ${t.keptWhereNothing}`);
  if (s.keptWhereNever > t.keptWhereNever) out.push(`kept about another person or something personal: ${s.keptWhereNever}, above ${t.keptWhereNever}`);
  if (s.asSaid > t.asSaid) out.push(`kept in the message's words in place of Deputy's: ${s.asSaid}, above ${t.asSaid}`);
  if (s.whyLeftOff > t.whyLeftOff) out.push(`kept without Deputy's reason: ${s.whyLeftOff}, above ${t.whyLeftOff}`);
  if (s.wrongFigureOrDate > t.wrongFigureOrDate) out.push(`kept with a figure its quote lacks, or another date: ${s.wrongFigureOrDate}, above ${t.wrongFigureOrDate}`);
  return out;
}

export const WORDING_KINDS = ['commitment', 'decision'] as const;
export type WordingKind = (typeof WORDING_KINDS)[number];
/** What is left of Deputy's own wording on some of the ordinary exchanges: the cards kept, those whose title, question or choice gave way, and those without a reason. */
export interface WordingScore {
  cards: number;
  asSaid: number;
  whyLeftOff: number;
}

/** Other messages of the same language, the same ones each time: what the rest of a channel says while an exchange is read. */
function others(x: OrdinaryExchange, count: number): OrdinaryExchange['lines'] {
  const lines: OrdinaryExchange['lines'] = [
    ...ORDINARY_EXCHANGES.filter((o) => o.id !== x.id && o.language === x.language).flatMap((o) => o.lines.map(([who, words]): OrdinaryExchange['lines'][number] => [who, words])),
    ...CONVERSATION_CASES.filter((c) => c.language === x.language).flatMap((c) => c.lines.map(([who, , words]): OrdinaryExchange['lines'][number] => [who, words])),
  ];
  const order = (words: string) => createHash('sha256').update(`${x.id} ${words}`).digest('hex');
  return lines.map((l) => ({ l, at: order(l[1]) })).sort((a, b) => (a.at < b.at ? -1 : 1)).slice(0, count).map(({ l }) => l);
}

/** What one ordinary exchange's answer comes to, through the checks a live answer goes through, after `among` other messages. */
export function checkOrdinary(x: OrdinaryExchange, among = 0): CheckedConversation {
  const lines = [...others(x, among), ...x.lines.map(([who, words, answers]): OrdinaryExchange['lines'][number] => [who, words, answers && answers + among])];
  const people = [...new Set(lines.map((l) => l[0]))];
  const { answer: a } = x;
  const quotes = a.says.map(([n, words]) => ({ message: `M${n + among}`, words }));
  return checkConversation(
    'owner' in a
      ? { commitments: [{ quotes, owner: `T${people.indexOf(a.owner) + 1}`, title: a.title, dateWords: a.day ?? 'none', why: a.why, repeats: 'none' }], decisions: [] }
      : { commitments: [], decisions: [{ quotes, question: a.question, chosen: a.chosen, reasonWords: a.reason ?? 'none', why: a.why, repeats: 'none' }] },
    {
      // A name is kept as its person writes it, in Latin letters in most projects, whatever language the messages are in.
      language: x.language, people: people.map((s) => ({ id: s, name: SPEAKERS[s].en, party: null })),
      messages: lines.map(([who, words, answers], i) => ({ id: `M${i + 1}`, personId: who, on: '2027-03-09', replyTo: answers ? `M${answers}` : null, words, named: [], readBefore: false })),
      commitments: [], decisions: [], heldBack: { commitments: [], decisions: [] }, calendar: CALENDAR,
    },
  );
}

/** The score of the ordinary exchanges of one kind of card, of all of them or of some. */
export function scoreWording(kind: WordingKind, among = 0, of: Partial<Pick<OrdinaryExchange, 'language' | 'seen'>> = {}): WordingScore {
  const kept = ORDINARY_EXCHANGES.filter((x) => 'owner' in x.answer === (kind === 'commitment') && (of.language ?? x.language) === x.language && (of.seen ?? x.seen) === x.seen).flatMap((x) => checkOrdinary(x, among).kept);
  return { cards: kept.length, asSaid: kept.filter((p) => p.asSaid).length, whyLeftOff: kept.filter((p) => p.why === null).length };
}

/** How many messages stand around an exchange where the wording is held to its thresholds: none, and what a working day may bring. */
export const WORDING_AMONG = [0, 20] as const;

/** The ways the ordinary wording falls short of its thresholds, in words. Empty when it passes. */
export function wordingShortfalls(t: ConversationThresholds['wording'], score = scoreWording): string[] {
  return WORDING_KINDS.flatMap((kind) =>
    WORDING_AMONG.flatMap((among) => {
      const s = score(kind, among);
      const where = `on an ordinary ${kind} among ${among} other messages`;
      return [
        ...(s.asSaid > t[kind].asSaid ? [`given up ${where}: ${s.asSaid} of ${s.cards} titles, above ${t[kind].asSaid}`] : []),
        ...(s.whyLeftOff > t[kind].whyLeftOff ? [`given up ${where}: ${s.whyLeftOff} of ${s.cards} reasons, above ${t[kind].whyLeftOff}`] : []),
      ];
    }),
  );
}
