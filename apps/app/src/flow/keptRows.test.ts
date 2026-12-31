import { describe, expect, it } from 'vitest';
import { keptRows } from './keptRows';

const sprint = (number: number, over: { started?: boolean; goal?: string | null; ended?: string } = {}) => ({ number, started: false, goal: null, ended: 'changed on 10 March', ...over });
const rows = (of: ReturnType<typeof sprint>[]) => keptRows(of, (s) => s.ended).map((r) => [r.sprints.map((s) => s.number), r.opens]);

describe('the sprints a project keeps', () => {
  it('opens one that ran, and says the ones that never started in one row', () => {
    expect(rows([sprint(1, { started: true }), sprint(2, { started: true }), sprint(3), sprint(4), sprint(5)])).toEqual([[[1], true], [[2], true], [[3, 4, 5], false]]);
  });

  it('keeps apart what ended another way, what has a goal of its own, and what a sprint that ran stands between', () => {
    expect(rows([sprint(1), sprint(2, { ended: 'cancelled by hand' }), sprint(3, { goal: 'Pay at pick-up' }), sprint(4), sprint(5, { started: true }), sprint(6)])).toEqual([
      [[1], false],
      [[2], false],
      [[3], false],
      [[4], false],
      [[5], true],
      [[6], false],
    ]);
  });
});
