import { describe, expect, it } from 'vitest';
import { dayNumber } from '../time';
import { ticksAt, writtenLine, type WrittenDrawn, type WrittenRoom } from './writtenLine';

/** The days a contract writes, on the line of time (docs/delivery-and-agile.md section 4.2). */
const TODAY = dayNumber('2027-01-11');
const roomOf = (width: number, scale = 1, over: Partial<WrittenRoom> = {}): WrittenRoom => ({ width, scale, name: (i) => (60 + ((i * 37) % 170)) * scale, month: 26 * scale, year: 30 * scale, steps: 10, ...over });
const days = (n: number, every = 21, from = 6) => Array.from({ length: n }, (_, i) => TODAY + from + i * every);
const ends = ({ s, w, end }: WrittenDrawn['names'][number]): [number, number] => (end ? [s - w, s] : [s, s + w]);

/** Every size of page, text and contract that it is drawn at. */
const SIZES = [340, 640, 700, 1056].flatMap((width) => [1, 2].flatMap((scale) => [1, 2, 10, 60].map((n) => ({ width, scale, n }))));

describe('the line of the days that a contract writes', () => {
  it('is there with the months to come and nothing on it before any day is known', () => {
    const drawn = writtenLine({ today: TODAY, days: [] }, roomOf(1056));
    expect(drawn.ticks).toEqual([]);
    expect(drawn.names).toEqual([]);
    expect(drawn.months.length).toBeGreaterThanOrEqual(6);
    expect(drawn.today.s).toBeLessThan(10);
  });

  it.each(SIZES)('has a tick for each of $n days, at $width wide and $scale times the text', ({ width, scale, n }) => {
    const drawn = writtenLine({ today: TODAY, days: days(n) }, roomOf(width, scale));
    expect(drawn.ticks).toHaveLength(n);
    for (const { x } of drawn.ticks) {
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThanOrEqual(width);
    }
    expect([...drawn.ticks].sort((a, b) => a.x - b.x)).toEqual(drawn.ticks);
  });

  it.each(SIZES)('lets no name touch another or leave the page, with $n days at $width wide and $scale times the text', ({ width, scale, n }) => {
    const { names, y } = writtenLine({ today: TODAY, days: days(n) }, roomOf(width, scale));
    expect(names.length).toBeGreaterThan(0);
    expect(names.length).toBeLessThanOrEqual(12);
    for (const [k, one] of names.entries()) {
      const [from, to] = ends(one);
      // A name that is wider than the page can't help it.
      if (one.w < width / 2) {
        expect(from).toBeGreaterThanOrEqual(-1);
        expect(to).toBeLessThanOrEqual(width + 9);
      }
      expect(one.y + 20 * scale).toBeLessThanOrEqual(y);
      for (const other of names.slice(k + 1)) {
        const [a, b] = ends(other);
        expect(one.y !== other.y || to <= a + 8 || b <= from + 8).toBe(true);
      }
    }
  });

  it('leaves a day’s words out where a narrow window has room for them on neither side', () => {
    const { names, ticks } = writtenLine({ today: TODAY, days: days(60) }, roomOf(280, 2, { name: (i) => (i === 0 ? 156 : i === 59 ? 190 : 214), steps: 2 }));
    expect(ticks).toHaveLength(60);
    expect(names.map((n) => n.i)).toEqual([0, 59]);
    for (const one of names) {
      const [from, to] = ends(one);
      expect(from).toBeGreaterThanOrEqual(-8);
      expect(to).toBeLessThanOrEqual(280 + 8);
    }
  });

  it('names the next day and the last before any other, whatever has passed', () => {
    const all = [TODAY - 80, TODAY - 40, TODAY - 3, ...days(57, 9)];
    const { names } = writtenLine({ today: TODAY, days: all }, roomOf(1056, 1, { steps: 2 }));
    expect(names.map((n) => n.i)).toContain(3);
    expect(names.map((n) => n.i)).toContain(59);
    // Where all of them are over, the last of them is the one that counts.
    const over = writtenLine({ today: TODAY, days: [TODAY - 90, TODAY - 60, TODAY - 30] }, roomOf(1056));
    expect(over.names.map((n) => n.i)).toContain(2);
    expect(over.today.s).toBeGreaterThan(over.ticks[2]!.x);
  });

  it('says the year at January wherever it passes one, however few months have room', () => {
    for (const today of ['2027-02-11', '2027-03-11', '2027-05-11'].map(dayNumber))
      for (const width of [340, 700, 1056]) {
        const { months } = writtenLine({ today, days: [today + 500] }, roomOf(width));
        expect(months.filter((m) => m.year)).toHaveLength(1);
      }
  });

  it('names the months of a year and the years of a long contract, and none of them under Today', () => {
    const year = writtenLine({ today: TODAY, days: days(10) }, roomOf(1056));
    expect(year.months.some((m) => !m.year)).toBe(true);
    const long = writtenLine({ today: TODAY, days: [TODAY + 30, TODAY + 365 * 5] }, roomOf(1056));
    expect(long.months.every((m) => m.year)).toBe(true);
    for (const { months, today } of [year, long]) for (const m of months) expect(m.s > today.s + 30 || m.s + 26 < today.s).toBe(true);
  });

  it('sets its ticks out from Today, and has them at their places at the end', () => {
    const { ticks, y } = writtenLine({ today: TODAY, days: days(3) }, roomOf(1056));
    const xs = (t: number) => [...ticksAt(ticks, y, 5, t).matchAll(/M(-?[\d.]+)/g)].map((m) => Number(m[1]));
    expect(xs(0)).toEqual([5, 5, 5]);
    expect(xs(1).map(Math.round)).toEqual(ticks.map(({ x }) => Math.round(x)));
  });
});
