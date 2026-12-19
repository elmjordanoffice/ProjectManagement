/**
 * Runs Ask's evaluation set (docs/knowledge-and-archive.md section 18.7) and fails if it falls short
 * of the thresholds in thresholds.json ("ask").
 *
 *   pnpm --filter @almodeer/eval ask                replays the recordings: fast, free, repeatable (CI)
 *   pnpm --filter @almodeer/eval ask:record         calls the model with ANTHROPIC_API_KEY and AI_MODEL, records every
 *                                                   response and fails unless the thresholds are met
 *   pnpm --filter @almodeer/eval ask --live         calls the model without recording (the nightly check)
 *   pnpm --filter @almodeer/eval ask:hand-written   records the hand-written stand-ins of cases.ts, labelled
 *                                                   hand-written; refused once a live run's recordings are there
 *
 * A change to the prompt or the schema changes every recording's key, so the replay finds none and
 * fails until the recordings are made again. recorded-with.json keeps the fingerprint of the prompt and
 * the schema a live run last recorded; only a live run moves it, so re-recording the hand-written
 * stand-ins after a change still fails here and in CI until a live run (ask/README.md).
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { AiError, AnthropicProvider, EFFORTS, RecordingProvider, ReplayProvider, type AiProvider, type Effort } from '@almodeer/ai';
import { ASK_CASES } from '../ask/cases';
import {
  ASK_RECORDINGS,
  askFingerprint,
  askShortfalls,
  HAND_WRITTEN,
  HandWrittenProvider,
  nextRecordedWith,
  RECORDED_WITH,
  recordedWith,
  runCase,
  scoreAsk,
  type AskThresholds,
  type CaseResult,
} from '../ask/run';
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
  provider = record ? new RecordingProvider(new AnthropicProvider(model), ASK_RECORDINGS) : new AnthropicProvider(model);
} else if (handWritten) {
  if (recordedWith()?.handWritten === false) {
    out('The recordings are a live run’s. Hand-written stand-ins do not replace them: refresh them with `ask:record`.');
    process.exit(1);
  }
  label = HAND_WRITTEN;
  provider = new RecordingProvider(new HandWrittenProvider(), ASK_RECORDINGS);
} else {
  const recorded = recordedWith();
  if (!recorded) {
    out('No recordings. Make them with a live run: set ANTHROPIC_API_KEY and AI_MODEL and run `pnpm --filter @almodeer/eval ask:record`.');
    process.exit(1);
  }
  label = recorded.handWritten ? `${recorded.model} (hand-written stand-ins, not a model)` : recorded.model;
  provider = new ReplayProvider(recorded.model, ASK_RECORDINGS);
  if (recorded.fingerprint !== (await askFingerprint())) {
    out('The prompt or the schema changed since a live run last recorded Ask. Hand-written stand-ins do not stand for it:');
    out('set ANTHROPIC_API_KEY and AI_MODEL and run `pnpm --filter @almodeer/eval ask:record`.');
    process.exit(1);
  }
}

if (record || handWritten) {
  // A new recording replaces every old one: recordings of a changed prompt would never be read again.
  for (const task of ['ask_terms', 'ask_answer']) rmSync(path.join(ASK_RECORDINGS, task), { recursive: true, force: true });
  mkdirSync(ASK_RECORDINGS, { recursive: true });
}

const results: CaseResult[] = [];
const missing: string[] = [];
for (const c of ASK_CASES) {
  try {
    results.push(await runCase(provider, c, effort));
  } catch (error) {
    if (error instanceof AiError && error.code === 'recording_missing') missing.push(c.id);
    else throw error;
  }
}

if (missing.length > 0) {
  out(`No recorded responses for ${missing.length} of ${ASK_CASES.length} questions (${missing.join(', ')}).`);
  out('A change to the prompt or the schema needs new recordings, made by a live run that meets the thresholds:');
  out('set ANTHROPIC_API_KEY and AI_MODEL and run `pnpm --filter @almodeer/eval ask:record`.');
  process.exit(1);
}

const score = scoreAsk(results);
const thresholds = (JSON.parse(readFileSync(path.join(ROOT, 'thresholds.json'), 'utf8')) as { ask: AskThresholds }).ask;
out(`Ask, recorded with ${label}, ${results.length} questions`);
out(`answered with an expected item cited   ${score.answeredWithExpected} of ${score.answerable}   (at least ${thresholds.answeredWithExpected})`);
out(`kept sentences with unexpected values  ${score.unexpectedValues}   (at most ${thresholds.unexpectedValues})`);
out(`answers to questions not answerable    ${score.answeredUnanswerable} of ${score.unanswerable}   (at most ${thresholds.answeredUnanswerable})`);
out(`refusals of the right kind             ${score.refusals} of ${score.refusable}   (at least ${thresholds.refusals})`);
out(`reader-limited read as nothing found   ${score.readerLimited} of ${score.limited}   (at least ${thresholds.readerLimited})`);
if (score.misses.length) out(`fell short: ${score.misses.join(', ')}`);

const short = askShortfalls(score, thresholds);
if (short.length) {
  out();
  for (const s of short) out(`Below threshold: ${s}`);
  process.exit(1);
}
if (record || handWritten) {
  const next = nextRecordedWith(recordedWith(), { label, handWritten, fingerprint: await askFingerprint() });
  writeFileSync(RECORDED_WITH, `${JSON.stringify(next, null, 2)}\n`);
}
