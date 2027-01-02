import { describe, expect, it } from 'vitest';
import { dayNumber } from '../time';
import { feeBar, missed, terms, TERMS_WIDE, type TermFacts, type TermRoom } from './terms';

const day = (iso: string) => dayNumber(iso);
const NAMES = ['Project kick-off', 'Solution design accepted', 'Integration complete', 'Production environment ready', 'Release for user acceptance testing', 'User acceptance testing complete', 'Go-live'];
const FACTS: TermFacts = {
  today: day('2027-03-10'),
  dates: [
    { on: day('2027-01-17'), or: null, met: true },
    { on: day('2027-03-07'), or: null, met: false },
    { on: day('2027-04-30'), or: null, met: false },
    { on: day('2027-05-13'), or: null, met: false },
    { on: day('2027-06-15'), or: day('2027-06-22'), met: false },
    { on: day('2027-08-03'), or: null, met: false },
    { on: day('2027-08-31'), or: null, met: false },
  ],
  shares: [{ part: 10, date: null, met: true }, { part: 20, date: 1 }, { part: 30, date: 4 }, { part: 30, date: 6 }, { part: 10, date: null }],
};
/** The letters in the longest word of what releases each share. */
const LONGEST = [9, 10, 10, 7, 8];
const room = (width: number, scale = 1): TermRoom => ({ width, scale, line: 20 * scale, space: 4 * scale, day: () => 48 * scale, name: (i) => [NAMES[i]!.split(' ').map((word) => word.length * 7 * scale)], foot: () => 40 * scale, word: (i) => LONGEST[i]! * 7 * scale, month: (_, year) => (year ? 60 : 26) * scale });

describe('the terms of a contract', () => {
  for (const [width, scale] of [[1088, 1], [TERMS_WIDE, 1], [1088, 1.3]] as const) {
    it(`keeps every word inside ${width} at ${scale * 100}% and no two on each other`, () => {
      const drawn = terms(FACTS, room(width, scale));
      expect(drawn.names).toHaveLength(7);
      const boxes = drawn.names.map((n) => ({ from: n.end ? n.s - n.w : n.s, to: n.end ? n.s : n.s + n.w, y: n.y }));
      for (const b of boxes) {
        expect(b.from).toBeGreaterThanOrEqual(0);
        expect(b.to).toBeLessThanOrEqual(width);
      }
      boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => expect(Math.abs(a.y - b.y) > 1 || a.to <= b.from || b.to <= a.from).toBe(true)));
      for (const f of drawn.feet) {
        expect(f.s - f.w / 2).toBeGreaterThanOrEqual(-0.01);
        expect(f.s + f.w / 2).toBeLessThanOrEqual(width + 0.01);
        expect(f.w).toBeGreaterThanOrEqual(LONGEST[f.i]! * 7 * scale - 0.01);
      }
      drawn.feet.slice(1).forEach((f, i) => expect(f.s - f.w / 2).toBeGreaterThanOrEqual(drawn.feet[i]!.s + drawn.feet[i]!.w / 2));
    });
  }

  it('keeps a gap between its months as wide as each is written, and says the year where a name comes again', () => {
    const long = { ...FACTS, dates: [...FACTS.dates.slice(0, 6), { on: day('2028-09-10'), or: null, met: false }] };
    // August and September are the widest names in Arabic.
    const wide = (on: number, year: boolean) => [26, 30, 28, 26, 26, 30, 30, 48, 42, 40, 38, 40][new Date(on * 86_400_000).getUTCMonth()]! + (year ? 34 : 0);
    for (const width of [1088, 900, TERMS_WIDE]) {
      const { months } = terms(long, { ...room(width), month: wide });
      months.slice(1).forEach((m, i) => expect(months[i]!.s + wide(months[i]!.on, months[i]!.year) + 8).toBeLessThanOrEqual(m.s));
      expect(months.filter((m) => m.year).map((m) => new Date(m.on * 86_400_000).getUTCFullYear())).toEqual([2028]);
      expect(months.every((m, i) => i === 0 || m.year === (m.on >= day('2028-01-01') && months[i - 1]!.on < day('2028-01-01')))).toBe(true);
    }
    expect(terms(FACTS, { ...room(1088), month: wide }).months.some((m) => m.year)).toBe(false);
  });

  it('takes the room a small share needs for its name from the shares beside it', () => {
    const small = { ...FACTS, shares: [{ part: 5, date: null }, { part: 45, date: 1 }, { part: 45, date: 6 }, { part: 5, date: null }] };
    const feet = terms(small, { ...room(TERMS_WIDE), word: () => 90 }).feet.map((f) => [Math.round(f.s - f.w / 2), Math.round(f.s + f.w / 2)]);
    expect(feet).toEqual([[0, 90], [98, 346], [354, 602], [610, 700]]);
  });

  it('joins each share to its date, and one that nothing dates to nothing', () => {
    const joins = terms(FACTS, room(1088)).under.filter((s) => 'd' in s && /^M[\d. ]+V[\d.]+H[\d.]+V/.test(s.d));
    expect(joins).toHaveLength(3);
    expect(joins.map((s) => ('line' in s ? s.line : null))).toEqual(['late', 'ink', 'ink']);
  });

  it('fills a share whose date came and edges one whose date was missed in red', () => {
    const { shapes, boxes } = feeBar(FACTS, 1000, 0, 60);
    expect(boxes.map((b) => Math.round(b.w))).toEqual([100, 200, 300, 300, 100]);
    expect(shapes[0]).toMatchObject({ fill: 'ink' });
    expect(shapes[1]).toMatchObject({ line: 'late', width: 2 });
    expect(shapes[4]).toMatchObject({ line: 'ink' });
  });

  it('counts no day of a date that was delivered and waits, and draws its share open', () => {
    const delivered = { on: day('2027-03-10'), or: null, met: false, delivered: true };
    expect(missed(delivered, day('2027-04-01'))).toBe(false);
    const { shapes } = feeBar({ today: day('2027-04-01'), dates: [delivered], shares: [{ part: 100, date: 0 }] }, 300, 1, 30);
    expect(shapes[0]).toMatchObject({ fill: 'ground', line: 'ink' });
  });

  it('draws a date met on another day where it was met, and the contract’s own mark, open, on its day', () => {
    const facts = (metOn: string | null) => ({ today: day('2027-03-10'), dates: [{ on: day('2026-09-30'), or: null, met: true, metOn: metOn === null ? null : day(metOn) }], shares: [] });
    const marks = (metOn: string | null) => terms(facts(metOn), room(1088)).over.slice(1, -1);
    const [own] = terms({ ...facts(null), dates: [{ on: day('2026-09-30'), or: null, met: false }] }, room(1088)).over.slice(1, -1);
    expect(marks(null)).toHaveLength(1);
    const late = marks('2026-10-28');
    expect(late).toHaveLength(2);
    expect(late[0]).toEqual(own);
    expect(late[1]).toMatchObject({ fill: 'ink' });
    expect(late[1]!.d).not.toBe(marks(null)[0]!.d);
    // A day on the line is the line's as well: one met before every other date still stands inside it.
    expect(terms(facts('2026-06-01'), room(1088)).months[0]!.on).toBeLessThan(day('2026-08-01'));
  });

  it('counts a date given twice as missed only once both have passed', () => {
    const twice = { on: day('2027-06-15'), or: day('2027-06-22'), met: false };
    expect(missed(twice, day('2027-06-18'))).toBe(false);
    expect(missed(twice, day('2027-06-23'))).toBe(true);
  });

  it('stands without a fee, and with a single date', () => {
    expect(terms({ ...FACTS, shares: [] }, room(1088)).shares).toEqual([]);
    expect(terms({ ...FACTS, dates: [FACTS.dates[6]!], shares: [] }, room(720)).names).toHaveLength(1);
  });
});
