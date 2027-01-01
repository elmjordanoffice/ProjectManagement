import { describe, expect, it } from 'vitest';
import { contrastRatio, over, parseColor, rolesFor } from '@almodeer/tokens';
import { daysOver, HATCH_INK, layLoad, OVER_TINT, overRuns, PAST_ROW, saidInFull, runWordsAt, worstRun, type LoadWeek } from './load';

const faded = (colour: string, share: number) => `rgba(${parseColor(colour).slice(0, 3).join(',')},${share})`;

const weeks = (...days: number[]): LoadWeek[] => days.map((d) => ({ days: d, line: 5 }));

describe('the days over the line', () => {
  it('are the work past the days a week has, to a tenth', () => {
    expect(daysOver({ days: 9, line: 5 })).toBe(4);
    expect(daysOver({ days: 5, line: 5 })).toBe(0);
    expect(daysOver({ days: 5.3, line: 5 })).toBe(0.3);
    // A week with a holiday has fewer days to do the same work in.
    expect(daysOver({ days: 5, line: 4 })).toBe(1);
  });

  it('are said once for weeks one after another that have the same', () => {
    expect(overRuns(weeks(5, 9, 10, 10, 10, 6, 5, 1))).toEqual([
      { from: 1, to: 1, over: 4 },
      { from: 2, to: 4, over: 5 },
      { from: 5, to: 5, over: 1 },
    ]);
    expect(overRuns(weeks(10, 5, 10))).toHaveLength(2);
    expect(overRuns(weeks(5, 5, 0))).toEqual([]);
  });

  it('name the most there is, where it first comes', () => {
    expect(worstRun(weeks(5, 9, 10, 10, 10, 6))).toEqual({ from: 2, to: 4, over: 5 });
    expect(worstRun(weeks(10, 5, 10))).toEqual({ from: 0, to: 0, over: 5 });
    expect(worstRun(weeks(5, 4))).toBeNull();
  });
});

describe('the weeks as blocks', () => {
  const look = { width: 800, unit: 7 };

  it('stand within the width, each in the middle of its week', () => {
    const laid = layLoad(weeks(5, 9, 10, 10, 10, 6, 5, 1), { ...look, lift: 21 });
    expect(laid.pitch).toBe(100);
    const starts = laid.shapes.filter((s) => s.fill === 'ground' && s.width === 1.5).map((s) => Number(/^M([\d.]+)/.exec(s.d)![1]));
    expect(starts).toHaveLength(8);
    starts.forEach((x, i) => {
      expect(x).toBeGreaterThan(i * 100);
      expect(x).toBeLessThan((i + 1) * 100);
    });
  });

  it('are only as tall as the week’s own days, and what is over stands on them, heavier and hatched', () => {
    const laid = layLoad(weeks(5, 8), look);
    expect(laid.shapes.filter((s) => s.width === 2)).toHaveLength(1);
    expect(laid.shapes.filter((s) => s.line && s.opacity)).toHaveLength(1);
    expect(laid.height).toBe(2 + 8 * 7 + 1);
    const none = layLoad(weeks(5, 3), look);
    expect(none.shapes.some((s) => s.width === 2 || s.opacity)).toBe(false);
    expect(none.height).toBe(2 + 5 * 7 + 1);
  });

  it('make room over a week that is over the line for its own days, and over no other', () => {
    const laid = layLoad(weeks(5, 9, 10, 6), { ...look, count: 19 });
    expect(laid.counts.map(({ days, x }) => [days, x])).toEqual([[9, 300], [10, 500], [6, 700]]);
    expect(Math.min(...laid.counts.map(({ y }) => y))).toBe(1);
    expect(laid.height).toBe(19 + 1 + 10 * 7 + 1);
    expect(layLoad(weeks(5, 5), { ...look, count: 19 })).toEqual(layLoad(weeks(5, 5), look));
  });

  it('have a colour only over the line, never red, and never alone: what is over is hatched too', () => {
    const { shapes } = layLoad(weeks(20, 1), look);
    expect(new Set(shapes.flatMap((s) => s.line ?? []))).toEqual(new Set(['hair', 'planned', 'ink']));
    expect(new Set(shapes.flatMap((s) => s.fill ?? []))).toEqual(new Set(['ground', 'risk']));
    expect(shapes.filter((s) => s.fill === 'risk')).toHaveLength(1);
    expect(shapes.filter((s) => s.line === 'ink' && s.opacity === HATCH_INK)).toHaveLength(1);
    expect(layLoad(weeks(5, 1), look).shapes.some((s) => s.fill === 'risk')).toBe(false);
  });

  it.each(['light', 'dark'] as const)('keep their slanting lines easy to see on the yellow (%s)', (look) => {
    const { ink, risk, paper } = rolesFor(look);
    const yellow = over(faded(risk, OVER_TINT), paper);
    expect(contrastRatio(over(faded(ink, HATCH_INK), yellow), yellow)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(ink, yellow)).toBeGreaterThanOrEqual(4.5);
  });

  it('keep a day over readable though it is only a day tall', () => {
    const { shapes } = layLoad(weeks(6), look);
    expect(shapes.filter((s) => s.width === 2)).toHaveLength(1);
    expect(shapes.every((s) => !s.d.includes('NaN') && !/[hv]-?0Z/.test(s.d))).toBe(true);
  });

  it('put the words of a run over its own blocks, in the middle of it, with room above', () => {
    const laid = layLoad(weeks(5, 9, 10, 10, 10, 6, 5, 1), { ...look, lift: 21 });
    expect(laid.runs.map((r) => [r.run.over, r.x, r.w])).toEqual([
      [4, 150, 136],
      [5, 350, 336],
      [1, 550, 136],
    ]);
    expect(laid.runs[1]!.y).toBe(1);
    expect(laid.runs[0]!.y).toBeGreaterThan(laid.runs[1]!.y);
    expect(layLoad(weeks(5, 9), look).runs).toEqual([]);
    // Nobody over the line needs no room for words.
    expect(layLoad(weeks(5, 5), { ...look, lift: 21 }).height).toBe(layLoad(weeks(5, 5), look).height);
  });

  it('lower the line where a week has fewer days, and keep it one line where they are the same', () => {
    expect(layLoad(weeks(5, 5, 5), look).shapes.filter((s) => s.line === 'planned')).toHaveLength(1);
    const laid = layLoad([{ days: 5, line: 5 }, { days: 5, line: 4 }, { days: 0, line: 5 }], look);
    expect(laid.shapes.filter((s) => s.line === 'planned')).toHaveLength(3);
  });

  it('draw a week with nothing in it as nothing, and a holiday week’s work as over the line whole', () => {
    expect(layLoad(weeks(0, 0), look).shapes).toHaveLength(2);
    const off = layLoad([{ days: 2, line: 0 }, { days: 5, line: 5 }], look);
    expect(off.shapes.filter((s) => s.width === 2)).toHaveLength(1);
    expect(layLoad([], look).shapes).toHaveLength(1);
  });

  it('say a run in full where its words keep clear of what stands beside them', () => {
    const { runs } = layLoad(weeks(5, 9, 10, 10, 10, 6, 5, 1), { ...look, lift: 21 });
    expect(saidInFull(runs, [90, 90, 110], 800, PAST_ROW)).toEqual([true, true, true]);
    // Wider than the space between the blocks beside it.
    expect(saidInFull(runs, [90, 90, 140], 800, PAST_ROW)).toEqual([true, true, false]);
    // Two weeks side by side, each with words of its own.
    const near = layLoad(weeks(7, 9, 5, 5), { ...look, width: 400, lift: 21 }).runs;
    expect(saidInFull(near, [80, 80], 400, PAST_ROW)).toEqual([true, true]);
    expect(saidInFull(near, [104, 104], 400, PAST_ROW)).toEqual([false, false]);
    // The first week's words can reach only so far past the row, and the rest goes towards the block beside them.
    const first = layLoad(weeks(7, 5, 9, 5, 5, 5, 5, 1), { ...look, width: 400, lift: 21 }).runs;
    expect(first[0]!.w).toBeGreaterThan(62);
    expect(saidInFull([{ ...first[0]!, x: 15 }, first[1]!], [62, 62], 400, PAST_ROW)).toEqual([false, true]);
    expect(saidInFull(first, [62, 62], 400, PAST_ROW)).toEqual([true, true]);
  });

  it('keep the words of a run hardly past the ends of the row', () => {
    expect(runWordsAt(50, 80, 400, PAST_ROW)).toEqual({ from: 10, to: 90 });
    expect(runWordsAt(20, 80, 400, PAST_ROW)).toEqual({ from: -12, to: 68 });
    expect(runWordsAt(390, 80, 400, PAST_ROW)).toEqual({ from: 332, to: 412 });
    expect([runWordsAt(20, 80, 400, 0), runWordsAt(390, 80, 400, 0)]).toEqual([{ from: 0, to: 80 }, { from: 320, to: 400 }]);
  });
});
