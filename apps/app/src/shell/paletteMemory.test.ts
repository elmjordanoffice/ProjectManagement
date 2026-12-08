import { describe, expect, it } from 'vitest';
import { fiveToAGroup, PER_GROUP, type Group } from './paletteRecent';

type R = { id: string; group: Group };
const row = (group: Group, id: string): R => ({ id, group });
const more = (group: Group, hidden: number): R => ({ id: `more-${group}-${hidden}`, group });

describe('project memory in the command palette', () => {
  it('shows five results to a group, then a row that shows the rest in place', () => {
    const rows = [...Array.from({ length: 7 }, (_, i) => row('entries', `e${i}`)), row('decisions', 'd0'), ...Array.from({ length: 7 }, (_, i) => row('tasks', `t${i}`))];
    const out = fiveToAGroup(rows, new Set(), more);
    expect(out.filter((r) => r.group === 'entries').map((r) => r.id)).toEqual(['e0', 'e1', 'e2', 'e3', 'e4', 'more-entries-2']);
    expect(out.filter((r) => r.group === 'decisions').map((r) => r.id)).toEqual(['d0']);
    // Groups that are not memory's are not cut.
    expect(out.filter((r) => r.group === 'tasks')).toHaveLength(7);
    // Asked for in full, a group shows every result.
    expect(fiveToAGroup(rows, new Set<Group>(['entries']), more).filter((r) => r.group === 'entries')).toHaveLength(7);
    expect(PER_GROUP).toBe(5);
  });
});
