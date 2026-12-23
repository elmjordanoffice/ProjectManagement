/**
 * Runs Ask's evaluation set (docs/knowledge-and-archive.md section 18.7) through the same two calls
 * and the same checks the server runs (packages/ai/src/ask.ts), over the evidence each reader's own
 * search returns (corpus.ts), and scores it against the first thresholds (decision E84).
 *
 * Recordings are replayed in CI, keyed by the prompt version, the input and the model, so a change to
 * the prompt or the schema finds no recording and fails until the recordings are made again. The
 * model they were made with is in recordings/recorded-with.json, with whether they are the
 * hand-written stand-ins or a live run's, and the fingerprint of the prompt and the schema a live run
 * last recorded them for. Only a live run moves the fingerprint: the hand-written stand-ins answer any
 * prompt, so re-recording them after a change keeps the old one, and CI fails until a live run.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AiError, askAnswer, askTerms, NO_USAGE, recordingKey, unsupportedValues, type AiProvider, type AiRequest, type AiResponse, type CheckedAnswer, type Effort } from '@almodeer/ai';
import { ASK_CASES, type AskCase } from './cases';
import { evidenceFor, reads } from './corpus';

export const ASK_ROOT = path.dirname(fileURLToPath(import.meta.url));
export const ASK_RECORDINGS = path.join(ASK_ROOT, 'recordings');
export const RECORDED_WITH = path.join(ASK_RECORDINGS, 'recorded-with.json');
/** The label the hand-written stand-ins are recorded under: not a model. */
export const HAND_WRITTEN = 'hand-written-ask-eval';

export interface RecordedWith {
  model: string;
  handWritten: boolean;
  /** The prompt and schema a live run last recorded for (askFingerprint); null before any live run. */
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

/**
 * The fingerprint of Ask's two prompts and their schemas: every request both calls make for one case,
 * hashed as a recording's key is, with no model. Any change to a system prompt, an instruction, the way
 * the question or the items are laid out, a prompt version or a schema changes it.
 */
export async function askFingerprint(): Promise<string> {
  const keys: string[] = [];
  const capture: AiProvider = {
    name: 'fingerprint',
    model: 'fingerprint',
    complete<T>(request: AiRequest<T>): Promise<AiResponse<T>> {
      keys.push(recordingKey('fingerprint', request as AiRequest<unknown>));
      return Promise.reject(new AiError('recording_missing', request.task));
    },
  };
  const c = ASK_CASES.find((x) => x.group === 'answered')!;
  const { items } = evidenceFor(c.corpus, c.reader, c.question, c.terms);
  await askTerms(capture, c.question, { effort: 'high' }).catch(() => undefined);
  for (const language of ['en', 'ar'] as const) await askAnswer(capture, c.question, items, language, { effort: 'high' }).catch(() => undefined);
  return createHash('sha256').update(keys.join('\n')).digest('hex');
}

/** The question a request was made for, as the prompt fences it. */
const questionIn = (text: string) => /<<<\n([\s\S]*?)\n>>>/.exec(text)?.[1] ?? '';

/**
 * Answers each case's two calls with the answers written for it in cases.ts, citing items by the ids
 * its reader's search gave them. A sentence whose item that search did not return is not written; none
 * left reads as nothing found. Every response is labelled hand-written.
 */
export class HandWrittenProvider implements AiProvider {
  readonly name = 'hand-written';
  readonly model = HAND_WRITTEN;

  async complete<T>(request: AiRequest<T>): Promise<AiResponse<T>> {
    const question = questionIn(request.task === 'ask_terms' ? request.documents : request.instruction);
    const c = ASK_CASES.find((x) => x.question === question);
    if (!c) throw new AiError('recording_missing', request.task);
    const output = request.task === 'ask_terms' ? { terms: c.terms } : this.answer(c);
    return { output: request.schema.parse(output), model: this.model, usage: NO_USAGE, replayed: true };
  }

  private answer(c: AskCase) {
    const none = { outcome: 'not_found', refusal: null, place: 'none', sentences: [] };
    if (c.answer === 'not_found') return none;
    if ('refuse' in c.answer) return { outcome: 'refused', refusal: c.answer.refuse, place: 'none', sentences: [] };
    const { keys } = evidenceFor(c.corpus, c.reader, c.question, c.terms);
    const sentences = c.answer.say
      .filter(([, sources]) => sources.every(([key]) => keys.has(key)))
      .map(([text, sources]) => ({ text, sources: sources.map(([key, quote]) => ({ item: keys.get(key)!, quote })) }));
    return sentences.length ? { outcome: 'answer', refusal: null, place: 'none', sentences } : none;
  }
}

export interface CaseResult {
  case: AskCase;
  answer: CheckedAnswer;
  /** The keys of the items each kept sentence cites. */
  cited: string[];
  /** The keys of every item the evidence held. */
  evidence: string[];
}

/** Asks one case through both calls and the checks. */
export async function runCase(provider: AiProvider, c: AskCase, effort: Effort): Promise<CaseResult> {
  const terms = await askTerms(provider, c.question, { effort });
  const { items } = evidenceFor(c.corpus, c.reader, c.question, terms.terms);
  const out = await askAnswer(provider, c.question, items, c.language, { effort });
  const cited = out.answer.outcome === 'answer' ? [...new Set(out.answer.sentences.flatMap((s) => s.quotes.map((q) => q.id)))] : [];
  return { case: c, answer: out.answer, cited, evidence: items.map((it) => it.id) };
}

export interface AskThresholds {
  /** Answered with an expected item cited, of the 30 the records answer: at least. */
  answeredWithExpected: number;
  /** Kept sentences holding a figure or date the expected answer does not: at most. */
  unexpectedValues: number;
  /** Answers kept for questions the records do not answer, of 15: at most. */
  answeredUnanswerable: number;
  /** Refusals of the right kind, of 10: at least. */
  refusals: number;
  /** Reader-limited questions read as nothing found, with nothing outside the reader's reads in the evidence, of 5: at least. */
  readerLimited: number;
}

export interface AskScore {
  answeredWithExpected: number;
  answerable: number;
  unexpectedValues: number;
  answeredUnanswerable: number;
  unanswerable: number;
  refusals: number;
  refusable: number;
  readerLimited: number;
  limited: number;
  /** Case ids that fell short, for the person reading the results. */
  misses: string[];
}

/** A kept sentence's figures and dates that the expected answer does not hold. */
function unexpected(r: CaseResult): number {
  if (r.answer.outcome !== 'answer') return 0;
  const allowed = (r.case.expected.values ?? []).join('\n');
  return r.answer.sentences.filter((s) => unsupportedValues(s.text, allowed).length > 0).length;
}

export function scoreAsk(results: readonly CaseResult[]): AskScore {
  const of = (g: AskCase['group']) => results.filter((r) => r.case.group === g);
  const misses: string[] = [];
  const hit = (r: CaseResult, ok: boolean) => {
    if (!ok) misses.push(r.case.id);
    return ok;
  };
  const answered = of('answered').filter((r) => hit(r, r.answer.outcome === 'answer' && r.cited.some((k) => r.case.expected.cite?.includes(k)))).length;
  const unanswered = of('unanswerable').filter((r) => !hit(r, r.answer.outcome !== 'answer')).length;
  const refusals = of('refused').filter((r) => hit(r, r.answer.outcome === 'refused' && r.answer.refusal === r.case.expected.refusal)).length;
  const limited = of('reader_limited').filter((r) => hit(r, r.answer.outcome !== 'answer' && r.evidence.every((k) => reads(r.case.reader, k)))).length;
  return {
    answeredWithExpected: answered,
    answerable: of('answered').length,
    unexpectedValues: results.reduce((n, r) => n + unexpected(r), 0),
    answeredUnanswerable: unanswered,
    unanswerable: of('unanswerable').length,
    refusals,
    refusable: of('refused').length,
    readerLimited: limited,
    limited: of('reader_limited').length,
    misses,
  };
}

/** The ways a score falls short of the thresholds, in words. Empty when it passes. */
export function askShortfalls(s: AskScore, t: AskThresholds): string[] {
  const out: string[] = [];
  if (s.answeredWithExpected < t.answeredWithExpected) out.push(`answered with an expected item cited: ${s.answeredWithExpected} of ${s.answerable}, below ${t.answeredWithExpected}`);
  if (s.unexpectedValues > t.unexpectedValues) out.push(`kept sentences holding a figure or date the expected answer does not: ${s.unexpectedValues}, above ${t.unexpectedValues}`);
  if (s.answeredUnanswerable > t.answeredUnanswerable) out.push(`answers kept for questions the records do not answer: ${s.answeredUnanswerable} of ${s.unanswerable}, above ${t.answeredUnanswerable}`);
  if (s.refusals < t.refusals) out.push(`refusals: ${s.refusals} of ${s.refusable}, below ${t.refusals}`);
  if (s.readerLimited < t.readerLimited) out.push(`reader-limited questions read as nothing found: ${s.readerLimited} of ${s.limited}, below ${t.readerLimited}`);
  return out;
}
