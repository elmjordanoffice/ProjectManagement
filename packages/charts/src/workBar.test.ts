import { describe, expect, it } from 'vitest';
import { layoutWorkBar, proportionalWidths, workPartVector } from './workBar';

describe('proportional widths with a minimum', () => {
  it('splits by count', () => {
    expect(proportionalWidths([1, 3], 100, 0)).toEqual([25, 75]);
  });

  it('keeps a small part visible and takes the room from the others', () => {
    const [a, b] = proportionalWidths([1, 99], 100, 12);
    expect(a).toBe(12);
    expect(b).toBe(88);
  });

  it('shares equally when even the minimums do not fit, and gives nothing to empty parts', () => {
    expect(proportionalWidths([1, 0, 1, 1], 30, 12)).toEqual([10, 0, 10, 10]);
    expect(proportionalWidths([0, 0], 100, 12)).toEqual([0, 0]);
  });
});

describe('the work bar', () => {
  const demo = { done: 4, onTrack: 0, late: 6, atRisk: 2, later: 16 };

  it('draws nothing before any commitment starts', () => {
    const bar = layoutWorkBar({ counts: { done: 0, onTrack: 0, late: 0, atRisk: 0, later: 3 }, width: 318, thickness: 12 });
    expect(bar.parts).toEqual([]);
    expect(bar.started).toBe(0);
    expect(bar.labels.map((l) => l.group)).toEqual(['done', 'onTrack', 'trouble', 'later']);
  });

  it('draws done, on track, late and at risk in that order from the start, with 2 px gaps', () => {
    const bar = layoutWorkBar({ counts: demo, width: 318, thickness: 12 });
    expect(bar.parts.map((p) => [p.kind, p.role])).toEqual([
      ['done', 'ink'],
      ['late', 'red'],
      ['atRisk', 'amber'],
    ]);
    const [done, late, atRisk] = bar.parts;
    expect(done!.x).toBe(0);
    expect(late!.x).toBeCloseTo(done!.width + 2, 5);
    expect(atRisk!.x + atRisk!.width).toBeCloseTo(318, 1);
    expect(bar.started).toBe(12);
    expect(bar.trouble).toBe(8);
    expect(bar.outline).toEqual({ x: 0, width: 318, radius: 6 });
  });

  it('draws one part across the whole bar', () => {
    const bar = layoutWorkBar({ counts: { done: 3, onTrack: 0, late: 0, atRisk: 0 }, width: 200, thickness: 16 });
    expect(bar.parts).toEqual([{ kind: 'done', count: 3, role: 'ink', x: 0, width: 200 }]);
  });

  it('keeps one late commitment among many visible', () => {
    const bar = layoutWorkBar({ counts: { done: 200, onTrack: 0, late: 1, atRisk: 0 }, width: 318, thickness: 12 });
    expect(bar.parts.find((p) => p.kind === 'late')!.width).toBe(12);
  });

  it('runs from the right in Arabic', () => {
    const ltr = layoutWorkBar({ counts: demo, width: 318, thickness: 12 });
    const rtl = layoutWorkBar({ counts: demo, width: 318, thickness: 12, dir: 'rtl' });
    expect(rtl.parts[0]!.kind).toBe('done');
    expect(rtl.parts[0]!.x + rtl.parts[0]!.width).toBeCloseTo(318, 1);
    rtl.parts.forEach((p, i) => expect(p.x).toBeCloseTo(318 - ltr.parts[i]!.x - ltr.parts[i]!.width, 1));
  });

  it('labels each part on it, the late and at-risk parts sharing one label, and moves a label that does not fit beside the bar', () => {
    const bar = layoutWorkBar({ counts: demo, width: 318, thickness: 12, labelWidths: { done: 120, onTrack: 60, trouble: 90, later: 100 } });
    const byGroup = Object.fromEntries(bar.labels.map((l) => [l.group, l]));
    expect(byGroup.done!.line).toBe(0);
    expect(byGroup.trouble!.line).toBe('part');
    expect(byGroup.trouble!.count).toBe(8);
    // The done part (4 of 12, about 105 wide) is too narrow for 120: it moves beside, in order, then on track, then later.
    expect(bar.labels.filter((l) => l.line !== 'part').map((l) => l.group)).toEqual(['done', 'onTrack', 'later']);
    expect(bar.besideLines).toBe(1);
  });

  it('wraps labels beside the bar onto more lines when they do not fit across', () => {
    const bar = layoutWorkBar({ counts: { done: 0, onTrack: 0, late: 1, atRisk: 0, later: 2 }, width: 120, thickness: 12, labelWidths: { done: 70, onTrack: 70, trouble: 60, later: 70 } });
    expect(bar.labels.filter((l) => l.line !== 'part').map((l) => l.line)).toEqual([0, 1, 2]);
    expect(bar.besideLines).toBe(3);
  });

  it('puts a label at its part’s reading start in Arabic', () => {
    const bar = layoutWorkBar({ counts: { done: 10, onTrack: 0, late: 0, atRisk: 0 }, width: 300, thickness: 16, labelWidths: { done: 40 }, dir: 'rtl' });
    expect(bar.labels.find((l) => l.group === 'done')).toMatchObject({ x: 260, line: 'part' });
  });
});

describe('moving the bar between two sets of counts', () => {
  it('gives every part a start and width in a fixed order, an empty part sitting where it would start', () => {
    const bar = layoutWorkBar({ counts: { done: 1, onTrack: 0, late: 1, atRisk: 0 }, width: 102, thickness: 12, min: 0 });
    expect(workPartVector(bar)).toEqual([0, 50, 50, 0, 52, 50, 102, 0]);
    const rtl = layoutWorkBar({ counts: { done: 1, onTrack: 0, late: 1, atRisk: 0 }, width: 102, thickness: 12, min: 0, dir: 'rtl' });
    expect(workPartVector(rtl, 'rtl')).toEqual([52, 50, 52, 0, 0, 50, 0, 0]);
    expect(workPartVector(layoutWorkBar({ counts: { done: 0, onTrack: 0, late: 0, atRisk: 0 }, width: 100, thickness: 12 }))).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
  });
});
