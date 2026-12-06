import { describe, expect, it } from 'vitest';
import { createCalendar, SAUDI_WEEK } from './calendar';
import { wouldCreateCycle } from './graph';
import { plannedPercentAt, variance } from './progress';
import { outline } from './wbs';

describe('outline', () => {
  it('numbers the tree by parent and order, whatever the input order', () => {
    const entries = outline([
      { id: 'b', parentId: null, order: 2 },
      { id: 'a2', parentId: 'a', order: 2 },
      { id: 'a', parentId: null, order: 1 },
      { id: 'a1x', parentId: 'a1', order: 1 },
      { id: 'a1', parentId: 'a', order: 1 },
      { id: 'b1', parentId: 'b', order: 10 },
    ]);
    expect(entries.map((e) => [e.id, e.wbs, e.level])).toEqual([
      ['a', '1', 1],
      ['a1', '1.1', 2],
      ['a1x', '1.1.1', 3],
      ['a2', '1.2', 2],
      ['b', '2', 1],
      ['b1', '2.1', 2],
    ]);
    expect(entries[0]!.childIds).toEqual(['a1', 'a2']);
    expect(entries[2]!.childIds).toEqual([]);
  });

  it('keeps the input order between siblings with the same order', () => {
    const entries = outline([
      { id: 'x', parentId: null, order: 0 },
      { id: 'y', parentId: null, order: 0 },
      { id: 'w', parentId: null, order: -1 },
    ]);
    expect(entries.map((e) => `${e.wbs}:${e.id}`)).toEqual(['1:w', '2:x', '3:y']);
  });

  it('handles an outline thousands of levels deep', () => {
    const tasks = Array.from({ length: 5000 }, (_, i) => ({ id: `t${i}`, parentId: i === 0 ? null : `t${i - 1}`, order: 0 }));
    const entries = outline(tasks);
    expect(entries.at(-1)).toMatchObject({ id: 't4999', level: 5000 });
  });
});

describe('wouldCreateCycle', () => {
  const links = [
    { predecessorId: 'A', successorId: 'B' },
    { predecessorId: 'B', successorId: 'C' },
    { predecessorId: 'X', successorId: 'C' },
  ];
  const tasks = [
    { id: 'S', parentId: null },
    { id: 'A', parentId: 'S' },
    { id: 'B', parentId: null },
    { id: 'C', parentId: null },
    { id: 'X', parentId: null },
  ];

  it('refuses a link that closes a loop, directly or through other tasks', () => {
    expect(wouldCreateCycle(links, 'B', 'A')).toBe(true);
    expect(wouldCreateCycle(links, 'C', 'A')).toBe(true);
    expect(wouldCreateCycle(links, 'C', 'X')).toBe(true);
  });

  it('allows a redundant or parallel link that does not loop', () => {
    expect(wouldCreateCycle(links, 'A', 'C')).toBe(false);
    expect(wouldCreateCycle(links, 'X', 'B')).toBe(false);
  });

  it('refuses a link from a task to itself', () => {
    expect(wouldCreateCycle([], 'A', 'A')).toBe(true);
  });

  it('refuses a link between a task and its summary, either way, when given the tasks', () => {
    expect(wouldCreateCycle(links, 'S', 'A', tasks)).toBe(true);
    expect(wouldCreateCycle(links, 'A', 'S', tasks)).toBe(true);
    expect(wouldCreateCycle(links, 'S', 'A')).toBe(false);
    expect(wouldCreateCycle(links, 'S', 'B', tasks)).toBe(false);
  });
});

describe('planned percent and variance', () => {
  const saudi = createCalendar({ workingWeekdays: SAUDI_WEEK });
  // Sunday 3rd to Thursday 7th January 2027, five working days.
  const week = { start: '2027-01-03', finish: '2027-01-07', duration: 5 };

  it('counts the working days due before the date', () => {
    expect(plannedPercentAt(week, '2027-01-01', saudi)).toBe(0);
    expect(plannedPercentAt(week, '2027-01-03', saudi)).toBe(0);
    expect(plannedPercentAt(week, '2027-01-05', saudi)).toBe(40);
    expect(plannedPercentAt(week, '2027-01-07', saudi)).toBe(80);
    expect(plannedPercentAt(week, '2027-01-08', saudi)).toBe(100);
    expect(plannedPercentAt(week, '2027-02-01', saudi)).toBe(100);
  });

  it('treats a milestone as due the day after its date', () => {
    const milestone = { start: '2027-01-07', finish: '2027-01-07', duration: 0 };
    expect(plannedPercentAt(milestone, '2027-01-07', saudi)).toBe(0);
    expect(plannedPercentAt(milestone, '2027-01-10', saudi)).toBe(100);
  });

  it('measures slips and gains against the baseline in working days', () => {
    expect(variance({ start: '2027-01-10', finish: '2027-01-14' }, { start: '2027-01-06', finish: '2027-01-12' }, saudi)).toEqual({
      startDays: 2,
      finishDays: 2,
    });
    expect(variance({ start: '2027-01-04', finish: '2027-01-05' }, { start: '2027-01-06', finish: '2027-01-07' }, saudi)).toEqual({
      startDays: -2,
      finishDays: -2,
    });
    expect(variance(week, week, saudi)).toEqual({ startDays: 0, finishDays: 0 });
  });
});
