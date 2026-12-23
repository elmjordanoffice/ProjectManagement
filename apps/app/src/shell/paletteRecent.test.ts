import { describe, expect, it } from 'vitest';
import { keptFrom, RECENT_MAX, remembered, type Kept } from './paletteRecent';

const row = (id: string, extra: Partial<Kept> = {}): Kept => ({ id, group: 'tasks', label: id, target: { kind: 'task', id }, ...extra });

describe('what was opened lately', () => {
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
      { ...row('old'), group: 'retired' },
      { id: 'broken', label: 'broken', group: 'tasks', target: { kind: 'run' } },
      null,
    ];
    expect(keptFrom(JSON.stringify(kept)).map((k) => k.id)).toEqual(['task', 'person', 'risk']);
    expect(keptFrom('not json')).toEqual([]);
    expect(keptFrom('{"id":"x"}')).toEqual([]);
    expect(keptFrom(null)).toEqual([]);
  });
});
