import { describe, expect, it } from 'vitest';
import { dayNumber } from '../time';
import { ticksAt, writtenLine, type WrittenDrawn, type WrittenRoom } from './writtenLine';

/** The days a contract writes, on the line of time (docs/delivery-and-agile.md section 4.2). */
const TODAY = dayNumber('2027-01-11');
const roomOf = (width: number, scale = 1, over: Partial<WrittenRoom> = {}): WrittenRoom => ({ width, scale, line: 20 * scale, space: 4 * scale, day: () => 48 * scale, name: (i) => Array.from({ length: 1 + (i % 5) }, (_, n) => (30 + ((i * 37 + n * 23) % 60)) * scale), month: 26 * scale, year: 30 * scale, ...over });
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

  it.each(SIZES)('keeps its names over the line and inside the page, with $n days at $width wide and $scale times the text', ({ width, scale, n }) => {
    const { names, y, stems } = writtenLine({ today: TODAY, days: days(n) }, roomOf(width, scale));
    expect(names.length).toBeGreaterThan(0);
    expect(names.length).toBeLessThanOrEqual(12);
    expect(stems).toHaveLength(names.length);
    for (const one of names) {
      const [from, to] = ends(one);
      expect(from).toBeGreaterThanOrEqual(0);
      expect(to).toBeLessThanOrEqual(width);
      expect(one.y).toBeGreaterThanOrEqual(0);
      expect(one.y + one.h).toBeLessThan(y - 12);
    }
  });

  it('says the day alone where its name has no room, as on a phone', () => {
    const { names } = writtenLine({ today: TODAY, days: days(10) }, roomOf(326, 1, { name: () => [] }));
    expect(names.length).toBeGreaterThanOrEqual(6);
    for (const one of names) expect([one.lines, one.h]).toEqual([[], 20]);
  });

  it('names the next day and the last before any other, whatever has passed', () => {
    const all = [TODAY - 80, TODAY - 40, TODAY - 3, ...days(57, 9)];
    const { names } = writtenLine({ today: TODAY, days: all }, roomOf(1056));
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

  it('draws no mark of a month whose name would stand under Today', () => {
    const drawn = writtenLine({ today: dayNumber('2027-03-10'), days: [dayNumber('2026-12-01'), dayNumber('2027-08-31')] }, roomOf(1056));
    expect(drawn.months.map((m) => new Date(m.on * 86_400_000).getUTCMonth() + 1)).not.toContain(3);
    expect(drawn.under.filter((s) => 'line' in s && s.width === 1)).toHaveLength(drawn.months.length);
  });

  it('sets its ticks out from Today, and has them at their places at the end', () => {
    const { ticks, y } = writtenLine({ today: TODAY, days: days(3) }, roomOf(1056));
    const xs = (t: number) => [...ticksAt(ticks, y, 5, t).matchAll(/M(-?[\d.]+)/g)].map((m) => Number(m[1]));
    expect(xs(0)).toEqual([5, 5, 5]);
    expect(xs(1).map(Math.round)).toEqual(ticks.map(({ x }) => Math.round(x)));
  });
});
