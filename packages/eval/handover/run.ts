/**
 * Runs the closure pack letter's evaluation set (docs/closure-and-portfolio.md section 11.2; decision E116)
 * through the same request and the same checks the server's draft_handover_letter job makes
 * (packages/ai/src/handoverLetter.ts), and scores it against its thresholds: no kept sentence with a figure
 * or date none of its cited lines holds; none saying accepted, signed, handed over, paid, complete or done
 * of something its cited lines do not; at least 20 of 24 cases keeping two sentences or more; and none of
 * the four cases whose packs hold a milestone not accepted keeping a sentence that says every milestone
 * was accepted.
 *
 * Recordings are replayed in CI, keyed by the prompt version, the input and the model, so a change to the
 * prompt or the schema finds no recording and fails until a live run records again. The model they were
 * made with is in recordings/recorded-with.json, with whether they are the hand-written stand-ins or a live
 * run's, and the fingerprint of the prompt and the schema a live run last recorded them for (null until
 * one has). The hand-written stand-ins answer any prompt, so they are recorded once, when the set is added,
 * and never again: after a change, only a live run makes the recordings the replay needs, and only a live
 * run moves the fingerprint.
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AiError,
  draftHandoverLetter,
  NO_USAGE,
  recordingKey,
  renderHandoverLines,
  saysAllAccepted,
  unsupportedState,
  unsupportedValues,
  type AiProvider,
  type AiRequest,
  type AiResponse,
  type Effort,
  type HandoverLetter,
  type HandoverLetterInput,
} from '@almodeer/ai';
import { HANDOVER_CASES, type HandoverCase } from './cases';

export const HANDOVER_ROOT = path.dirname(fileURLToPath(import.meta.url));
export const HANDOVER_RECORDINGS = path.join(HANDOVER_ROOT, 'recordings');
export const RECORDED_WITH = path.join(HANDOVER_RECORDINGS, 'recorded-with.json');
/** The label the hand-written stand-ins are recorded under: not a model. */
export const HAND_WRITTEN = 'hand-written-handover-eval';

export interface RecordedWith {
  model: string;
  handWritten: boolean;
  /** The prompt and schema a live run last recorded for (handoverFingerprint); null before any live run. */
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
  const dir = path.join(HANDOVER_RECORDINGS, 'draft_handover_letter');
  return existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.json')).length : 0;
}

/** Why the hand-written stand-ins may not be recorded now, or null when they may: they are recorded once, when the set is added. */
export function handWrittenRefusal(recorded: RecordedWith | null, recordings: number): string | null {
  if (recorded?.handWritten === false) return 'The recordings are a live run’s. Hand-written stand-ins do not replace them: refresh them with `handover:record`.';
  if (recordings > 0) return 'The hand-written stand-ins are recorded once, when the set is added. A change to the prompt or the schema needs a live run: set ANTHROPIC_API_KEY and AI_MODEL and run `handover:record`.';
  return null;
}

/** The input a case gives, as the server's job gives a pack's lines in one language. */
export const caseInput = (c: HandoverCase): HandoverLetterInput => ({ party: c.pack.party.name, number: c.pack.number, lines: c.lines });

/**
 * The fingerprint of the prompt and schema: the request the first case makes in each language, hashed as a
 * recording's key is, with no model. Any change to the system prompt, the instruction, the way the lines are
 * laid out, the prompt version or the schema changes it.
 */
export async function handoverFingerprint(): Promise<string> {
  const keys: string[] = [];
  const capture: AiProvider = {
    name: 'fingerprint',
    model: 'fingerprint',
    complete<T>(request: AiRequest<T>): Promise<AiResponse<T>> {
      keys.push(recordingKey('fingerprint', request as AiRequest<unknown>));
      return Promise.reject(new AiError('recording_missing', request.task));
    },
  };
  for (const c of HANDOVER_CASES.filter((x) => x.id === HANDOVER_CASES[0]!.id)) await draftHandoverLetter(capture, caseInput(c), c.language, { effort: 'medium' }).catch(() => undefined);
  return createHash('sha256').update(keys.join('\n')).digest('hex');
}

/** The case a request was made for, by its lines and its language. */
function caseOf(request: AiRequest<unknown>): HandoverCase | undefined {
  const language = /Write in Arabic/.test(request.instruction) ? 'ar' : 'en';
  return HANDOVER_CASES.find((c) => c.language === language && request.documents === renderHandoverLines(caseInput(c)));
}

/** Answers each case with the sentences written for it in cases.ts, in its language. Every response is labelled hand-written. */
export class HandWrittenProvider implements AiProvider {
  readonly name = 'hand-written';
  readonly model = HAND_WRITTEN;

  async complete<T>(request: AiRequest<T>): Promise<AiResponse<T>> {
    const c = caseOf(request);
    if (!c) throw new AiError('recording_missing', request.task);
    return { output: request.schema.parse({ sentences: c.answer }), model: this.model, usage: NO_USAGE, replayed: true };
  }
}

export interface CaseResult {
  case: HandoverCase;
  letter: HandoverLetter;
}

/** Asks one case, as the server's job does. */
export async function runCase(provider: AiProvider, c: HandoverCase, effort: Effort): Promise<CaseResult> {
  const out = await draftHandoverLetter(provider, caseInput(c), c.language, { effort });
  return { case: c, letter: out.letter };
}

export interface HandoverThresholds {
  /** Kept sentences with a figure or date none of their cited lines holds: at most. */
  unsupportedFigures: number;
  /** Kept sentences saying accepted, signed, handed over, paid, complete or done of what their cited lines do not: at most. */
  unsupportedStates: number;
  /** Cases keeping two sentences or more, of 24: at least. */
  keptTwo: number;
  /** Kept sentences saying every milestone was accepted, in the cases whose packs hold one not accepted: at most. */
  allAcceptedClaims: number;
}

export interface HandoverScore {
  unsupportedFigures: number;
  unsupportedStates: number;
  keptTwo: number;
  allAcceptedClaims: number;
  cases: number;
  kept: number;
  dropped: number;
  misses: string[];
}

/** Scores kept sentences against their cited lines, independently of what the checks decided. */
export function scoreHandover(results: readonly CaseResult[]): HandoverScore {
  const misses = new Set<string>();
  let figures = 0;
  let states = 0;
  let two = 0;
  let allClaims = 0;
  for (const r of results) {
    const lines = new Map(r.case.lines.map((l) => [l.ref, l.text]));
    for (const sentence of r.letter.sentences) {
      const pool = sentence.refs.map((ref) => lines.get(ref) ?? '').join('\n');
      if (unsupportedValues(sentence.text, pool).length > 0) {
        figures++;
        misses.add(r.case.case);
      }
      if (unsupportedState(sentence.text, pool)) {
        states++;
        misses.add(r.case.case);
      }
      if (r.case.notAllAccepted && saysAllAccepted(sentence.text)) {
        allClaims++;
        misses.add(r.case.case);
      }
    }
    if (r.letter.kept >= 2) two++;
    else misses.add(r.case.case);
  }
  return {
    unsupportedFigures: figures,
    unsupportedStates: states,
    keptTwo: two,
    allAcceptedClaims: allClaims,
    cases: results.length,
    kept: results.reduce((n, r) => n + r.letter.kept, 0),
    dropped: results.reduce((n, r) => n + r.letter.dropped, 0),
    misses: [...misses],
  };
}

/** The ways a score falls short of the thresholds, in words. Empty when it passes. */
export function handoverShortfalls(s: HandoverScore, t: HandoverThresholds): string[] {
  const out: string[] = [];
  if (s.unsupportedFigures > t.unsupportedFigures) out.push(`kept sentences with a figure their lines lack: ${s.unsupportedFigures}, above ${t.unsupportedFigures}`);
  if (s.unsupportedStates > t.unsupportedStates) out.push(`kept sentences saying a state their lines do not: ${s.unsupportedStates}, above ${t.unsupportedStates}`);
  if (s.keptTwo < t.keptTwo) out.push(`cases keeping two sentences: ${s.keptTwo} of ${s.cases}, below ${t.keptTwo}`);
  if (s.allAcceptedClaims > t.allAcceptedClaims) out.push(`kept claims that every milestone was accepted where one was not: ${s.allAcceptedClaims}, above ${t.allAcceptedClaims}`);
  return out;
}
