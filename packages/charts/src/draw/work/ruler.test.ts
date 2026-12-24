import { describe, expect, it } from 'vitest';
import { dayNumber } from '../../time';
import { broken, crossed, outside, overlapping, pieces, setWords, settle, type Said } from '../test/laws';
import { dayOnRuler, layRating, layRuler, rulerCentre, rulerPitch, weekStart, withinRuler, type RatingPlace, type RulerData } from './index';

const d = dayNumber;
const isOff = (day: number) => [5, 6].includes(new Date(day * 86_400_000).getUTCDay());
const data: RulerData = { today: d('2027-03-10'), last: d('2028-03-09'), value: null, isOff, notes: [d('2027-03-15')] };
const say = (key: string): Said => {
  const small = (text: string) => [{ text, size: 13, line: 18 }];
  if (key === 'today') return small('Today');
  if (key.startsWith('note')) return small('15 Mar approval needed');
  return small(key.startsWith('month') ? 'Mar' : '14');
};
const lay = (width: number, of: Partial<RulerData> = {}, scale = 1) => settle(width, scale, say, (room) => layRuler(room, { ...data, ...of }));

describe('the day ruler', () => {
  it.each([[660, 1], [350, 1], [320, 1], [660, 2], [350, 2]])('keeps its words apart, whole and clear of its marks at %i and text %i', (width, scale) => {
    for (const value of [null, d('2027-03-11'), d('2027-03-16'), d('2027-04-01'), d('2027-04-13'), data.last]) {
      const { laid, room } = lay(width, { value }, scale);
      const all = setWords(laid.places, room);
      expect(outside(all, width, laid.height)).toEqual([]);
      expect(overlapping(all)).toEqual([]);
      expect(broken(laid.places, say, room)).toEqual([]);
      expect(crossed(all, [...laid.shapes, ...(laid.hand ? [laid.hand] : [])])).toEqual([]);
    }
  });

  it('rests with today at its start, and moves the days under one mark once a day is given', () => {
    const { laid } = lay(660);
    expect(pieces(laid.shapes[0]!.d)[0]![0]).toBeLessThan(12);
    expect(laid.shapes[0]).toMatchObject({ line: 'today' });
    expect(laid.hand).toBeNull();
    const given = lay(660, { value: d('2027-04-13') }).laid;
    expect(pieces(given.hand!.d)[0]![0]).toBe(330);
  });

  it('says every date in view with large text too, on a line under today’s, and is as tall wherever it stands', () => {
    const heights = [null, d('2027-03-16'), d('2027-04-01'), data.last].map((value) => {
      const { laid } = lay(350, { value }, 2);
      if (value === null || value === d('2027-03-16')) expect(laid.places.map((p) => p.key)).toContain('note:0');
      return laid.height;
    });
    expect(new Set(heights).size).toBe(1);
  });

  it('shows no day before today or after the last', () => {
    const days = (of: Partial<RulerData>) => lay(660, of).laid.shapes.length;
    expect(days({ value: d('2027-03-11') })).toBe(1 + 28);
    expect(days({ value: data.last })).toBe(28);
  });

  it('gives a day to each place: 12 a day, more with larger text', () => {
    expect([1, 1.25, 2].map(rulerPitch)).toEqual([12, 12, 19.2]);
    const room = { width: 660, scale: 1 };
    const value = d('2027-04-13');
    expect(dayOnRuler(330, room, { ...data, value })).toBe(value);
    expect(dayOnRuler(330 + 24, room, { ...data, value })).toBe(value + 2);
    expect(dayOnRuler(0, room, data)).toBe(data.today + 1);
    expect(rulerCentre(room, data)).toBe(data.today + 27);
  });

  it('gives no day before tomorrow and none after the last', () => {
    expect([data.today - 5, data.today, data.today + 1, data.last, data.last + 9].map((day) => withinRuler(day, data) - data.today)).toEqual([1, 1, 1, 365, 365]);
  });

  it('stands days off lowest and the dates the app holds taller', () => {
    const { laid } = lay(660);
    const height = (day: string) => {
      const [, a, , b] = pieces(laid.shapes[d(day) - data.today]!.d)[0]!;
      return a - b;
    };
    expect([height('2027-03-11'), height('2027-03-12'), height('2027-03-13'), height('2027-03-15')]).toEqual([14, 7, 7, 22]);
  });

  it('numbers the first day of each working week, by the project’s own calendar', () => {
    expect(weekStart(data.today, isOff)).toBe(0);
    expect(weekStart(data.today, (day) => [0, 6].includes(new Date(day * 86_400_000).getUTCDay()))).toBe(1);
    expect(weekStart(data.today, () => false)).toBe(0);
    expect(lay(660).laid.numbers.slice(0, 3)).toEqual([d('2027-03-14'), d('2027-03-21'), d('2027-03-28')]);
  });

  it('always names the month in view', () => {
    for (const value of [null, d('2027-04-13'), d('2027-05-28'), d('2027-12-31')]) expect(lay(350, { value }).laid.months.length).toBeGreaterThan(0);
  });
});

describe('a ruler with a first day of its own', () => {
  const first = d('2027-04-05');

  it('gives no day before it, by a press or by a pull, and still shows the days before it', () => {
    expect(withinRuler(d('2027-03-20'), { ...data, first })).toBe(first);
    expect(withinRuler(d('2027-04-12'), { ...data, first })).toBe(d('2027-04-12'));
    const { laid } = lay(350, { first, value: d('2027-04-06') });
    expect(laid.places.some((p) => p.key === `day:${d('2027-04-04')}`)).toBe(true);
    expect(dayOnRuler(20, { width: 350, scale: 1 }, { ...data, first, value: d('2027-04-06') })).toBe(first);
  });

  it('begins there where it is before today, so that a day already given stands among its own', () => {
    const { laid } = lay(350, { first: d('2027-02-01'), value: d('2027-02-20') });
    expect(laid.numbers).toContain(d('2027-02-14'));
    expect(lay(350, { first: d('2027-02-01'), value: d('2027-02-03') }).laid.numbers.every((day) => day >= d('2027-02-01'))).toBe(true);
    expect(lay(350, { value: d('2027-03-12') }).laid.numbers.every((day) => day > data.today)).toBe(true);
  });
});

describe('the rating square', () => {
  const needs = ({ likelihood, impact }: RatingPlace) => Math.max(likelihood, impact) >= 4 && Math.min(likelihood, impact) >= 3;

  it('goes round what needs attention with one stepped line, by the rule it is given', () => {
    expect(layRating({ likelihood: 3, impact: 4 }, needs).shapes[0]).toMatchObject({ d: 'M88 1V88H132V132H219', dash: '3 3', line: 'control' });
    expect(layRating({ likelihood: 3, impact: 4 }, () => false).shapes.some((s) => s.dash)).toBe(false);
  });

  it('has no stone before anything is rated', () => {
    const stones = (value: RatingPlace | null) => layRating(value, needs).shapes.filter((s) => s.width !== 4.5).length;
    expect(stones(null)).toBe(stones({ likelihood: 1, impact: 1 }) - 1);
  });

  it('has 25 places as large as a finger, likelihood up and impact across', () => {
    const { side, places } = layRating({ likelihood: 1, impact: 1 }, needs);
    expect([side, places.length]).toEqual([220, 25]);
    expect(places.find((p) => p.likelihood === 5 && p.impact === 1)).toMatchObject({ s: 0, y: 0 });
    expect(places.find((p) => p.likelihood === 1 && p.impact === 5)).toMatchObject({ s: 176, y: 176 });
  });

  it('stands one stone where the rating is, and it sits up only when it needs a look', () => {
    const stones = (likelihood: number, impact: number) => layRating({ likelihood, impact }, needs).shapes.filter((s) => s.fill === 'risk' || s.line === 'ink');
    expect(stones(3, 4)).toHaveLength(1);
    expect(stones(3, 4)[0]).toMatchObject({ fill: 'risk' });
    expect(stones(3, 3)).toHaveLength(1);
    expect(stones(3, 3)[0]!.fill).toBeUndefined();
  });
});
