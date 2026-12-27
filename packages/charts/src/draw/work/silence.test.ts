import { describe, expect, it } from 'vitest';
import { dayNumber } from '../../time';
import type { Shape } from '../shapes';
import { broken, crossed, outside, overlapping, pieces, setWords, settle, type Said } from '../test/laws';
import { laySilence, type SilenceData } from './index';

const d = dayNumber;
const words =
  (script: 'en' | 'ar') =>
  (key: string): Said => {
    if (key === 'today') return [{ text: script === 'en' ? 'Today' : 'اليوم', size: 13, line: 18 }];
    if (key === 'needed') return [{ text: script === 'en' ? 'Needed 28 February' : 'مطلوب في 28 فبراير', size: 14, line: 20 }];
    return [{ text: script === 'en' ? 'Last word 17 February, 21 days ago' : 'آخر خبر في 17 فبراير، قبل 21 يومًا', size: 14, line: 20 }];
  };
const data: SilenceData = { since: d('2027-02-17'), needed: d('2027-02-28'), today: d('2027-03-10'), off: () => false, level: false };
const lay = (over: Partial<SilenceData> = {}, width = 520, scale = 1, script: 'en' | 'ar' = 'en') => settle(width, scale, words(script), (r) => laySilence(r, { ...data, ...over }), script);
const count = (shapes: readonly Shape[], line: Shape['line']) => shapes.filter((s) => s.line === line).reduce((n, s) => n + pieces(s.d).length, 0);
/** The lines alone, without the diamonds. */
const open = (shapes: readonly Shape[]) => shapes.filter((s) => !s.fill);
const none = { since: null, needed: d('2027-03-21') };

const cases: [string, Partial<SilenceData>][] = [
  ['the day needed among the days of silence', {}],
  ['needed yesterday, and the last word long before it', { needed: d('2027-03-09') }],
  ['needed today', { needed: d('2027-03-10') }],
  ['no word at all, and days to go', none],
  ['a day to go', { since: null, needed: d('2027-03-11') }],
  ['no word at all, and past its date', { since: null }],
  ['a last word, and still ahead', { needed: d('2027-03-14') }],
  ['a last word after the day it was needed', { since: d('2027-03-02'), needed: d('2027-02-20') }],
  ['far more days than can be counted', { since: d('2026-10-01') }],
  ['far more days to go than can be counted', { since: null, needed: d('2027-08-31') }],
];

describe('the days without a word', () => {
  it.each(cases)('keeps its words apart, whole and off its lines: %s', (_, over) => {
    for (const script of ['en', 'ar'] as const)
      for (const level of [false, true])
        for (const [width, scale] of [[520, 1], [350, 1], [320, 1], [350, 1.35], [350, 2], [520, 2]] as const) {
          const { laid, room } = lay({ ...over, level }, width, scale, script);
          const all = setWords(laid.places, room);
          expect(overlapping(all)).toEqual([]);
          expect(outside(all, width, laid.height)).toEqual([]);
          expect(broken(laid.places, words(script), room)).toEqual([]);
          expect(crossed(all, laid.over)).toEqual([]);
        }
  });

  it('draws a tick a day since the last word, in ink and never red', () => {
    const { over } = lay().laid;
    // Twenty-one days, and the line under the day it was needed. The diamond is drawn round in ink too.
    expect(count(open(over), 'ink')).toBe(22);
    expect(count(over, 'late')).toBe(0);
  });

  it('keeps the day it was needed as far from the first day after it as the days are from each other', () => {
    for (const width of [520, 350]) {
      const { over } = lay({ since: null }, width).laid;
      const [ticked, pin] = over.filter((s) => s.line === 'ink' && !s.fill);
      const across = pieces(ticked!.d).map(([x]) => x);
      expect(across).toHaveLength(10);
      expect(across[0]! - pieces(pin!.d)[0]![0]).toBeGreaterThanOrEqual(8);
      expect(across.at(-1)!).toBeLessThan(width);
    }
  });

  it('draws the days that are left as planned ones, the days off lowest', () => {
    const { over } = lay({ ...none, off: (day) => [d('2027-03-12'), d('2027-03-13'), d('2027-03-19'), d('2027-03-20')].includes(day) }).laid;
    expect(count(open(over), 'ink')).toBe(0);
    const left = pieces(over.find((s) => s.line === 'planned')!.d).map(([, y0, , y1]) => Math.abs(y1 - y0));
    expect(left).toHaveLength(11);
    expect(left.filter((h) => h === Math.min(...left))).toHaveLength(4);
  });

  it('stands on one ground beside another, whatever each has over its days', () => {
    const ground = (over: Partial<SilenceData>) => lay({ ...over, level: true }).laid.over.find((s) => s.line === 'today')!.d;
    const foot = (path: string) => pieces(path).map(([, y0, , y1]) => Math.max(y0, y1));
    expect(foot(ground({}))).toEqual(foot(ground(none)));
  });
});
