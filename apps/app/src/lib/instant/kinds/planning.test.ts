import { describe, expect, it } from 'vitest';
import type { Drawn } from '../types';
import { chosenFor, estimateOf } from './planning';

type Page = Drawn['sprints.planning'];
const item = (id: string, rank: string, estimate: number | null, sprint: string | null = null) => ({ id, rank, estimate, version: 3, status: 'not_started', sprint: sprint ? { id: sprint, number: 5, name: null } : null });
const closed = (number: number, points: number, items: number) => ({ number, name: null, pointsTenths: points * 10, items });
const page = () =>
  ({
    estimates: 'points',
    sprint: { id: 's5', number: 5, name: null },
    chosen: [item('b', '0m', 3, 's5')],
    backlog: [item('a', '0k', 5), item('c', '0n', 8), item('d', '0p', null)],
    lastClosed: [closed(1, 13, 4), closed(2, 18, 6), closed(3, 17, 5)],
  }) as unknown as Page;
const input = { projectId: 'p', taskId: 'a', sprintId: 's5' };

describe('an item chosen for the next sprint, drawn before the server has answered', () => {
  it('goes into the sprint in the backlog’s own order, and what is chosen follows', () => {
    const now = chosenFor.draw(page(), input);
    expect(now.chosen.map((i) => i.id)).toEqual(['a', 'b']);
    expect(now.backlog.map((i) => i.id)).toEqual(['c', 'd']);
    expect(now.guide).toEqual({ unit: 'points', chosen: 8, unestimated: 0, average: 16, best: 18, moreThanBest: false });
    expect(chosenFor.see(now, input)).toEqual({ version: 3, set: 's5' });
  });

  it('is counted in items, with the average in items, as soon as one has no estimate', () => {
    expect(chosenFor.draw(page(), { ...input, taskId: 'd' }).guide).toEqual({ unit: 'items', chosen: 2, unestimated: 1, average: 5, best: 6, moreThanBest: false });
  });

  it('goes back to its own place in the backlog', () => {
    const now = chosenFor.draw(page(), { ...input, taskId: 'b', sprintId: null });
    expect([now.chosen.map((i) => i.id), now.backlog.map((i) => i.id), now.guide.chosen]).toEqual([[], ['a', 'b', 'c', 'd'], 0]);
    expect(chosenFor.back(page(), { ...input, taskId: 'b', sprintId: null })).toEqual({ ...input, taskId: 'b' });
  });

  it('changes nothing where the item is gone or there already', () => {
    const was = page();
    expect(chosenFor.draw(was, { ...input, taskId: 'gone' })).toBe(was);
    expect(chosenFor.draw(was, { ...input, taskId: 'b' })).toBe(was);
    expect(chosenFor.back(was, { ...input, taskId: 'gone' })).toBeNull();
  });
});

describe('an estimate given where the sprint is planned', () => {
  it('counts at once where the item is chosen, and is put back', () => {
    const change = { projectId: 'p', taskId: 'b', estimate: 5 };
    expect(estimateOf.draw(page(), change).guide.chosen).toBe(5);
    expect(estimateOf.back(page(), change)).toEqual({ ...change, estimate: 3 });
    expect(estimateOf.see(page(), change)).toEqual({ version: 3, set: 3 });
  });
});
