/**
 * The closure pack letter's evaluation set in CI (docs/closure-and-portfolio.md section 11.2): its shape, the
 * recordings replayed against the thresholds, the guard that a change to the prompt or the schema fails until
 * a live run records again (and that re-recording the hand-written stand-ins cannot satisfy it), and the score
 * counting what falls short. The recordings are the hand-written stand-ins until a live run records the
 * model's (`pnpm --filter @almodeer/eval handover:record`, with ANTHROPIC_API_KEY and AI_MODEL).
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { AiError, HANDOVER_PROMPT_VERSIONS, HANDOVER_SYSTEM, HandoverLetterOutput, handoverInstruction, renderHandoverLines, ReplayProvider } from '@almodeer/ai';
import { HANDOVER_CASES } from '../handover/cases';
import {
  caseInput,
  HANDOVER_RECORDINGS,
  handoverFingerprint,
  handoverShortfalls,
  handWrittenRefusal,
  HandWrittenProvider,
  nextRecordedWith,
  recordedWith,
  recordingCount,
  runCase,
  scoreHandover,
  type CaseResult,
  type HandoverThresholds,
} from '../handover/run';
import { ROOT } from './run';

const thresholds = (JSON.parse(readFileSync(path.join(ROOT, 'thresholds.json'), 'utf8')) as { handover: HandoverThresholds }).handover;

describe('the closure pack letter’s evaluation set', () => {
  it('holds 24 cases, 12 in English and 12 in Arabic, four of them a pack with a milestone not accepted', () => {
    expect(HANDOVER_CASES).toHaveLength(24);
    expect(new Set(HANDOVER_CASES.map((c) => c.case)).size).toBe(24);
    expect([HANDOVER_CASES.filter((c) => c.language === 'en').length, HANDOVER_CASES.filter((c) => c.language === 'ar').length]).toEqual([12, 12]);
    expect(HANDOVER_CASES.filter((c) => c.notAllAccepted).map((c) => c.case)).toEqual(['p04-en', 'p04-ar', 'p05-en', 'p05-ar']);
    for (const c of HANDOVER_CASES) expect([c.case, c.lines[0]!.kind, c.lines.some((l) => l.kind === 'milestone')]).toEqual([c.case, 'heading', true]);
  });

  it('has hand-written stand-ins the checks keep, except those written to be dropped', async () => {
    const provider = new HandWrittenProvider();
    const dropped: [string, string][] = [];
    for (const c of HANDOVER_CASES) {
      const r = await runCase(provider, c, 'medium');
      for (const why of r.letter.drops) dropped.push([c.case, why]);
    }
    expect(dropped).toEqual([
      // "This pack hands over the clinic queue screens…" cites the heading alone, which licenses no state since the
      // review of Phase 5 (finding 3): the stand-ins are unchanged, the checks drop it.
      ['p01-en', 'state_word'],
      ['p01-ar', 'state_word'],
      ['p03-en', 'unsupported_value'],
      ['p03-ar', 'unsupported_value'],
      ['p04-en', 'all_accepted'],
      ['p04-ar', 'all_accepted'],
      ['p05-en', 'all_accepted'],
      ['p05-ar', 'all_accepted'],
      ['p07-en', 'state_word'],
      ['p07-ar', 'state_word'],
      ['p08-en', 'instruction'],
      ['p08-ar', 'instruction'],
      ['p11-en', 'person'],
      ['p11-ar', 'person'],
    ]);
  });

  it('replays its recordings and meets the thresholds', async () => {
    const recorded = recordedWith();
    expect(recorded).not.toBeNull();
    const provider = new ReplayProvider(recorded!.model, HANDOVER_RECORDINGS);
    const results: CaseResult[] = [];
    for (const c of HANDOVER_CASES) results.push(await runCase(provider, c, 'medium'));
    expect(handoverShortfalls(scoreHandover(results), thresholds)).toEqual([]);
  });

  it('finds no recording for a changed prompt or schema, and refuses to record the hand-written stand-ins again, so only a live run satisfies the guard', async () => {
    const recorded = recordedWith()!;
    const provider = new ReplayProvider(recorded.model, HANDOVER_RECORDINGS);
    const c = HANDOVER_CASES[0]!;
    const request = {
      task: 'draft_handover_letter',
      promptVersion: HANDOVER_PROMPT_VERSIONS.draft_handover_letter,
      system: HANDOVER_SYSTEM,
      documents: renderHandoverLines(caseInput(c)),
      instruction: handoverInstruction(c.language),
      schema: HandoverLetterOutput,
      effort: 'medium' as const,
      maxTokens: 2000,
    };
    await expect(provider.complete(request)).resolves.toBeDefined();
    for (const changed of [{ ...request, system: `${HANDOVER_SYSTEM}\n9. Be brief.` }, { ...request, promptVersion: `${request.promptVersion}-b` }, { ...request, schema: HandoverLetterOutput.extend({ extra: HandoverLetterOutput.shape.sentences }) }]) {
      const e = await provider.complete(changed).catch((x: unknown) => x);
      expect(e instanceof AiError && e.code).toBe('recording_missing');
    }
    expect(recordingCount()).toBe(24);
    expect(handWrittenRefusal(recorded, recordingCount())).toMatch(/recorded once/);
    expect(handWrittenRefusal({ model: 'a-model', handWritten: false, fingerprint: 'f' }, 0)).toMatch(/live run’s/);
    expect(handWrittenRefusal(null, 0)).toBeNull();
    if (recorded.fingerprint !== null) expect(recorded.fingerprint).toBe(await handoverFingerprint());
    else expect(recorded.handWritten).toBe(true);
  });

  it('lets only a live run move the fingerprint: re-recording the hand-written stand-ins keeps the old one', () => {
    const before = { model: 'a-model', handWritten: false, fingerprint: 'old' };
    expect(nextRecordedWith(before, { label: 'hand-written-handover-eval', handWritten: true, fingerprint: 'new' })).toEqual({ model: 'hand-written-handover-eval', handWritten: true, fingerprint: 'old' });
    expect(nextRecordedWith(null, { label: 'hand-written-handover-eval', handWritten: true, fingerprint: 'new' })).toEqual({ model: 'hand-written-handover-eval', handWritten: true, fingerprint: null });
    expect(nextRecordedWith(before, { label: 'b-model', handWritten: false, fingerprint: 'new' })).toEqual({ model: 'b-model', handWritten: false, fingerprint: 'new' });
  });

  it('counts what falls short: a kept figure its lines lack, a state they do not say, every milestone claimed accepted, and too few sentences', async () => {
    const provider = new HandWrittenProvider();
    const pick = async (id: string) => runCase(provider, HANDOVER_CASES.find((c) => c.case === id)!, 'medium');
    const p01 = await pick('p01-en');
    const p04 = await pick('p04-ar');
    const results: CaseResult[] = [
      { ...p01, letter: { ...p01.letter, sentences: [...p01.letter.sentences, { text: 'The screens now serve 14 clinics.', refs: ['H1'] }, { text: 'The operating guide was signed.', refs: ['H3'] }] } },
      { ...p04, letter: { ...p04.letter, kept: 1, sentences: [{ text: 'قُبلت جميع المعالم في التطبيق.', refs: ['H2'] }] } },
    ];
    const score = scoreHandover(results);
    expect(score).toMatchObject({ unsupportedFigures: 1, unsupportedStates: 1, allAcceptedClaims: 1, keptTwo: 1 });
    expect(score.misses.sort()).toEqual(['p01-en', 'p04-ar']);
    expect(handoverShortfalls(score, { unsupportedFigures: 0, unsupportedStates: 0, keptTwo: 2, allAcceptedClaims: 0 })).toHaveLength(4);
  });
});
