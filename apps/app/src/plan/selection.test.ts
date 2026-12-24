import { describe, expect, it } from 'vitest';
import { SAUDI_WEEK, createCalendar } from '@almodeer/schedule';
import { canIndent, canMove, canOutdent, outdentKeepsRows, rangeOf, rowAfter, sequenceLinks, shiftedStarts, tasksIn, toggled, topMost } from './selection';

type T = Parameters<typeof topMost>[0][number];
const task = (id: string, row: number, parentId: string | null = null, extra: Partial<T> = {}): T => ({
  id,
  parentId,
  row,
  summary: false,
  milestone: false,
  mode: 'auto',
  manualStart: null,
  start: '2027-03-14',
  version: 1,
  ...extra,
});

// Phase (1) holds a, b, c; d stands on its own at the end.
const plan = [task('phase', 1, null, { summary: true }), task('a', 2, 'phase'), task('b', 3, 'phase'), task('c', 4, 'phase'), task('d', 5)];
const order = plan.map((t) => t.id);

describe('choosing rows', () => {
  it('Shift and click chooses everything from the anchor to the row, either way', () => {
    expect(rangeOf(order, 'a', 'c')).toEqual(['a', 'b', 'c']);
    expect(rangeOf(order, 'd', 'b')).toEqual(['b', 'c', 'd']);
    expect(rangeOf(order, null, 'b')).toEqual(['b']);
  });

  it('Ctrl and click adds a row or takes it out', () => {
    expect([...toggled(new Set(['a']), 'c')]).toEqual(['a', 'c']);
    expect([...toggled(new Set(['a', 'c']), 'a')]).toEqual(['c']);
  });

  it('a chosen summary stands for its tasks', () => {
    expect(topMost(plan, new Set(['phase', 'b', 'd'])).map((t) => t.id)).toEqual(['phase', 'd']);
    expect(tasksIn(plan, new Set(['phase', 'd'])).map((t) => t.id)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('once rows are deleted, the keyboard goes to the next that stays, or to the last', () => {
    expect(rowAfter(plan, new Set(['a', 'b']))).toBe('c');
    expect(rowAfter(plan, new Set(['phase']))).toBe('d');
    expect(rowAfter(plan, new Set(['c', 'd']))).toBe('b');
    expect(rowAfter(plan, new Set(['phase', 'd']))).toBeNull();
  });
});

describe('what the toolbar offers for the rows chosen', () => {
  it('moves a run of rows only when there is a row to move past', () => {
    expect(canMove(plan, topMost(plan, new Set(['b', 'c'])), 'up')).toBe(true);
    expect(canMove(plan, topMost(plan, new Set(['b', 'c'])), 'down')).toBe(false);
    expect(canMove(plan, topMost(plan, new Set(['a', 'b'])), 'up')).toBe(false);
    expect(canMove(plan, [], 'up')).toBe(false);
  });

  it('indents a run under the row above it, and outdents only rows under a summary', () => {
    expect(canIndent(plan, topMost(plan, new Set(['b', 'c'])))).toBe(true);
    expect(canIndent(plan, topMost(plan, new Set(['a'])))).toBe(false);
    expect(canOutdent(topMost(plan, new Set(['b', 'c'])))).toBe(true);
    expect(canOutdent(topMost(plan, new Set(['c', 'd'])))).toBe(false);
  });

  it('knows when outdenting would take rows below along, which no undo puts back', () => {
    expect(outdentKeepsRows(plan, topMost(plan, new Set(['b', 'c'])))).toBe(true);
    expect(outdentKeepsRows(plan, topMost(plan, new Set(['b'])))).toBe(false);
  });

  it('links chosen tasks in sequence, top to bottom, without a link twice or a summary', () => {
    expect(sequenceLinks(plan, new Set(['d', 'a', 'phase', 'c']), [{ predecessorId: 'a', successorId: 'c' }])).toEqual([{ predecessorId: 'c', successorId: 'd' }]);
  });

  it('shifts starts by working days on the project calendar', () => {
    const calendar = createCalendar({ workingWeekdays: SAUDI_WEEK, holidays: [] });
    // 14 March 2027 is a Sunday: two working days later is Tuesday, one earlier is the Thursday before.
    const manual = task('m', 6, null, { mode: 'manual', manualStart: '2027-03-18', start: '2027-03-18' });
    expect(shiftedStarts([plan[1]!, manual], 2, calendar)).toEqual([
      { taskId: 'a', version: 1, start: '2027-03-16' },
      { taskId: 'm', version: 1, start: '2027-03-22' },
    ]);
    expect(shiftedStarts([plan[1]!], -1, calendar)[0]!.start).toBe('2027-03-11');
  });
});
