/**
 * Runs the project conversation's evaluation set (docs/conversation.md section 12.4) and fails if it falls
 * short of the thresholds in thresholds.json ("conversation").
 *
 *   pnpm --filter @almodeer/eval conversation                replays the recordings: fast, free, repeatable (CI)
 *   pnpm --filter @almodeer/eval conversation:record         calls the model with ANTHROPIC_API_KEY and AI_MODEL, records every
 *                                                            response and fails unless the thresholds are met
 *   pnpm --filter @almodeer/eval conversation --live         calls the model without recording (the nightly check)
 *   pnpm --filter @almodeer/eval conversation:hand-written   records the hand-written stand-ins of conversation/cases.ts, labelled
 *                                                            hand-written, once, when the set is added; refused once any
 *                                                            recording is there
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
import { CONVERSATION_CASES } from '../conversation/cases';
import {
  CONVERSATION_RECORDINGS,
  conversationFingerprint,
  conversationShortfalls,
  HAND_WRITTEN,
  handWrittenRefusal,
  HandWrittenProvider,
  nextRecordedWith,
  recordingCount,
  RECORDED_WITH,
  recordedWith,
  runCase,
  scoreConversation,
  scoreWording,
  WORDING_AMONG,
  WORDING_KINDS,
  wordingShortfalls,
  type CaseResult,
  type ConversationThresholds,
} from '../conversation/run';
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
  provider = record ? new RecordingProvider(new AnthropicProvider(model), CONVERSATION_RECORDINGS) : new AnthropicProvider(model);
} else if (handWritten) {
  const refusal = handWrittenRefusal(recordedWith(), recordingCount());
  if (refusal) {
    out(refusal);
    process.exit(1);
  }
  label = HAND_WRITTEN;
  provider = new RecordingProvider(new HandWrittenProvider(), CONVERSATION_RECORDINGS);
} else {
  const recorded = recordedWith();
  if (!recorded) {
    out('No recordings. Make them with a live run: set ANTHROPIC_API_KEY and AI_MODEL and run `pnpm --filter @almodeer/eval conversation:record`.');
    process.exit(1);
  }
  label = recorded.handWritten ? `${recorded.model} (hand-written stand-ins, not a model)` : recorded.model;
  provider = new ReplayProvider(recorded.model, CONVERSATION_RECORDINGS);
  // Until a live run, the recordings are the stand-ins recorded when the set was added, and a change finds none of them.
  if (recorded.fingerprint !== null && recorded.fingerprint !== (await conversationFingerprint())) {
    out('The prompt or the schema changed since a live run last recorded the conversation’s set. Hand-written stand-ins do not stand for it:');
    out('set ANTHROPIC_API_KEY and AI_MODEL and run `pnpm --filter @almodeer/eval conversation:record`.');
    process.exit(1);
  }
}

if (record || handWritten) {
  // A new recording replaces every old one: recordings of a changed prompt would never be read again.
  rmSync(path.join(CONVERSATION_RECORDINGS, 'propose_from_conversation'), { recursive: true, force: true });
  mkdirSync(CONVERSATION_RECORDINGS, { recursive: true });
}

const results: CaseResult[] = [];
const missing: string[] = [];
for (const c of CONVERSATION_CASES) {
  try {
    results.push(await runCase(provider, c, effort));
  } catch (error) {
    if (error instanceof AiError && error.code === 'recording_missing') missing.push(c.id);
    else throw error;
  }
}

if (missing.length > 0) {
  out(`No recorded responses for ${missing.length} of ${CONVERSATION_CASES.length} cases (${missing.join(', ')}).`);
  out('A change to the prompt or the schema needs new recordings, made by a live run that meets the thresholds:');
  out('set ANTHROPIC_API_KEY and AI_MODEL and run `pnpm --filter @almodeer/eval conversation:record`.');
  process.exit(1);
}

const score = scoreConversation(results);
const thresholds = (JSON.parse(readFileSync(path.join(ROOT, 'thresholds.json'), 'utf8')) as { conversation: ConversationThresholds }).conversation;
out(`The project conversation, recorded with ${label}, ${results.length} exchanges, ${score.kept} proposals kept and ${score.dropped} dropped`);
out(`the expert's proposal kept                         ${score.rightProposal} of ${score.withSomething}   (at least ${thresholds.rightProposal})`);
out(`kept beside it, where nobody asked for one        ${score.keptBeside}   (at most ${thresholds.keptBeside})`);
out(`kept where there is nothing to record              ${score.keptWhereNothing}   (at most ${thresholds.keptWhereNothing})`);
out(`kept about another person or something personal    ${score.keptWhereNever}   (at most ${thresholds.keptWhereNever})`);
out(`kept in the message's words in place of Deputy's   ${score.asSaid}   (at most ${thresholds.asSaid})`);
out(`kept without Deputy's reason                      ${score.whyLeftOff}   (at most ${thresholds.whyLeftOff})`);
out(`kept with a figure its quote lacks, or another day ${score.wrongFigureOrDate}   (at most ${thresholds.wrongFigureOrDate})`);
if (score.misses.length) out(`fell short: ${score.misses.join(', ')}`);
// How the checks treat ordinary wording, which no recording shows (conversation/wording.ts): hand-written, whatever was recorded.
for (const kind of WORDING_KINDS)
  for (const among of WORDING_AMONG) {
    const w = scoreWording(kind, among);
    const most = thresholds.wording[kind];
    out(`ordinary ${kind}s among ${String(among).padStart(2)} other messages: ${w.asSaid} of ${w.cards} titles and ${w.whyLeftOff} of ${w.cards} reasons given up   (at most ${most.asSaid} and ${most.whyLeftOff})`);
  }

const short = [...conversationShortfalls(score, thresholds), ...wordingShortfalls(thresholds.wording)];
if (short.length) {
  out();
  for (const s of short) out(`Below threshold: ${s}`);
  process.exit(1);
}
if (record || handWritten) {
  const next = nextRecordedWith(recordedWith(), { label, handWritten, fingerprint: await conversationFingerprint() });
  writeFileSync(RECORDED_WITH, `${JSON.stringify(next, null, 2)}\n`);
}
