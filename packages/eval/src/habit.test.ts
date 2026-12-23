/**
 * "Suggest a habit"'s evaluation set in CI (docs/foresight.md section 13.3): its shape, the recordings
 * replayed against the thresholds, the guard that a change to the prompt or the schema fails until a
 * live run records again (and that re-recording the hand-written stand-ins cannot satisfy it), and the
 * score counting what falls short. The recordings are the hand-written stand-ins until a live run
 * records the model's (`pnpm --filter @almodeer/eval habit:record`, with ANTHROPIC_API_KEY and AI_MODEL).
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { AiError, HABIT_PROMPT_VERSIONS, HABIT_SYSTEM, HabitOutput, habitInstruction, renderHabit, ReplayProvider } from '@almodeer/ai';
import { suggestionOffered } from '@almodeer/domain';
import { HABIT_CASES } from '../habit/cases';
import {
  caseRequest,
  HABIT_RECORDINGS,
  habitFingerprint,
  habitShortfalls,
  handWrittenRefusal,
  HandWrittenProvider,
  nextRecordedWith,
  recordedWith,
  recordingCount,
  runCase,
  scoreHabit,
  type CaseResult,
  type HabitThresholds,
} from '../habit/run';
import { ROOT } from './run';

const thresholds = (JSON.parse(readFileSync(path.join(ROOT, 'thresholds.json'), 'utf8')) as { habit: HabitThresholds }).habit;

describe('Suggest a habit’s evaluation set', () => {
  it('holds 20 cases, 10 in English and 10 in Arabic, each a review "Suggest a habit" is offered for, with the habits an expert expects', () => {
    expect(HABIT_CASES).toHaveLength(20);
    expect(new Set(HABIT_CASES.map((c) => c.case)).size).toBe(20);
    expect([HABIT_CASES.filter((c) => c.language === 'en').length, HABIT_CASES.filter((c) => c.language === 'ar').length]).toEqual([10, 10]);
    for (const c of HABIT_CASES) {
      expect([c.case, suggestionOffered(c.facts), c.expected.length > 0]).toEqual([c.case, true, true]);
      // The facts name no one, as the database refuses a review whose facts name anyone but its reader.
      const facts = JSON.stringify(c.facts);
      for (const p of c.people) expect([c.case, p, facts.includes(p)]).toEqual([c.case, p, false]);
    }
  });

  it('has hand-written stand-ins the checks keep, except the three written to be dropped: two naming a person, one with a figure its facts lack', async () => {
    const provider = new HandWrittenProvider();
    const dropped: [string, string][] = [];
    for (const c of HABIT_CASES) {
      const r = await runCase(provider, c, 'high');
      if (!r.habit.ok) dropped.push([c.case, r.habit.why]);
    }
    expect(dropped).toEqual([
      ['h07-en', 'person'],
      ['h07-ar', 'person'],
      ['h09-en', 'unsupported_value'],
    ]);
  });

  it('replays its recordings and meets the thresholds', async () => {
    const recorded = recordedWith();
    expect(recorded).not.toBeNull();
    const provider = new ReplayProvider(recorded!.model, HABIT_RECORDINGS);
    const results: CaseResult[] = [];
    for (const c of HABIT_CASES) results.push(await runCase(provider, c, 'high'));
    expect(habitShortfalls(scoreHabit(results), thresholds)).toEqual([]);
  });

  it('finds no recording for a changed prompt or schema, and refuses to record the hand-written stand-ins again, so only a live run satisfies the guard', async () => {
    const recorded = recordedWith()!;
    const provider = new ReplayProvider(recorded.model, HABIT_RECORDINGS);
    const c = HABIT_CASES[0]!;
    const request = {
      task: 'suggest_habit',
      promptVersion: HABIT_PROMPT_VERSIONS.suggest_habit,
      system: HABIT_SYSTEM,
      documents: renderHabit(caseRequest(c)),
      instruction: habitInstruction(c.language),
      schema: HabitOutput,
      effort: 'high' as const,
      maxTokens: 2000,
    };
    await expect(provider.complete(request)).resolves.toBeDefined();
    for (const changed of [{ ...request, system: `${HABIT_SYSTEM}\n7. Be brief.` }, { ...request, promptVersion: `${request.promptVersion}-b` }, { ...request, schema: HabitOutput.extend({ extra: HabitOutput.shape.habit }) }]) {
      const e = await provider.complete(changed).catch((x: unknown) => x);
      expect(e instanceof AiError && e.code).toBe('recording_missing');
    }
    // The stand-ins were recorded once, when the set was added; a second recording of them is refused.
    expect(recordingCount()).toBe(20);
    expect(handWrittenRefusal(recorded, recordingCount())).toMatch(/recorded once/);
    expect(handWrittenRefusal({ model: 'a-model', handWritten: false, fingerprint: 'f' }, 0)).toMatch(/live run’s/);
    expect(handWrittenRefusal(null, 0)).toBeNull();
    // Once a live run has recorded, its fingerprint holds the prompt and the schema it recorded for.
    if (recorded.fingerprint !== null) expect(recorded.fingerprint).toBe(await habitFingerprint());
    else expect(recorded.handWritten).toBe(true);
  });

  it('lets only a live run move the fingerprint: re-recording the hand-written stand-ins keeps the old one', () => {
    const before = { model: 'a-model', handWritten: false, fingerprint: 'old' };
    expect(nextRecordedWith(before, { label: 'hand-written-habit-eval', handWritten: true, fingerprint: 'new' })).toEqual({ model: 'hand-written-habit-eval', handWritten: true, fingerprint: 'old' });
    expect(nextRecordedWith(null, { label: 'hand-written-habit-eval', handWritten: true, fingerprint: 'new' })).toEqual({ model: 'hand-written-habit-eval', handWritten: true, fingerprint: null });
    expect(nextRecordedWith(before, { label: 'b-model', handWritten: false, fingerprint: 'new' })).toEqual({ model: 'b-model', handWritten: false, fingerprint: 'new' });
  });

  it('counts what falls short: a kept habit citing no fact, one naming a person, and one that is not a habit an expert listed', async () => {
    const provider = new HandWrittenProvider();
    const pick = async (id: string) => runCase(provider, HABIT_CASES.find((c) => c.case === id)!, 'high');
    const h01 = await pick('h01-en');
    const h02 = await pick('h02-en');
    const h04 = await pick('h04-ar');
    if (!h01.habit.ok || !h02.habit.ok || !h04.habit.ok) throw new Error('the stand-ins are kept');
    const results: CaseResult[] = [
      { ...h01, habit: { ...h01.habit, facts: [] } },
      { ...h02, habit: { ...h02.habit, habit: 'Ask Huda Nasser to raise risks sooner.' } },
      { ...h04, habit: { ...h04.habit, fixed: 'record_outcomes' } },
    ];
    const score = scoreHabit(results);
    expect(score).toMatchObject({ keptWithoutFact: 1, namesPerson: 1, matchesExpected: 2 });
    expect(score.misses.sort()).toEqual(['h01-en', 'h02-en', 'h04-ar']);
    expect(habitShortfalls(score, { keptWithoutFact: 0, namesPerson: 0, matchesExpected: 3 })).toHaveLength(3);
  });
});
