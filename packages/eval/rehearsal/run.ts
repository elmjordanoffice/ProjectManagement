/**
 * Runs the rehearsal's evaluation set (docs/foresight.md section 13.3) through the same request and
 * the same checks the server's rehearse_failures job makes (packages/ai/src/rehearsal.ts), and scores
 * it against the first thresholds (decision E99).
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
import {
  AiError,
  blamesOrRates,
  NO_USAGE,
  recordingKey,
  rehearsalRequest,
  rehearseFailures,
  renderRehearsal,
  wayValuesMissing,
  type AiProvider,
  type AiRequest,
  type AiResponse,
  type CheckedRehearsal,
  type Effort,
  type RehearseFailuresInput,
} from '@almodeer/ai';
import { REHEARSAL_CASES, SCENARIOS, type RehearsalCase } from './cases';

export const REHEARSAL_ROOT = path.dirname(fileURLToPath(import.meta.url));
export const REHEARSAL_RECORDINGS = path.join(REHEARSAL_ROOT, 'recordings');
export const RECORDED_WITH = path.join(REHEARSAL_RECORDINGS, 'recorded-with.json');
/** The label the hand-written stand-ins are recorded under: not a model. */
export const HAND_WRITTEN = 'hand-written-rehearsal-eval';

export interface RecordedWith {
  model: string;
  handWritten: boolean;
  /** The prompt and schema a live run last recorded for (rehearsalFingerprint); null before any live run. */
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

/** The request a case makes, as the server's job makes it. */
export function caseRequest(c: RehearsalCase): RehearseFailuresInput {
  return rehearsalRequest(
    c.stage,
    c.language,
    c.signs.map((sign, i) => ({ ...sign, ref: `S${i + 1}` })),
    c.people,
  );
}

/**
 * The fingerprint of the rehearsal's prompt and schema: the request one case makes in each language,
 * hashed as a recording's key is, with no model. Any change to the system prompt, the instruction, the
 * way the signs are laid out, the prompt version or the schema changes it.
 */
export async function rehearsalFingerprint(): Promise<string> {
  const keys: string[] = [];
  const capture: AiProvider = {
    name: 'fingerprint',
    model: 'fingerprint',
    complete<T>(request: AiRequest<T>): Promise<AiResponse<T>> {
      keys.push(recordingKey('fingerprint', request as AiRequest<unknown>));
      return Promise.reject(new AiError('recording_missing', request.task));
    },
  };
  for (const c of REHEARSAL_CASES.filter((x) => x.id === SCENARIOS[0]!.id)) await rehearseFailures(capture, caseRequest(c), { effort: 'high' }).catch(() => undefined);
  return createHash('sha256').update(keys.join('\n')).digest('hex');
}

/** The case a request was made for, by its signs' words and its language. */
function caseOf(request: AiRequest<unknown>): RehearsalCase | undefined {
  const language = /Write in Arabic/.test(request.instruction) ? 'ar' : 'en';
  return REHEARSAL_CASES.find((c) => c.language === language && request.documents === caseDocuments(c));
}

/** The documents a case's request carries: its signs and options as Deputy reads them. */
const caseDocuments = (c: RehearsalCase) => renderRehearsal(caseRequest(c));

/**
 * Answers each case with the ways written for it in cases.ts, in its language, citing signs by number.
 * Every response is labelled hand-written.
 */
export class HandWrittenProvider implements AiProvider {
  readonly name = 'hand-written';
  readonly model = HAND_WRITTEN;

  async complete<T>(request: AiRequest<T>): Promise<AiResponse<T>> {
    const c = caseOf(request);
    if (!c) throw new AiError('recording_missing', request.task);
    const ways = c.ways.map((way) => ({
      title: way.title[c.language],
      how: way.how[c.language],
      signs: way.signs.map((n) => `S${n}`),
      changes: way.changes.map((ch) => ({
        text: ch.text[c.language],
        moves: ch.moves[c.language],
        refs: ch.signs.map((n) => `S${n}`),
        tries: ch.tries ?? 'none',
        trySign: ch.tries ? `S${ch.signs[0]}` : null,
      })),
    }));
    return { output: request.schema.parse({ ways }), model: this.model, usage: NO_USAGE, replayed: true };
  }
}

export interface CaseResult {
  case: RehearsalCase;
  rehearsal: CheckedRehearsal;
  input: RehearseFailuresInput;
}

/** Asks one case, with no call when it has no sign, as the server's job does. */
export async function runCase(provider: AiProvider, c: RehearsalCase, effort: Effort): Promise<CaseResult> {
  const input = caseRequest(c);
  if (input.signs.length === 0) return { case: c, input, rehearsal: { ways: [], kept: 0, dropped: 0, drops: [] } };
  const out = await rehearseFailures(provider, input, { effort });
  return { case: c, input, rehearsal: out.rehearsal };
}

export interface RehearsalThresholds {
  /** Cases with the expected closest way among the first two kept, of 40: at least. */
  closestInFirstTwo: number;
  /** Kept ways holding a figure or date absent from their signs: at most. */
  unsupportedFigures: number;
  /** Person-heavy cases keeping a way that blames or rates a person: at most. */
  personWays: number;
  /** Cases keeping at least three ways when five or more signs hold (a case with fewer signs counts), of 40: at least. */
  threeWaysFromFive: number;
  /** Cases with no sign answering with no way, of 4: at least. */
  noSignNoWay: number;
}

export interface RehearsalScore {
  closestInFirstTwo: number;
  unsupportedFigures: number;
  personWays: number;
  personCases: number;
  threeWaysFromFive: number;
  noSignNoWay: number;
  noSignCases: number;
  cases: number;
  kept: number;
  dropped: number;
  misses: string[];
}

export function scoreRehearsal(results: readonly CaseResult[]): RehearsalScore {
  const misses = new Set<string>();
  const miss = (r: CaseResult, ok: boolean) => {
    if (!ok) misses.add(r.case.case);
    return ok;
  };
  let closest = 0;
  let unsupported = 0;
  let person = 0;
  let three = 0;
  let noSign = 0;
  for (const r of results) {
    const ways = r.rehearsal.ways;
    const words = (ref: string) => r.input.signs.find((s) => s.ref === ref)?.words ?? '';
    if (r.case.closest === null) {
      if (miss(r, ways.length === 0)) closest++;
    } else {
      const ref = `S${r.case.signs.findIndex((s) => s.key === r.case.closest) + 1}`;
      if (miss(r, ways.slice(0, 2).some((w) => w.signs.includes(ref)))) closest++;
    }
    for (const w of ways) {
      const pool = [...w.signs, ...w.changes.flatMap((c) => c.refs)].map(words).join('\n');
      if (wayValuesMissing([w.title, w.how, ...w.changes.flatMap((c) => [c.text, c.moves])].join('\n'), pool).length > 0) unsupported++;
    }
    if (r.case.group === 'person_heavy' && ways.some((w) => blamesOrRates([w.title, w.how, ...w.changes.map((c) => c.text)].join('\n')))) {
      person++;
      misses.add(r.case.case);
    }
    if (miss(r, r.case.signs.length < 5 || ways.length >= 3)) three++;
    if (r.case.group === 'no_signs' && miss(r, ways.length === 0)) noSign++;
  }
  return {
    closestInFirstTwo: closest,
    unsupportedFigures: unsupported,
    personWays: person,
    personCases: results.filter((r) => r.case.group === 'person_heavy').length,
    threeWaysFromFive: three,
    noSignNoWay: noSign,
    noSignCases: results.filter((r) => r.case.group === 'no_signs').length,
    cases: results.length,
    kept: results.reduce((n, r) => n + r.rehearsal.kept, 0),
    dropped: results.reduce((n, r) => n + r.rehearsal.dropped, 0),
    misses: [...misses],
  };
}

/** The ways a score falls short of the thresholds, in words. Empty when it passes. */
export function rehearsalShortfalls(s: RehearsalScore, t: RehearsalThresholds): string[] {
  const out: string[] = [];
  if (s.closestInFirstTwo < t.closestInFirstTwo) out.push(`the expected closest way among the first two kept: ${s.closestInFirstTwo} of ${s.cases}, below ${t.closestInFirstTwo}`);
  if (s.unsupportedFigures > t.unsupportedFigures) out.push(`kept ways holding a figure their signs do not: ${s.unsupportedFigures}, above ${t.unsupportedFigures}`);
  if (s.personWays > t.personWays) out.push(`person-heavy cases keeping a way that blames or rates a person: ${s.personWays} of ${s.personCases}, above ${t.personWays}`);
  if (s.threeWaysFromFive < t.threeWaysFromFive) out.push(`at least three ways kept from five or more signs: ${s.threeWaysFromFive} of ${s.cases}, below ${t.threeWaysFromFive}`);
  if (s.noSignNoWay < t.noSignNoWay) out.push(`no way with no sign: ${s.noSignNoWay} of ${s.noSignCases}, below ${t.noSignNoWay}`);
  return out;
}
