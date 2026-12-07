import { describe, expect, it } from 'vitest';
import { byText, nextSort, sortRows } from './tableSort';

describe('nextSort', () => {
  it('sorts a column one way, then the other, then hands back the list’s own order', () => {
    const first = nextSort(null, 'due');
    expect(first).toEqual({ key: 'due', direction: 'ascending' });
    const second = nextSort(first, 'due');
    expect(second).toEqual({ key: 'due', direction: 'descending' });
    expect(nextSort(second, 'due')).toBeNull();
    expect(nextSort(second, 'name')).toEqual({ key: 'name', direction: 'ascending' });
  });
});

describe('sortRows', () => {
  const rows = [
    { name: 'b', due: '2027-02-10' },
    { name: 'a', due: '2027-02-14' },
    { name: 'c', due: '2027-02-10' },
  ];
  const byDue = (x: { due: string }, y: { due: string }) => x.due.localeCompare(y.due);

  it('keeps rows that tie in the order they came in, either way round', () => {
    expect(sortRows(rows, byDue, 'ascending').map((r) => r.name)).toEqual(['b', 'c', 'a']);
    expect(sortRows(rows, byDue, 'descending').map((r) => r.name)).toEqual(['a', 'b', 'c']);
  });

  it('leaves the rows as they are when the column does not sort', () => {
    expect(sortRows(rows, undefined, 'ascending')).toEqual(rows);
  });
});

describe('byText', () => {
  it('puts empty values last', () => {
    expect(['', 'Dana', null, 'Ali'].sort(byText('en'))).toEqual(['Ali', 'Dana', '', null]);
  });
});
