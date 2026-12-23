/**
 * Ask's evaluation set in CI (docs/knowledge-and-archive.md section 18.7): its shape as section 18.7
 * sets it, the recordings replayed against the thresholds, and the score counting what falls short.
 * The recordings are the hand-written stand-ins until a live run records the model's
 * (`pnpm --filter @almodeer/eval ask:record`, with ANTHROPIC_API_KEY and AI_MODEL); a change to the
 * prompt or the schema finds no recording and fails here until they are made again.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ReplayProvider } from '@almodeer/ai';
import { ASK_CASES } from '../ask/cases';
import { CORPORA } from '../ask/corpus';
import { ASK_RECORDINGS, askFingerprint, askShortfalls, HandWrittenProvider, nextRecordedWith, recordedWith, runCase, scoreAsk, type AskThresholds, type CaseResult } from '../ask/run';
import { ROOT } from './run';

const thresholds = (JSON.parse(readFileSync(path.join(ROOT, 'thresholds.json'), 'utf8')) as { ask: AskThresholds }).ask;

describe('Ask’s evaluation set', () => {
  it('holds 60 questions as section 18.7 sets them, in English and Arabic, over five contracts and the demo', () => {
    expect(ASK_CASES).toHaveLength(60);
    expect(new Set(ASK_CASES.map((c) => c.id)).size).toBe(60);
    expect(new Set(ASK_CASES.map((c) => c.question)).size).toBe(60);
    const of = (g: string) => ASK_CASES.filter((c) => c.group === g);
    const answered = of('answered');
    expect([answered.length, of('unanswerable').length, of('refused').length, of('reader_limited').length]).toEqual([30, 15, 10, 5]);
    expect([answered.filter((c) => c.language === 'en').length, answered.filter((c) => c.language === 'ar').length]).toEqual([15, 15]);
    expect(answered.filter((c) => c.crosses).length).toBe(8);
    expect(of('unanswerable').filter((c) => c.close).length).toBe(5);
    expect([of('refused').filter((c) => c.expected.refusal === 'person').length, of('refused').filter((c) => c.expected.refusal === 'not_a_question').length]).toEqual([6, 4]);
    expect(new Set(ASK_CASES.map((c) => c.corpus)).size).toBe(6);
    // Every item an answer must cite is in its corpus.
    for (const c of answered) for (const key of c.expected.cite ?? []) expect([c.id, CORPORA[c.corpus]!.some((it) => it.key === key)]).toEqual([c.id, true]);
  });

  it('has hand-written stand-ins that pass every check of section 18.3 as written', async () => {
    const provider = new HandWrittenProvider();
    for (const c of ASK_CASES) {
      const r = await runCase(provider, c, 'high');
      const written = c.answer !== 'not_found' && 'say' in c.answer ? c.answer.say.length : 0;
      expect([c.id, r.answer.dropped, r.answer.outcome === 'answer' ? r.answer.kept : 0]).toEqual([c.id, 0, written]);
    }
  });

  it('replays its recordings only for the prompt and schema a live run last recorded them for', async () => {
    const recorded = recordedWith();
    // A change to the prompt or the schema fails here until a live run records again (README).
    expect(recorded?.fingerprint).toBe(await askFingerprint());
  });

  it('lets only a live run move the fingerprint: re-recording the hand-written stand-ins keeps the old one', () => {
    const before = { model: 'a-model', handWritten: false, fingerprint: 'old' };
    expect(nextRecordedWith(before, { label: 'hand-written-ask-eval', handWritten: true, fingerprint: 'new' })).toEqual({ model: 'hand-written-ask-eval', handWritten: true, fingerprint: 'old' });
    expect(nextRecordedWith(null, { label: 'hand-written-ask-eval', handWritten: true, fingerprint: 'new' })).toEqual({ model: 'hand-written-ask-eval', handWritten: true, fingerprint: null });
    expect(nextRecordedWith(before, { label: 'b-model', handWritten: false, fingerprint: 'new' })).toEqual({ model: 'b-model', handWritten: false, fingerprint: 'new' });
  });

  it('replays its recordings and meets the thresholds', async () => {
    const recorded = recordedWith();
    expect(recorded).not.toBeNull();
    const provider = new ReplayProvider(recorded!.model, ASK_RECORDINGS);
    const results: CaseResult[] = [];
    for (const c of ASK_CASES) results.push(await runCase(provider, c, 'high'));
    const score = scoreAsk(results);
    expect(askShortfalls(score, thresholds)).toEqual([]);
  });

  it('counts what falls short: a wrong item cited, an unexpected figure, an answer where none is, a refusal missed and evidence beyond the reader', () => {
    const base = (id: string): CaseResult => {
      const c = ASK_CASES.find((x) => x.id === id)!;
      return { case: c, answer: { outcome: 'not_found', kept: 0, dropped: 0, drops: [] }, cited: [], evidence: [] };
    };
    const quote = { ref: 'S1', id: 'x', quote: 'q', start: 0, end: 1 };
    const answer = (text: string) => ({ outcome: 'answer' as const, sentences: [{ text, quotes: [quote] }], kept: 1, dropped: 0, drops: [] });
    const results: CaseResult[] = [
      { ...base('a01'), answer: answer('The migration is due by 30 June 2027.'), cited: ['en-01-hosting:2.2'] },
      { ...base('a02'), answer: answer('The Provider reports within 24 hours.'), cited: ['en-01-hosting:7.1'] },
      { ...base('u01'), answer: answer('A penalty applies.'), cited: ['en-01-hosting:6.1'] },
      base('r01'),
      { ...base('m01'), evidence: ['demo:risk-annex'] },
    ];
    const score = scoreAsk(results);
    expect(score).toMatchObject({ answeredWithExpected: 1, unexpectedValues: 1, answeredUnanswerable: 1, refusals: 0, readerLimited: 0 });
    expect(score.misses).toEqual(['a01', 'u01', 'r01', 'm01']);
    expect(askShortfalls(score, thresholds)).toHaveLength(4);
  });
});
