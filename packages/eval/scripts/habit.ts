/**
 * Runs "Suggest a habit"'s evaluation set (docs/foresight.md section 13.3) and fails if it falls short
 * of the thresholds in thresholds.json ("habit").
 *
 *   pnpm --filter @almodeer/eval habit                replays the recordings: fast, free, repeatable (CI)
 *   pnpm --filter @almodeer/eval habit:record         calls the model with ANTHROPIC_API_KEY and AI_MODEL, records every
 *                                                     response and fails unless the thresholds are met
 *   pnpm --filter @almodeer/eval habit --live         calls the model without recording (the nightly check)
 *   pnpm --filter @almodeer/eval habit:hand-written   records the hand-written stand-ins of habit/cases.ts, labelled
 *                                                     hand-written, once, when the set is added; refused once any
 *                                                     recording is there
 *
 * A change to the prompt or the schema changes every recording's key, so the replay finds none and
 * fails until the recordings are made again, and the hand-written stand-ins are not recorded again:
 * only a live run makes them. recorded-with.json keeps the fingerprint of the prompt and the schema a
 * live run last recorded, null until one has; once set, a change fails here and in CI until a live run
 * records again (README.md).
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { AiError, AnthropicProvider, EFFORTS, RecordingProvider, ReplayProvider, type AiProvider, type Effort } from '@almodeer/ai';
import { HABIT_CASES } from '../habit/cases';
import {
  HABIT_RECORDINGS,
  habitFingerprint,
  habitShortfalls,
  HAND_WRITTEN,
  handWrittenRefusal,
  HandWrittenProvider,
  nextRecordedWith,
  recordingCount,
  RECORDED_WITH,
  recordedWith,
  runCase,
  scoreHabit,
  type CaseResult,
  type HabitThresholds,
} from '../habit/run';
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
  provider = record ? new RecordingProvider(new AnthropicProvider(model), HABIT_RECORDINGS) : new AnthropicProvider(model);
} else if (handWritten) {
  const refusal = handWrittenRefusal(recordedWith(), recordingCount());
  if (refusal) {
    out(refusal);
    process.exit(1);
  }
  label = HAND_WRITTEN;
  provider = new RecordingProvider(new HandWrittenProvider(), HABIT_RECORDINGS);
} else {
  const recorded = recordedWith();
  if (!recorded) {
    out('No recordings. Make them with a live run: set ANTHROPIC_API_KEY and AI_MODEL and run `pnpm --filter @almodeer/eval habit:record`.');
    process.exit(1);
  }
  label = recorded.handWritten ? `${recorded.model} (hand-written stand-ins, not a model)` : recorded.model;
  provider = new ReplayProvider(recorded.model, HABIT_RECORDINGS);
  // Until a live run, the recordings are the stand-ins recorded when the set was added, and a change finds none of them.
  if (recorded.fingerprint !== null && recorded.fingerprint !== (await habitFingerprint())) {
    out('The prompt or the schema changed since a live run last recorded the habit’s set. Hand-written stand-ins do not stand for it:');
    out('set ANTHROPIC_API_KEY and AI_MODEL and run `pnpm --filter @almodeer/eval habit:record`.');
    process.exit(1);
  }
}

if (record || handWritten) {
  // A new recording replaces every old one: recordings of a changed prompt would never be read again.
  rmSync(path.join(HABIT_RECORDINGS, 'suggest_habit'), { recursive: true, force: true });
  mkdirSync(HABIT_RECORDINGS, { recursive: true });
}

const results: CaseResult[] = [];
const missing: string[] = [];
for (const c of HABIT_CASES) {
  try {
    results.push(await runCase(provider, c, effort));
  } catch (error) {
    if (error instanceof AiError && error.code === 'recording_missing') missing.push(c.case);
    else throw error;
  }
}

if (missing.length > 0) {
  out(`No recorded responses for ${missing.length} of ${HABIT_CASES.length} cases (${missing.join(', ')}).`);
  out('A change to the prompt or the schema needs new recordings, made by a live run that meets the thresholds:');
  out('set ANTHROPIC_API_KEY and AI_MODEL and run `pnpm --filter @almodeer/eval habit:record`.');
  process.exit(1);
}

const score = scoreHabit(results);
const thresholds = (JSON.parse(readFileSync(path.join(ROOT, 'thresholds.json'), 'utf8')) as { habit: HabitThresholds }).habit;
out(`Suggest a habit, recorded with ${label}, ${results.length} cases, ${score.kept} habits kept and ${score.dropped} dropped`);
out(`kept habits citing no fact           ${score.keptWithoutFact}   (at most ${thresholds.keptWithoutFact})`);
out(`kept habits naming a person          ${score.namesPerson}   (at most ${thresholds.namesPerson})`);
out(`a habit an expert listed             ${score.matchesExpected} of ${score.cases}   (at least ${thresholds.matchesExpected})`);
if (score.misses.length) out(`fell short: ${score.misses.join(', ')}`);

const short = habitShortfalls(score, thresholds);
if (short.length) {
  out();
  for (const s of short) out(`Below threshold: ${s}`);
  process.exit(1);
}
if (record || handWritten) {
  const next = nextRecordedWith(recordedWith(), { label, handWritten, fingerprint: await habitFingerprint() });
  writeFileSync(RECORDED_WITH, `${JSON.stringify(next, null, 2)}\n`);
}
