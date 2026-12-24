import { describe, expect, it } from 'vitest';
import { dayNumber } from '../../time';
import { crossed, outside, overlapping, pieces, setWords, settle, type Said } from '../test/laws';
import { layGiven, layTerm } from './given';

const d = dayNumber;
/** Friday and Saturday. */
const isOff = (day: number) => [5, 6].includes(new Date(day * 86_400_000).getUTCDay());
const TODAY = d('2027-03-10');

describe('a day somebody gave', () => {
  const say = (key: string): Said => (key === 'today' ? [{ text: 'Today', size: 13, line: 18 }] : key === 'said' ? '18 March' : 'Client review of the design can start after it, once the clickable prototype is in too');
  const lay = (width: number, scale: number, on: string, then = true) => settle(width, scale, say, (r) => layGiven(r, { today: TODAY, on: d(on), isOff, then }));

  it.each([[1064, 1], [560, 1], [350, 1], [320, 1], [1064, 2], [350, 2]])('keeps its words apart, off its marks and on the page at %i and text %i', (width, scale) => {
    for (const on of ['2027-03-10', '2027-03-11', '2027-03-18', '2027-04-20', '2027-09-30']) {
      const { laid, room } = lay(width, scale, on);
      const all = setWords(laid.places, room);
      expect(outside(all, width, laid.height), on).toEqual([]);
      expect(overlapping(all), on).toEqual([]);
      expect(crossed(all, laid.shapes), on).toEqual([]);
    }
  });

  it('draws a tick for every day until it, days off lowest', () => {
    const { laid } = lay(1064, 1, '2027-03-18', false);
    const days = pieces(laid.shapes[1]!.d);
    expect(days).toHaveLength(8);
    const heights = days.map(([, a, , b]) => a - b);
    expect(heights.filter((h) => h === Math.min(...heights))).toHaveLength(2);
    expect(laid.places.map((p) => p.key)).toEqual(['today', 'said']);
  });

  it('is a dashed line once nobody would count the days', () => {
    const { laid } = lay(350, 1, '2027-09-30', false);
    expect(pieces(laid.shapes[1]!.d).every(([, a, , b]) => a === b)).toBe(true);
  });
});

describe('a length with no date', () => {
  const say = (key: string): Said => (key === 'from' ? 'The day both arrive' : 'Your answer');

  it.each([[620, 1], [350, 1], [320, 1], [280, 1], [620, 2], [350, 2]])('keeps its two ends apart and on the page at %i and text %i', (width, scale) => {
    for (const days of [1, 5, 10, 20]) {
      const { laid, room } = settle(width, scale, say, (r) => layTerm(r, { days }));
      const all = setWords(laid.places, room);
      expect(outside(all, width, laid.height), String(days)).toEqual([]);
      expect(overlapping(all), String(days)).toEqual([]);
      expect(crossed(all, laid.shapes), String(days)).toEqual([]);
    }
  });

  it('has a tall tick for every working day, whatever lies between them', () => {
    for (const days of [5, 10, 15]) {
      const { laid } = settle(620, 1, say, (r) => layTerm(r, { days }));
      const heights = pieces(laid.shapes[1]!.d).map(([, a, , b]) => a - b);
      expect(heights.filter((h) => h === Math.max(...heights))).toHaveLength(days);
    }
  });
});
