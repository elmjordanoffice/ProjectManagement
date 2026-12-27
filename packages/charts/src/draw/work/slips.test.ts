import { describe, expect, it } from 'vitest';
import { dayNumber } from '../../time';
import { crossed, isContractDay, outside, overlapping, settle, setWords, type Said } from '../test/laws';
import { laySlips, type SlipsRow } from './slips';

const d = dayNumber;
const row = (id: string, due: string, lands: string | null, more: { or?: string; met?: string; delivered?: string } = {}): SlipsRow => ({ id, due: d(due), or: more.or ? d(more.or) : null, lands: lands ? d(lands) : null, met: more.met ? d(more.met) : null, ...(more.delivered ? { delivered: d(more.delivered) } : {}) });
const ROWS = [
  row('design', '2027-03-07', '2027-04-04'),
  row('integration', '2027-04-30', '2027-05-30'),
  row('release', '2027-06-15', '2027-07-11', { or: '2027-06-22' }),
  row('testing', '2027-08-03', '2027-08-29'),
];
const monthName = (day: number) => new Date(day * 86_400_000).toLocaleString('en', { month: 'short', timeZone: 'UTC' });
const say = (key: string): Said => (key === 'today' ? 'Today' : key.startsWith('month:') ? [{ text: 'Mar', size: 13, line: 18 }] : [{ text: 'Release for user acceptance testing' }, { text: '15 or 22 Jun → 11 Jul  19 or 26 days late' }]);
const lay = (width: number, scale: number, rows: readonly SlipsRow[] = ROWS) => settle(width, scale, say, (r) => laySlips(r, { today: d('2027-03-10'), rows, monthName }));

describe('several dates of the contract', () => {
  it.each([[611, 1], [350, 1], [320, 1], [756, 1], [611, 2], [350, 2]])('keeps its words apart, off its marks and on the page at %i and text %i', (width, scale) => {
    const { laid, room } = lay(width, scale);
    const all = setWords(laid.places, room);
    expect(outside(all, width, laid.height)).toEqual([]);
    expect(overlapping(all)).toEqual([]);
    expect(crossed(all, laid.over)).toEqual([]);
  });

  it('draws a slip in red and what is on time in ink', () => {
    const red = (rows: SlipsRow[]) => lay(611, 1, rows).laid.over.filter((s) => s.line === 'late').length;
    expect(red([row('a', '2027-04-30', '2027-05-30')])).toBeGreaterThan(1);
    expect(red([row('a', '2027-04-30', '2027-04-20')])).toBe(0);
    expect(red([row('a', '2027-04-30', null)])).toBe(0);
  });

  it('draws a date that was met on its day, with nothing dashed', () => {
    const { laid } = lay(611, 1, [row('a', '2027-02-01', null, { met: '2027-02-10' })]);
    expect(laid.over.some((s) => s.line === 'late')).toBe(false);
    expect(laid.over.some((s) => s.fill === 'ink')).toBe(true);
  });

  it('stands a delivery that waits on its day as an outline, with no red and nothing solid', () => {
    const { laid } = lay(611, 1, [row('a', '2027-02-01', '2027-04-10', { delivered: '2027-03-01' })]);
    expect(laid.over.some((s) => s.line === 'late')).toBe(false);
    expect(laid.over.filter((s) => s.fill === 'ink')).toEqual([]);
    expect(laid.over.filter((s) => s.fill === 'ground')).toHaveLength(1);
    expect(laid.over.filter(isContractDay)).toHaveLength(1);
    // By its date, there is nothing to draw between the two.
    expect(lay(611, 1, [row('a', '2027-04-01', null, { delivered: '2027-03-01' })]).laid.over.some((s) => s.width === 3)).toBe(false);
  });

  it('leaves what was met for the list before anything open', () => {
    const many = Array.from({ length: 11 }, (_, i) => row(`r${i}`, `2027-${String(i + 1).padStart(2, '0')}-15`, null, i < 3 ? { met: `2027-${String(i + 1).padStart(2, '0')}-14` } : {}));
    const { laid } = lay(611, 1, many);
    expect(laid.left).toBe(4);
    expect(laid.places.filter((p) => p.key.startsWith('row:')).map((p) => p.key)).toEqual(['row:r3', 'row:r4', 'row:r5', 'row:r6', 'row:r7', 'row:r8', 'row:r9']);
    expect(lay(611, 1, []).laid.height).toBe(0);
  });
});
