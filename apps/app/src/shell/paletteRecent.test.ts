import { describe, expect, it } from 'vitest';
import { GROUPS, inGroupOrder, keptFrom, RECENT_MAX, remembered, type Kept } from './paletteRecent';

const row = (id: string, extra: Partial<Kept> = {}): Kept => ({ id, group: 'tasks', label: id, target: { kind: 'task', id }, ...extra });

describe('Recent in the command palette', () => {
  it('puts the row opened last at the top, once, and keeps only the last few', () => {
    let list: Kept[] = [];
    for (const id of ['a', 'b', 'c']) list = remembered(list, row(id));
    expect(list.map((k) => k.id)).toEqual(['c', 'b', 'a']);
    expect(remembered(list, row('a')).map((k) => k.id)).toEqual(['a', 'c', 'b']);
    for (let i = 0; i < 10; i++) list = remembered(list, row(`n${i}`));
    expect(list).toHaveLength(RECENT_MAX);
  });

  it('reads back only rows it can open, with addresses inside the app', () => {
    const kept = [
      row('task'),
      row('person', { group: 'people', target: { kind: 'person', id: 'p1' } }),
      row('risk', { group: 'risks', target: { kind: 'href', href: '/plan/plans/risks?focus=entry-1' } }),
      row('outside', { group: 'documents', target: { kind: 'href', href: 'https://example.com' } }),
      row('protocol', { group: 'documents', target: { kind: 'href', href: '//example.com' } }),
      { ...row('old'), group: 'decisions' },
      { id: 'broken', label: 'broken', group: 'tasks', target: { kind: 'run' } },
      null,
    ];
    expect(keptFrom(JSON.stringify(kept)).map((k) => k.id)).toEqual(['task', 'person', 'risk']);
    expect(keptFrom('not json')).toEqual([]);
    expect(keptFrom('{"id":"x"}')).toEqual([]);
    expect(keptFrom(null)).toEqual([]);
  });

  it('shows groups in one order, Recent first and other organisations last, keeping each group’s own order', () => {
    expect(GROUPS[0]).toBe('recent');
    expect(GROUPS[GROUPS.length - 1]).toBe('organisations');
    const rows = [row('t1'), row('o', { group: 'organisations' }), row('r', { group: 'risks' }), row('t2'), row('g', { group: 'goTo' })];
    expect(inGroupOrder(rows).map((r) => r.id)).toEqual(['g', 't1', 't2', 'r', 'o']);
  });
});
