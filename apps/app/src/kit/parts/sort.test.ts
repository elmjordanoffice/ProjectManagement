import { describe, expect, it } from 'vitest';
import { nextSort, sorted } from './sort';

const rows = [
  { id: 'a', name: 'Milestone 10', due: '2027-08-31', cost: 900 },
  { id: 'b', name: 'milestone 2', due: null, cost: 36 },
  { id: 'c', name: 'البيئة', due: '2027-05-13', cost: 1200 },
  { id: 'd', name: 'Annex', due: '2027-05-13', cost: null },
];
const ids = (list: readonly { id: string }[]) => list.map((row) => row.id).join('');

describe('sorted', () => {
  it('puts numbers by their size and days by their date', () => {
    expect(ids(sorted(rows, (r) => r.cost, false, 'en'))).toBe('bacd');
    expect(ids(sorted(rows, (r) => r.due, false, 'en'))).toBe('cdab');
  });

  it('reads the numbers inside words as numbers, whatever the size of the letters', () => {
    expect(ids(sorted(rows.slice(0, 2), (r) => r.name, false, 'en'))).toBe('ba');
  });

  it('keeps what has no value last, both ways, and rows that are alike in the order they came', () => {
    expect(ids(sorted(rows, (r) => r.due, true, 'en'))).toBe('acdb');
    expect(ids(sorted(rows, (r) => r.cost, true, 'ar'))).toBe('cabd');
  });

  it('leaves the list it was given alone', () => {
    const given = [...rows];
    sorted(given, (r) => r.cost, false, 'en');
    expect(given).toEqual(rows);
  });
});

describe('nextSort', () => {
  it('goes up, then down, then back to the order the page gave', () => {
    const up = nextSort(null, 'due');
    expect(up).toEqual({ id: 'due', down: false });
    const down = nextSort(up, 'due');
    expect(down).toEqual({ id: 'due', down: true });
    expect(nextSort(down, 'due')).toBeNull();
    expect(nextSort(down, 'name')).toEqual({ id: 'name', down: false });
  });
});
