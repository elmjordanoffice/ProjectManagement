import { describe, expect, it } from 'vitest';
import { estimateTextWidth } from '../geometry';
import { BUDGET_WIDE, budgetCuts, budgetFrame, hatch, lineBar, overBar, nameSteps, worthBars, type BudgetCut, type BudgetEnds, type BudgetFrame, type BudgetPen, type BudgetPiece, type BudgetRoom } from './index';

const NAMES: Record<string, string> = { start: 'Start-up', design: 'Design', build: 'Build and integration', testing: 'Testing', launch: 'Launch', hosting: 'Hosting and support', reserve: 'Contingency' };
/** The project of the design's pictures, in riyals. */
const LINES: BudgetCut[] = [
  { id: 'start', planned: 120_000, spent: 118_500 },
  { id: 'design', planned: 480_000, spent: 288_000 },
  { id: 'build', planned: 1_620_000, spent: 0 },
  { id: 'testing', planned: 420_000, spent: 0 },
  { id: 'launch', planned: 180_000, spent: 0 },
  { id: 'hosting', planned: 600_000, spent: 0 },
  { id: 'reserve', planned: 180_000, spent: 0 },
];
const BUDGET = 3_600_000;
const ENDS: BudgetEnds = { plan: 3_632_100, pace: 3_908_654 };

const said = (piece: BudgetPiece) => (piece.is === 'line' ? (NAMES[piece.id] ?? 'A line of the budget') : { budget: 'The budget SAR 3.6M', plan: 'SAR 3.63M if the rest is on budget', pace: 'Over if the rest costs the same as so far', rest: 'Nine more' }[piece.is]);
const penOf = (k: number): BudgetPen => ({
  width: (piece) => Math.ceil(estimateTextWidth(said(piece), 14 * k)),
  height: (piece, room) => Math.ceil(estimateTextWidth(said(piece), 14 * k) / room) * 20 * k,
});
const roomOf = (width: number, k = 1): BudgetRoom => ({ width, scale: k, lines: { note: 20 * k } });
const ROOMS = [[600, 1], [732, 1], [820, 1], [1064, 1], [1300, 1], [1200, 2], [1064, 1.3]] as const;

const numbers = (d: string) => (d.match(/-?\d*\.?\d+/g) ?? []).map(Number);
/** Where a box starts, and how wide it is. */
const boxOf = (d: string) => {
  const [x, , along, c] = numbers(d);
  return { x: x! - c!, w: along! + 2 * c! };
};
/** The labels as they stand, each with its room. */
const placed = ({ labels }: BudgetFrame, k: number) =>
  labels.map(({ key, piece, s, y, w, a }) => {
    const own = Math.min(w, penOf(k).width(piece));
    const left = a === 'end' ? s - own : s;
    return { key, left, right: left + own, top: y, bottom: y + penOf(k).height(piece, w) };
  });

describe('the budget as one bar', () => {
  it('cuts the bar to scale, and fills each part as far as it is spent', () => {
    for (const [width, k] of ROOMS) {
      const { under, over } = budgetFrame(LINES, ENDS, roomOf(width, k), penOf(k));
      const per = (width - 2) / ENDS.pace!;
      const parts = under.filter(({ line, d }) => line === 'control' && d.includes('a')).map(({ d }) => boxOf(d));
      expect(parts).toHaveLength(LINES.length);
      let from = 0;
      parts.forEach(({ x, w }, i) => {
        expect(x).toBeCloseTo(from + 1.5, 0);
        expect(w).toBeCloseTo(LINES[i]!.planned * per - 3, 0);
        from += LINES[i]!.planned * per;
      });
      const spent = over.filter(({ fill }) => fill === 'ink').map(({ d }) => boxOf(d));
      expect(spent).toHaveLength(2);
      expect(spent[1]!.w).toBeCloseTo(288_000 * per - 1.5, 0);
    }
  });

  it('keeps its words apart and inside itself, and no stem runs through one', () => {
    for (const [width, k] of ROOMS) {
      const frame = budgetFrame(LINES, ENDS, roomOf(width, k), penOf(k));
      const words = placed(frame, k);
      for (const word of words) {
        expect(word.left, `${word.key} at ${width}`).toBeGreaterThanOrEqual(-0.5);
        expect(word.right, `${word.key} at ${width}`).toBeLessThanOrEqual(width + 0.5);
        expect(word.bottom).toBeLessThanOrEqual(frame.height + 0.5);
      }
      words.forEach((a, i) => words.slice(i + 1).forEach((b) => expect(a.right <= b.left || b.right <= a.left || a.bottom <= b.top + 0.5 || b.bottom <= a.top + 0.5, `${a.key} and ${b.key} at ${width}`).toBe(true)));
      const stems = frame.under.filter(({ d }) => /^M[^HLaV]*V[\d.]+$/.test(d)).map(({ d }) => numbers(d) as [number, number, number]);
      for (const [x, from, to] of stems) for (const word of words) expect(x > word.left && x < word.right && to > word.top && from < word.bottom, `a stem at ${x} through ${word.key} at ${width}`).toBe(false);
    }
  });

  it('is red only past the edge of the budget', () => {
    const per = (1064 - 2) / ENDS.pace!;
    const { under, over } = budgetFrame(LINES, ENDS, roomOf(1064), penOf(1));
    for (const { d } of [...under, ...over].filter(({ line }) => line === 'late')) expect(numbers(d)[0]).toBeGreaterThan(BUDGET * per - 1);
    const inside = budgetFrame(LINES, { plan: 3_400_000, pace: 3_500_000 }, roomOf(1064), penOf(1));
    expect([...inside.under, ...inside.over].some(({ line }) => line === 'late')).toBe(false);
    expect(inside.labels.filter(({ piece }) => piece.is === 'plan' || piece.is === 'pace')).toHaveLength(0);
  });

  it('says nothing of an end while it is too early', () => {
    const { labels, under } = budgetFrame(LINES, { plan: null, pace: null }, roomOf(820), penOf(1));
    expect(labels.map(({ piece }) => piece.is).filter((is) => is !== 'line')).toEqual(['budget']);
    expect(under.some(({ line }) => line === 'late')).toBe(false);
  });

  it('holds a cost of many times the budget at its edge', () => {
    const frame = budgetFrame(LINES, { plan: 9_000_000, pace: 40_000_000 }, roomOf(1064), penOf(1));
    for (const { left, right } of placed(frame, 1)) {
      expect(left).toBeGreaterThanOrEqual(-0.5);
      expect(right).toBeLessThanOrEqual(1064.5);
    }
  });

  it('puts the last of many lines together', () => {
    const many = Array.from({ length: 40 }, (_, i) => ({ id: `${i}`, planned: 10_000 + i * 500, spent: i % 3 ? 0 : 4_000 }));
    const { cuts, rest } = budgetCuts(many);
    expect(cuts).toHaveLength(12);
    expect(rest!.count).toBe(28);
    expect([...cuts, rest!].reduce((all, line) => all + line.planned, 0)).toBe(many.reduce((all, line) => all + line.planned, 0));
    expect(budgetFrame(many, ENDS, roomOf(1064), penOf(1)).labels.filter(({ piece }) => piece.is === 'rest')).toHaveLength(1);
    expect(budgetCuts(many.slice(0, 13)).rest).toBeNull();
  });

  it('draws nothing of a budget of nothing', () => {
    expect(budgetFrame([], ENDS, roomOf(820), penOf(1))).toEqual({ height: 0, under: [], over: [], labels: [] });
    expect(budgetFrame([{ id: 'a', planned: 0, spent: 0 }], { plan: null, pace: null }, roomOf(820), penOf(1)).height).toBe(0);
  });
});

describe('the bars of a narrow budget', () => {
  it('are on one scale, and never longer than their room', () => {
    const most = 1_620_000;
    for (const width of [280, 350, BUDGET_WIDE]) {
      const [build, design] = [LINES[2]!, LINES[1]!].map((line) => lineBar(width, line, most));
      expect(boxOf(build!.under[0]!.d).w).toBeCloseTo(width - 1.5, 0);
      expect(boxOf(design!.under[0]!.d).w).toBeCloseTo((width * 480) / 1620 - 1.5, 0);
      expect(boxOf(design!.over[0]!.d).w).toBeCloseTo((width * 288) / 1620, 0);
      expect(build!.over).toEqual([]);
      const by = overBar(width, 308_654, most).under;
      expect(boxOf(by[0]!.d).w).toBeCloseTo((width * 308_654) / most - 1.5, 0);
      expect(by.every(({ line }) => line === 'late')).toBe(true);
    }
  });

  it('put a cost over what its work is worth, hatched where it is more', () => {
    const over = worthBars(500, { spent: 288_000, worth: 254_400 }, 288_000).under;
    expect(over.filter(({ line }) => line === 'late').length).toBeGreaterThan(0);
    expect(boxOf(over[0]!.d).w).toBeCloseTo((499 * 254_400) / 288_000, 0);
    const less = worthBars(500, { spent: 118_500, worth: 120_000 }, 288_000).under;
    expect(less.some(({ line }) => line === 'late')).toBe(false);
    expect(worthBars(500, { spent: 5_000, worth: 0 }, 5_000).under.every(({ line }) => line === 'late')).toBe(true);
  });
});

describe('hatching', () => {
  it('stays inside its box', () => {
    for (const [w, h] of [[100, 40], [12, 12.5], [4, 40], [300, 11]] as const) {
      const n = numbers(hatch(10, 20, w, h).d);
      n.filter((_, i) => i % 2 === 0).forEach((x) => expect(x >= 9.9 && x <= 10.1 + w).toBe(true));
      n.filter((_, i) => i % 2 === 1).forEach((y) => expect(y >= 19.9 && y <= 20.1 + h).toBe(true));
    }
  });
});

describe('names on stairs', () => {
  it('stand on one line while they have the room', () => {
    expect(nameSteps([{ x: 0, start: 8, width: 60 }, { x: 100, start: 108, width: 60 }])).toEqual([0, 0]);
  });
  it('take a step for every later one they would touch, and more under a tall one', () => {
    expect(nameSteps([{ x: 0, start: 8, width: 60 }, { x: 30, start: 38, width: 60 }, { x: 60, start: 68, width: 60 }])).toEqual([2, 1, 0]);
    expect(nameSteps([{ x: 0, start: 8, width: 60 }, { x: 30, start: 38, width: 60, tall: 2 }])).toEqual([2, 0]);
  });
});
