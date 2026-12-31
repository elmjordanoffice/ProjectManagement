import { describe, expect, it } from 'vitest';
import { inGroups, PER_GROUP, type Group } from './paletteRecent';

type R = { id: string; group: Group };
const some = (group: Group, count: number): R[] => Array.from({ length: count }, (_, i) => ({ id: `${group}${i}`, group }));
const ids = (rows: readonly R[] | undefined) => rows?.map((r) => r.id);

describe('search’s groups', () => {
  it('hold five of what was found, whatever it is, and the rest once it is asked for', () => {
    const rows = [...some('entries', 7), ...some('decisions', 1), ...some('tasks', 6)];
    const of = (whole: Group[], group: Group) => inGroups(rows, PER_GROUP.found, new Set(whole)).find((g) => g.group === group);
    expect(ids(of([], 'entries')?.rows)).toEqual(['entries0', 'entries1', 'entries2', 'entries3', 'entries4']);
    expect(ids(of([], 'entries')?.hidden)).toEqual(['entries5', 'entries6']);
    expect(ids(of([], 'tasks')?.hidden)).toEqual(['tasks5']);
    expect(of([], 'decisions')?.hidden).toEqual([]);
    expect(of(['entries'], 'entries')?.rows).toHaveLength(7);
    expect(of(['entries'], 'entries')?.hidden).toEqual([]);
  });

  it('hold two passages of the documents, so that the way to Deputy under them stays in sight', () => {
    const [passages] = inGroups(some('passages', 5), PER_GROUP.found, new Set());
    expect(ids(passages?.rows)).toEqual(['passages0', 'passages1']);
    expect(ids(passages?.hidden)).toHaveLength(3);
  });

  it('stand in one order: what was opened first, what the project holds before its documents, and both before other projects', () => {
    const order = inGroups((['organisations', 'projects', 'library', 'passages', 'titles', 'risks', 'tasks', 'goTo', 'recent'] as const).flatMap((g) => some(g, 1)), PER_GROUP.offered, new Set()).map((g) => g.group);
    expect(order).toEqual(['recent', 'goTo', 'tasks', 'risks', 'titles', 'passages', 'library', 'projects', 'organisations']);
  });

  it('put what was sent to a client before all else', () => {
    const order = inGroups((['goTo', 'sent', 'documents'] as const).flatMap((g) => some(g, 1)), PER_GROUP.found, new Set(), 'sent').map((g) => g.group);
    expect(order).toEqual(['sent', 'goTo', 'documents']);
  });
});
