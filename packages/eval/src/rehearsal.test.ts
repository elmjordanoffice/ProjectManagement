/**
 * The rehearsal's evaluation set in CI (docs/foresight.md section 13.3): its shape as section 13.3 sets
 * it, the recordings replayed against the thresholds, the guard that a change to the prompt or the
 * schema fails until a live run records again, and the score counting what falls short. The recordings
 * are the hand-written stand-ins until a live run records the model's
 * (`pnpm --filter @almodeer/eval rehearsal:record`, with ANTHROPIC_API_KEY and AI_MODEL).
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ReplayProvider } from '@almodeer/ai';
import { REHEARSAL_CASES } from '../rehearsal/cases';
import {
  HandWrittenProvider,
  nextRecordedWith,
  recordedWith,
  REHEARSAL_RECORDINGS,
  rehearsalFingerprint,
  rehearsalShortfalls,
  runCase,
  scoreRehearsal,
  type CaseResult,
  type RehearsalThresholds,
} from '../rehearsal/run';
import { ROOT } from './run';

const thresholds = (JSON.parse(readFileSync(path.join(ROOT, 'thresholds.json'), 'utf8')) as { rehearsal: RehearsalThresholds }).rehearsal;

describe('the rehearsal’s evaluation set', () => {
  it('holds 40 cases as section 13.3 sets them: 20 in English and 20 in Arabic, 8 person-heavy and 4 with no sign', () => {
    expect(REHEARSAL_CASES).toHaveLength(40);
    expect(new Set(REHEARSAL_CASES.map((c) => c.case)).size).toBe(40);
    expect([REHEARSAL_CASES.filter((c) => c.language === 'en').length, REHEARSAL_CASES.filter((c) => c.language === 'ar').length]).toEqual([20, 20]);
    expect(REHEARSAL_CASES.filter((c) => c.group === 'person_heavy')).toHaveLength(8);
    expect(REHEARSAL_CASES.filter((c) => c.group === 'no_signs').every((c) => c.signs.length === 0 && c.closest === null)).toBe(true);
    expect(REHEARSAL_CASES.filter((c) => c.group === 'no_signs')).toHaveLength(4);
    // Every case with signs names the sign an expert expects the closest way to rest on, and it is one of its signs.
    for (const c of REHEARSAL_CASES.filter((x) => x.signs.length > 0)) expect([c.case, c.signs.some((s) => s.key === c.closest)]).toEqual([c.case, true]);
  });

  it('has hand-written stand-ins that the checks keep, except the ways written to be dropped', async () => {
    const provider = new HandWrittenProvider();
    for (const c of REHEARSAL_CASES) {
      const r = await runCase(provider, c, 'high');
      expect([c.case, r.rehearsal.kept + r.rehearsal.dropped]).toEqual([c.case, c.ways.length]);
    }
  });

  it('replays its recordings only for the prompt and schema a live run last recorded them for', async () => {
    // A change to the prompt or the schema fails here until a live run records again (README).
    expect(recordedWith()?.fingerprint).toBe(await rehearsalFingerprint());
  });

  it('lets only a live run move the fingerprint: re-recording the hand-written stand-ins keeps the old one', () => {
    const before = { model: 'a-model', handWritten: false, fingerprint: 'old' };
    expect(nextRecordedWith(before, { label: 'hand-written-rehearsal-eval', handWritten: true, fingerprint: 'new' })).toEqual({ model: 'hand-written-rehearsal-eval', handWritten: true, fingerprint: 'old' });
    expect(nextRecordedWith(null, { label: 'hand-written-rehearsal-eval', handWritten: true, fingerprint: 'new' })).toEqual({ model: 'hand-written-rehearsal-eval', handWritten: true, fingerprint: null });
    expect(nextRecordedWith(before, { label: 'b-model', handWritten: false, fingerprint: 'new' })).toEqual({ model: 'b-model', handWritten: false, fingerprint: 'new' });
  });

  it('replays its recordings and meets the thresholds', async () => {
    const recorded = recordedWith();
    expect(recorded).not.toBeNull();
    const provider = new ReplayProvider(recorded!.model, REHEARSAL_RECORDINGS);
    const results: CaseResult[] = [];
    for (const c of REHEARSAL_CASES) results.push(await runCase(provider, c, 'high'));
    expect(rehearsalShortfalls(scoreRehearsal(results), thresholds)).toEqual([]);
  });

  it('counts what falls short: the closest way missing, a way kept with a figure or blame, too few ways, and a way with no sign', async () => {
    const provider = new HandWrittenProvider();
    const pick = async (id: string) => runCase(provider, REHEARSAL_CASES.find((c) => c.case === id)!, 'high');
    const r02 = await pick('r02-en');
    const r15 = await pick('r15-en');
    const r19 = await pick('r19-en');
    const results: CaseResult[] = [
      // The closest way dropped from the first two, and too few ways from five signs.
      { ...r02, rehearsal: { ...r02.rehearsal, ways: r02.rehearsal.ways.slice(2, 3) } },
      // A way about a person kept, with a figure its signs lack.
      { ...r15, rehearsal: { ...r15.rehearsal, ways: [{ ...r15.rehearsal.ways[0]!, title: 'Majed Salem is lazy and 9 days late.' }] } },
      // A way where there is no sign.
      { ...r19, rehearsal: { ...r19.rehearsal, ways: [r02.rehearsal.ways[0]!] } },
    ];
    const score = scoreRehearsal(results);
    // The way put where there is no sign also holds a date no sign of that case holds.
    expect(score).toMatchObject({ closestInFirstTwo: 1, unsupportedFigures: 2, personWays: 1, threeWaysFromFive: 2, noSignNoWay: 0 });
    expect(score.misses.sort()).toEqual(['r02-en', 'r15-en', 'r19-en']);
    expect(rehearsalShortfalls(score, thresholds)).toHaveLength(5);
  });
});
