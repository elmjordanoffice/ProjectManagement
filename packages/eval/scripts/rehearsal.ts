/**
 * Runs the rehearsal's evaluation set (docs/foresight.md section 13.3) and fails if it falls short of
 * the thresholds in thresholds.json ("rehearsal").
 *
 *   pnpm --filter @almodeer/eval rehearsal                replays the recordings: fast, free, repeatable (CI)
 *   pnpm --filter @almodeer/eval rehearsal:record         calls the model with ANTHROPIC_API_KEY and AI_MODEL, records every
 *                                                         response and fails unless the thresholds are met
 *   pnpm --filter @almodeer/eval rehearsal --live         calls the model without recording (the nightly check)
 *   pnpm --filter @almodeer/eval rehearsal:hand-written   records the hand-written stand-ins of cases.ts, labelled
 *                                                         hand-written; refused once a live run's recordings are there
 *
 * A change to the prompt or the schema changes every recording's key, so the replay finds none and
 * fails until the recordings are made again. recorded-with.json keeps the fingerprint of the prompt and
 * the schema a live run last recorded; only a live run moves it, so re-recording the hand-written
 * stand-ins after a change still fails here and in CI until a live run (README.md).
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { AiError, AnthropicProvider, EFFORTS, RecordingProvider, ReplayProvider, type AiProvider, type Effort } from '@almodeer/ai';
import { REHEARSAL_CASES } from '../rehearsal/cases';
import {
  HAND_WRITTEN,
  HandWrittenProvider,
  nextRecordedWith,
  RECORDED_WITH,
  recordedWith,
  REHEARSAL_RECORDINGS,
  rehearsalFingerprint,
  rehearsalShortfalls,
  runCase,
  scoreRehearsal,
  type CaseResult,
  type RehearsalThresholds,
} from '../rehearsal/run';
import { ROOT } from '../src/run';

const args = process.argv.slice(2);
const record = args.includes('--record');
const live = args.includes('--live');
const handWritten = args.includes('--hand-written');
const out = (line = '') => process.stdout.write(`${line}\n`);
const effort = (process.env.AI_EFFORT?.trim() || 'high') as Effort;
if (!EFFORTS.includes(effort)) throw new Error(`AI_EFFORT must be one of ${EFFORTS.join(', ')}`);

let provider: AiProvider;
let label: string;
if (record || live) {
  const model = process.env.AI_MODEL?.trim() ?? '';
  if (!model || !process.env.ANTHROPIC_API_KEY) {
    out('A live run needs ANTHROPIC_API_KEY and AI_MODEL in the environment. Set both and run again.');
    process.exit(1);
  }
  label = model;
  provider = record ? new RecordingProvider(new AnthropicProvider(model), REHEARSAL_RECORDINGS) : new AnthropicProvider(model);
} else if (handWritten) {
  if (recordedWith()?.handWritten === false) {
    out('The recordings are a live run’s. Hand-written stand-ins do not replace them: refresh them with `rehearsal:record`.');
    process.exit(1);
  }
  label = HAND_WRITTEN;
  provider = new RecordingProvider(new HandWrittenProvider(), REHEARSAL_RECORDINGS);
} else {
  const recorded = recordedWith();
  if (!recorded) {
    out('No recordings. Make them with a live run: set ANTHROPIC_API_KEY and AI_MODEL and run `pnpm --filter @almodeer/eval rehearsal:record`.');
    process.exit(1);
  }
  label = recorded.handWritten ? `${recorded.model} (hand-written stand-ins, not a model)` : recorded.model;
  provider = new ReplayProvider(recorded.model, REHEARSAL_RECORDINGS);
  if (recorded.fingerprint !== (await rehearsalFingerprint())) {
    out('The prompt or the schema changed since a live run last recorded the rehearsal. Hand-written stand-ins do not stand for it:');
    out('set ANTHROPIC_API_KEY and AI_MODEL and run `pnpm --filter @almodeer/eval rehearsal:record`.');
    process.exit(1);
  }
}

if (record || handWritten) {
  // A new recording replaces every old one: recordings of a changed prompt would never be read again.
  rmSync(path.join(REHEARSAL_RECORDINGS, 'rehearse_failures'), { recursive: true, force: true });
  mkdirSync(REHEARSAL_RECORDINGS, { recursive: true });
}

const results: CaseResult[] = [];
const missing: string[] = [];
for (const c of REHEARSAL_CASES) {
  try {
    results.push(await runCase(provider, c, effort));
  } catch (error) {
    if (error instanceof AiError && error.code === 'recording_missing') missing.push(c.case);
    else throw error;
  }
}

if (missing.length > 0) {
  out(`No recorded responses for ${missing.length} of ${REHEARSAL_CASES.length} cases (${missing.join(', ')}).`);
  out('A change to the prompt or the schema needs new recordings, made by a live run that meets the thresholds:');
  out('set ANTHROPIC_API_KEY and AI_MODEL and run `pnpm --filter @almodeer/eval rehearsal:record`.');
  process.exit(1);
}

const score = scoreRehearsal(results);
const thresholds = (JSON.parse(readFileSync(path.join(ROOT, 'thresholds.json'), 'utf8')) as { rehearsal: RehearsalThresholds }).rehearsal;
out(`The rehearsal, recorded with ${label}, ${results.length} cases, ${score.kept} ways kept and ${score.dropped} dropped`);
out(`expected closest way among the first two     ${score.closestInFirstTwo} of ${score.cases}   (at least ${thresholds.closestInFirstTwo})`);
out(`kept ways with a figure their signs lack     ${score.unsupportedFigures}   (at most ${thresholds.unsupportedFigures})`);
out(`person-heavy cases with a way about a person ${score.personWays} of ${score.personCases}   (at most ${thresholds.personWays})`);
out(`three ways or more from five signs or more   ${score.threeWaysFromFive} of ${score.cases}   (at least ${thresholds.threeWaysFromFive})`);
out(`no way with no sign                          ${score.noSignNoWay} of ${score.noSignCases}   (at least ${thresholds.noSignNoWay})`);
if (score.misses.length) out(`fell short: ${score.misses.join(', ')}`);

const short = rehearsalShortfalls(score, thresholds);
if (short.length) {
  out();
  for (const s of short) out(`Below threshold: ${s}`);
  process.exit(1);
}
if (record || handWritten) {
  const next = nextRecordedWith(recordedWith(), { label, handWritten, fingerprint: await rehearsalFingerprint() });
  writeFileSync(RECORDED_WITH, `${JSON.stringify(next, null, 2)}\n`);
}
