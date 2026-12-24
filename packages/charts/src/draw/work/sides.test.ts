import { describe, expect, it } from 'vitest';
import { dayNumber } from '../../time';
import { crossed, outside, overlapping, setWords, settle, type Said } from '../test/laws';
import { laySides, type SidesRow } from './sides';

const d = dayNumber;
const NAMES: Record<string, [name: string, says?: string]> = {
  review: ['Client review of the design', 'Waits for two pieces of work'],
  data: ['Anonymised test data from the client'],
  kick: ['Project kick-off', 'done'],
  design: ['Solution design accepted'],
  integration: ['Integration complete'],
  release: ['Release for user acceptance testing'],
  train: ['Train forty client staff as trainers'],
  testing: ['User acceptance testing complete'],
  live: ['Go-live'],
  close: ['Hand over and close the project'],
};
const line = (id: string) => `15 or 22 Jun ${(NAMES[id] ?? [id]).join(' ')}`;
const row = (id: string, due: string, more: Partial<SidesRow> = {}): SidesRow => ({ id, due: d(due), or: null, mine: false, done: false, late: false, line: line(id), ...more });
const ROWS = [
  row('review', '2027-02-28', { mine: true }),
  row('data', '2027-05-23', { mine: true }),
  row('kick', '2027-01-17', { done: true }),
  row('design', '2027-03-07'),
  row('integration', '2027-04-30'),
  row('release', '2027-06-15', { or: d('2027-06-22') }),
  row('train', '2027-07-18'),
  row('testing', '2027-08-03'),
  row('live', '2027-08-31'),
  row('close', '2027-09-26'),
];
const monthName = (day: number) => new Date(day * 86_400_000).toLocaleString('en', { month: 'short', timeZone: 'UTC' });
const lay = (width: number, scale: number, rows: readonly SidesRow[] = ROWS, today = '2027-03-10') => {
  let form = 'lying';
  const say = (key: string): Said => {
    if (key === 'today') return [{ text: 'Today', size: 13, line: 18 }];
    if (key.startsWith('month:')) return [{ text: 'Mar', size: 13, line: 18 }];
    if (key === 'side:mine') return 'You owe';
    if (key === 'side:theirs') return 'Owed to you';
    if (key === 'more') return 'And 4 more';
    const id = key.slice(4);
    const [name, says = ''] = NAMES[id] ?? [id];
    return form === 'lying' ? line(id) : [{ text: `You owe · 15 or 22 Jun ${says}`, size: 13, line: 18 }, { text: name, size: 16, line: 22 }];
  };
  return settle(width, scale, say, (room) => {
    const laid = laySides(room, { today: d(today), from: d('2027-01-10'), rows, monthName });
    form = laid.form;
    return laid;
  });
};
const check = ({ laid, room }: ReturnType<typeof lay>, width: number) => {
  const all = setWords(laid.places, room);
  expect(outside(all, width, laid.height)).toEqual([]);
  expect(overlapping(all)).toEqual([]);
  expect(crossed(all, laid.over.filter((s) => s.line !== 'ink' || s.fill !== undefined))).toEqual([]);
};

describe('what two sides owe each other', () => {
  it.each([
    [1064, 1, 'lying'],
    [900, 1, 'lying'],
    [756, 1, 'facing'],
    [640, 1, 'facing'],
    [350, 1, 'standing'],
    [350, 2, 'standing'],
    [1064, 2, 'standing'],
  ] as const)('keeps its words apart, off its marks and on the page at %i and text %i', (width, scale, form) => {
    const settled = lay(width, scale);
    expect(settled.laid.form).toBe(form);
    check(settled, width);
  });

  it.each([1064, 756, 350])('stands with one side alone at %i, whichever it is', (width) => {
    for (const rows of [ROWS.filter((r) => r.mine), ROWS.filter((r) => !r.mine), [row('live', '2027-08-31', { mine: true })]]) check(lay(width, 1, rows), width);
  });

  it.each(['2027-01-10', '2027-05-01', '2027-09-26', '2027-12-01'])('finds room for today on %s', (today) => {
    for (const width of [1064, 350]) check(lay(width, 1, ROWS, today), width);
  });

  it('draws red for what it is told is late and nothing else, however long ago a date was', () => {
    const red = (rows: SidesRow[], width: number) => {
      const { laid } = lay(width, 1, rows, '2027-12-01');
      return [...laid.under, ...laid.over].filter((s) => s.line === 'late').length;
    };
    for (const width of [1064, 756, 350]) expect(red(ROWS, width)).toBe(0);
    expect(red([row('review', '2027-02-28', { mine: true, late: true }), row('design', '2027-03-07')], 1064)).toBe(1);
  });

  it('hands a long line to its list, and keeps what is open around today', () => {
    const many = Array.from({ length: 20 }, (_, i) => row(`m${i}`, `2027-${String(1 + Math.floor(i / 2)).padStart(2, '0')}-${i % 2 ? '20' : '05'}`, { done: i < 2 }));
    const { laid } = lay(350, 1, many, '2027-04-10');
    expect(laid.places.filter((p) => p.key.startsWith('row:')).map((p) => p.key)).toEqual(['m2', 'm3', 'm4', 'm5', 'm7', 'm8', 'm9', 'm10', 'm11', 'm12'].map((k) => `row:${k}`));
    expect(laid.left).toBe(10);
    expect(lay(350, 1, []).laid.height).toBe(0);
  });
});
