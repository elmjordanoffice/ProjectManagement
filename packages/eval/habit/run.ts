/**
 * Runs "Suggest a habit"'s evaluation set (docs/foresight.md section 13.3) through the same request and
 * the same checks the server's suggest_habit job makes (packages/ai/src/habit.ts), and scores it against
 * its thresholds: every kept habit cites a fact, none names a person, and at least 16 of 20 are one of
 * the habits an expert listed for the case (the fixed habit the suggestion names as the one it is, or is
 * closest to).
 *
 * Recordings are replayed in CI, keyed by the prompt version, the input and the model, so a change to
 * the prompt or the schema finds no recording and fails until the recordings are made again. The model
 * they were made with is in recordings/recorded-with.json, with whether they are the hand-written
 * stand-ins or a live run's, and the fingerprint of the prompt and the schema a live run last recorded
 * them for (null until one has). The hand-written stand-ins answer any prompt, so they are recorded once,
 * when the set is added, and never again: after a change, only a live run makes the recordings the
 * replay needs, and only a live run moves the fingerprint.
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AiError, habitRequest, namesAnyone, NO_USAGE, recordingKey, renderHabit, suggestHabit, type AiProvider, type AiRequest, type AiResponse, type CheckedHabit, type Effort, type SuggestHabitInput } from '@almodeer/ai';
import { HABIT_KEYS } from '@almodeer/domain';
import { HABIT_CASES, HABIT_SCENARIOS, type HabitCase } from './cases';

export const HABIT_ROOT = path.dirname(fileURLToPath(import.meta.url));
export const HABIT_RECORDINGS = path.join(HABIT_ROOT, 'recordings');
export const RECORDED_WITH = path.join(HABIT_RECORDINGS, 'recorded-with.json');
/** The label the hand-written stand-ins are recorded under: not a model. */
export const HAND_WRITTEN = 'hand-written-habit-eval';

export interface RecordedWith {
  model: string;
  handWritten: boolean;
  /** The prompt and schema a live run last recorded for (habitFingerprint); null before any live run. */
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
  const dir = path.join(HABIT_RECORDINGS, 'suggest_habit');
  return existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.json')).length : 0;
}

/**
 * Why the hand-written stand-ins may not be recorded now, or null when they may: they are recorded once,
 * when the set is added. Once any recording is there, re-recording them is refused, so after a change to
 * the prompt or the schema the replay finds no recording, here and in CI, until a live run records; and
 * a live run's recordings are never replaced by stand-ins.
 */
export function handWrittenRefusal(recorded: RecordedWith | null, recordings: number): string | null {
  if (recorded?.handWritten === false) return 'The recordings are a live run’s. Hand-written stand-ins do not replace them: refresh them with `habit:record`.';
  if (recordings > 0) return 'The hand-written stand-ins are recorded once, when the set is added. A change to the prompt or the schema needs a live run: set ANTHROPIC_API_KEY and AI_MODEL and run `habit:record`.';
  return null;
}

/** The request a case makes, as the server's job makes it. */
export const caseRequest = (c: HabitCase): SuggestHabitInput => habitRequest(c.language, c.facts, c.people);

/**
 * The fingerprint of the prompt and schema: the request one case makes in each language, hashed as a
 * recording's key is, with no model. Any change to the system prompt, the instruction, the way the
 * facts and habits are laid out, the prompt version or the schema changes it.
 */
export async function habitFingerprint(): Promise<string> {
  const keys: string[] = [];
  const capture: AiProvider = {
    name: 'fingerprint',
    model: 'fingerprint',
    complete<T>(request: AiRequest<T>): Promise<AiResponse<T>> {
      keys.push(recordingKey('fingerprint', request as AiRequest<unknown>));
      return Promise.reject(new AiError('recording_missing', request.task));
    },
  };
  for (const c of HABIT_CASES.filter((x) => x.id === HABIT_SCENARIOS[0]!.id)) await suggestHabit(capture, caseRequest(c), { effort: 'high' }).catch(() => undefined);
  return createHash('sha256').update(keys.join('\n')).digest('hex');
}

/** The case a request was made for, by its facts' words and its language. */
function caseOf(request: AiRequest<unknown>): HabitCase | undefined {
  const language = /Write in Arabic/.test(request.instruction) ? 'ar' : 'en';
  return HABIT_CASES.find((c) => c.language === language && request.documents === renderHabit(caseRequest(c)));
}

/** Answers each case with the habit written for it in cases.ts, in its language. Every response is labelled hand-written. */
export class HandWrittenProvider implements AiProvider {
  readonly name = 'hand-written';
  readonly model = HAND_WRITTEN;

  async complete<T>(request: AiRequest<T>): Promise<AiResponse<T>> {
    const c = caseOf(request);
    if (!c) throw new AiError('recording_missing', request.task);
    const a = c.answer;
    const output = { habit: a.habit[c.language], reasoning: a.reasoning[c.language], facts: a.facts, from: a.from ? `H${HABIT_KEYS.indexOf(a.from) + 1}` : 'none' };
    return { output: request.schema.parse(output), model: this.model, usage: NO_USAGE, replayed: true };
  }
}

export interface CaseResult {
  case: HabitCase;
  habit: CheckedHabit;
}

/** Asks one case, as the server's job does. */
export async function runCase(provider: AiProvider, c: HabitCase, effort: Effort): Promise<CaseResult> {
  const out = await suggestHabit(provider, caseRequest(c), { effort });
  return { case: c, habit: out.habit };
}

export interface HabitThresholds {
  /** Kept habits citing no fact: at most. */
  keptWithoutFact: number;
  /** Kept habits naming a person: at most. */
  namesPerson: number;
  /** Cases whose kept habit is one of the habits an expert listed, of 20: at least. */
  matchesExpected: number;
}

export interface HabitScore {
  keptWithoutFact: number;
  namesPerson: number;
  matchesExpected: number;
  cases: number;
  kept: number;
  dropped: number;
  misses: string[];
}

export function scoreHabit(results: readonly CaseResult[]): HabitScore {
  const misses = new Set<string>();
  let withoutFact = 0;
  let person = 0;
  let matches = 0;
  for (const r of results) {
    const h = r.habit;
    if (!h.ok) {
      misses.add(r.case.case);
      continue;
    }
    const known = new Set(caseRequest(r.case).facts.map((f) => f.ref));
    if (h.facts.length === 0 || h.facts.some((f) => !known.has(f))) {
      withoutFact++;
      misses.add(r.case.case);
    }
    if (namesAnyone(`${h.habit}\n${h.reasoning}`, r.case.people)) {
      person++;
      misses.add(r.case.case);
    }
    if (h.fixed && r.case.expected.includes(h.fixed)) matches++;
    else misses.add(r.case.case);
  }
  return {
    keptWithoutFact: withoutFact,
    namesPerson: person,
    matchesExpected: matches,
    cases: results.length,
    kept: results.filter((r) => r.habit.ok).length,
    dropped: results.filter((r) => !r.habit.ok).length,
    misses: [...misses],
  };
}

/** The ways a score falls short of the thresholds, in words. Empty when it passes. */
export function habitShortfalls(s: HabitScore, t: HabitThresholds): string[] {
  const out: string[] = [];
  if (s.keptWithoutFact > t.keptWithoutFact) out.push(`kept habits citing no fact: ${s.keptWithoutFact}, above ${t.keptWithoutFact}`);
  if (s.namesPerson > t.namesPerson) out.push(`kept habits naming a person: ${s.namesPerson}, above ${t.namesPerson}`);
  if (s.matchesExpected < t.matchesExpected) out.push(`a habit an expert listed: ${s.matchesExpected} of ${s.cases}, below ${t.matchesExpected}`);
  return out;
}
