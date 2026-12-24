import { describe, expect, it } from 'vitest';
import type { Drawn } from '../types';
import { placeOf, placeOfShared, sizeOf, sprintOf } from './backlog';

const four = { id: 's4', number: 4 };
const five = { id: 's5', number: 5 };
const item = (id: string, rank: string, more: object = {}) => ({ id, rank, name: id, kind: 'story', sprint: null, status: 'not_started', estimate: 3, version: 2, ...more });

const page = () =>
  ({
    readAt: 1000,
    sprints: [four, five],
    groups: {
      current: { sprint: four, items: [item('a', '1', { sprint: four })] },
      next: { sprint: five, items: [] },
      notInSprint: [item('b', '2'), item('c', '4'), item('d', '6')],
      done: [item('z', '3', { status: 'done' })],
    },
    epics: [{ id: 'e', items: [item('b', '2')] }],
  }) as unknown as Drawn['backlog.page'];
const ids = (list: readonly { id: string }[] | undefined) => (list ?? []).map((i) => i.id).join('');

describe('an item’s place in the backlog', () => {
  it('takes the places its group holds, so nothing outside it moves', () => {
    const now = placeOf.draw(page(), { projectId: 'p', taskId: 'd', to: 0 });
    expect(ids(now.groups.notInSprint)).toBe('dbc');
    expect(now.groups.notInSprint.map((i) => i.rank)).toEqual(['2', '4', '6']);
    expect(now.groups.done[0]!.rank).toBe('3');
    expect(placeOf.back(page(), { projectId: 'p', taskId: 'd', to: 0 })).toEqual({ projectId: 'p', taskId: 'd', to: 2 });
  });

  it('is there once the page was read after it was kept', () => {
    const input = { projectId: 'p', taskId: 'd', to: 0 };
    expect(placeOf.reached({ moved: true, at: 1200 })).toBe(1200);
    expect(placeOf.see(page(), input)).toEqual({ version: 1000, set: 2 });
    expect(placeOf.see(page(), { ...input, taskId: 'gone' })).toBeNull();
  });
});

describe('an item put in a sprint from the backlog', () => {
  it('goes to its sprint’s own place, and back', () => {
    const input = { projectId: 'p', taskId: 'c', sprintId: 's5' };
    const now = sprintOf.draw(page(), input);
    expect([ids(now.groups.current?.items), ids(now.groups.next?.items), ids(now.groups.notInSprint)]).toEqual(['a', 'c', 'bd']);
    expect(sprintOf.back(page(), input)).toEqual({ ...input, sprintId: null });
    expect(ids(sprintOf.draw(now, { ...input, sprintId: null }).groups.notInSprint)).toBe('bcd');
  });
});

describe('an estimate given in the backlog', () => {
  it('stands in the list and under its epic', () => {
    const now = sizeOf.draw(page(), { projectId: 'p', taskId: 'b', estimate: 8 });
    expect([now.groups.notInSprint[0]!.estimate, now.epics[0]!.items[0]!.estimate]).toEqual([8, 8]);
  });
});

describe('the order the client’s product owner gives', () => {
  it('moves an item among those that aren’t done', () => {
    const shared = { readAt: 5, items: [item('a', ''), item('z', '', { status: 'done' }), item('b', ''), item('c', '')] } as unknown as Drawn['backlog.shared'];
    expect(ids(placeOfShared.draw(shared, { projectId: 'p', taskId: 'c', to: 0 }).items)).toBe('czab');
    expect(placeOfShared.see(shared, { projectId: 'p', taskId: 'c', to: 0 })).toEqual({ version: 5, set: 2 });
  });
});
