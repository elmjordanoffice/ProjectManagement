/**
 * Runs the closure pack letter's evaluation set (docs/closure-and-portfolio.md section 11.2) and fails if it
 * falls short of the thresholds in thresholds.json ("handover").
 *
 *   pnpm --filter @almodeer/eval handover                replays the recordings: fast, free, repeatable (CI)
 *   pnpm --filter @almodeer/eval handover:record         calls the model with ANTHROPIC_API_KEY and AI_MODEL, records every
 *                                                        response and fails unless the thresholds are met
 *   pnpm --filter @almodeer/eval handover --live         calls the model without recording (the nightly check)
 *   pnpm --filter @almodeer/eval handover:hand-written   records the hand-written stand-ins of handover/cases.ts, labelled
 *                                                        hand-written, once, when the set is added; refused once any
 *                                                        recording is there
 *
 * A change to the prompt or the schema changes every recording's key, so the replay finds none and fails
 * until the recordings are made again, and the hand-written stand-ins are not recorded again: only a live run
 * makes them. recorded-with.json keeps the fingerprint of the prompt and the schema a live run last recorded,
 * null until one has; once set, a change fails here and in CI until a live run records again (README.md).
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { AiError, AnthropicProvider, EFFORTS, RecordingProvider, ReplayProvider, type AiProvider, type Effort } from '@almodeer/ai';
import { HANDOVER_CASES } from '../handover/cases';
import {
  HANDOVER_RECORDINGS,
  handoverFingerprint,
  handoverShortfalls,
  HAND_WRITTEN,
  handWrittenRefusal,
  HandWrittenProvider,
  nextRecordedWith,
  recordingCount,
  RECORDED_WITH,
  recordedWith,
  runCase,
  scoreHandover,
  type CaseResult,
  type HandoverThresholds,
} from '../handover/run';
import { ROOT } from '../src/run';

const args = process.argv.slice(2);
const record = args.includes('--record');
const live = args.includes('--live');
const handWritten = args.includes('--hand-written');
const out = (line = '') => process.stdout.write(`${line}\n`);
const effort = (process.env.AI_EFFORT?.trim() || 'medium') as Effort;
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
  provider = record ? new RecordingProvider(new AnthropicProvider(model), HANDOVER_RECORDINGS) : new AnthropicProvider(model);
} else if (handWritten) {
  const refusal = handWrittenRefusal(recordedWith(), recordingCount());
  if (refusal) {
    out(refusal);
    process.exit(1);
  }
  label = HAND_WRITTEN;
  provider = new RecordingProvider(new HandWrittenProvider(), HANDOVER_RECORDINGS);
} else {
  const recorded = recordedWith();
  if (!recorded) {
    out('No recordings. Make them with a live run: set ANTHROPIC_API_KEY and AI_MODEL and run `pnpm --filter @almodeer/eval handover:record`.');
    process.exit(1);
  }
  label = recorded.handWritten ? `${recorded.model} (hand-written stand-ins, not a model)` : recorded.model;
  provider = new ReplayProvider(recorded.model, HANDOVER_RECORDINGS);
  if (recorded.fingerprint !== null && recorded.fingerprint !== (await handoverFingerprint())) {
    out('The prompt or the schema changed since a live run last recorded the letter’s set. Hand-written stand-ins do not stand for it:');
    out('set ANTHROPIC_API_KEY and AI_MODEL and run `pnpm --filter @almodeer/eval handover:record`.');
    process.exit(1);
  }
}

if (record || handWritten) {
  // A new recording replaces every old one: recordings of a changed prompt would never be read again.
  rmSync(path.join(HANDOVER_RECORDINGS, 'draft_handover_letter'), { recursive: true, force: true });
  mkdirSync(HANDOVER_RECORDINGS, { recursive: true });
}

const results: CaseResult[] = [];
const missing: string[] = [];
for (const c of HANDOVER_CASES) {
  try {
    results.push(await runCase(provider, c, effort));
  } catch (error) {
    if (error instanceof AiError && error.code === 'recording_missing') missing.push(c.case);
    else throw error;
  }
}

if (missing.length > 0) {
  out(`No recorded responses for ${missing.length} of ${HANDOVER_CASES.length} cases (${missing.join(', ')}).`);
  out('A change to the prompt or the schema needs new recordings, made by a live run that meets the thresholds:');
  out('set ANTHROPIC_API_KEY and AI_MODEL and run `pnpm --filter @almodeer/eval handover:record`.');
  process.exit(1);
}

const score = scoreHandover(results);
const thresholds = (JSON.parse(readFileSync(path.join(ROOT, 'thresholds.json'), 'utf8')) as { handover: HandoverThresholds }).handover;
out(`The closure pack's letter, recorded with ${label}, ${results.length} cases, ${score.kept} sentences kept and ${score.dropped} dropped`);
out(`kept sentences with a figure their lines lack          ${score.unsupportedFigures}   (at most ${thresholds.unsupportedFigures})`);
out(`kept sentences saying a state their lines do not       ${score.unsupportedStates}   (at most ${thresholds.unsupportedStates})`);
out(`cases keeping two sentences or more                    ${score.keptTwo} of ${score.cases}   (at least ${thresholds.keptTwo})`);
out(`kept claims that every milestone was accepted wrongly  ${score.allAcceptedClaims}   (at most ${thresholds.allAcceptedClaims})`);
if (score.misses.length) out(`fell short: ${score.misses.join(', ')}`);

const short = handoverShortfalls(score, thresholds);
if (short.length) {
  out();
  for (const s of short) out(`Below threshold: ${s}`);
  process.exit(1);
}
if (record || handWritten) {
  const next = nextRecordedWith(recordedWith(), { label, handWritten, fingerprint: await handoverFingerprint() });
  writeFileSync(RECORDED_WITH, `${JSON.stringify(next, null, 2)}\n`);
}
