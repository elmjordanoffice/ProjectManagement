import { describe, expect, it } from 'vitest';
import { tasksFound } from './find';

const plan = [
  { row: 1, name: 'Kick off the project' },
  { row: 3, name: 'Phase 12 survey' },
  { row: 12, name: 'Write the test plan' },
  { row: 13, name: 'اعتماد التصميم' },
  ...Array.from({ length: 12 }, (_, i) => ({ row: 20 + i, name: `Train group ${i + 1}` })),
];
const rows = (query: string) => tasksFound(plan, query).found.map((t) => t.row);

describe('finding a task to tie another one to', () => {
  it('offers the first tasks of the plan while nothing is written, and Enter takes none of them', () => {
    expect(rows('  ')).toHaveLength(8);
    expect(tasksFound(plan, '  ').first).toBeNull();
  });

  it('has the row of that number first, before a name that holds it', () => {
    expect(rows('12')).toEqual([12, 3, 31]);
    expect(tasksFound(plan, '١٢').first?.row).toBe(12);
  });

  it('finds a name however its letters are written, and takes the first in the plan', () => {
    expect(tasksFound(plan, 'TRAIN').first?.row).toBe(20);
    expect(tasksFound(plan, 'إعتماد').first?.row).toBe(13);
  });

  it('takes nothing where nothing fits', () => {
    expect(tasksFound(plan, 'invoice')).toEqual({ found: [], first: null });
  });
});
