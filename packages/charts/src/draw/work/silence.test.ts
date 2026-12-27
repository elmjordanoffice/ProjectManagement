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
const data: SilenceData = { since: d('2027-02-17'), needed: d('2027-02-28'), today: d('2027-03-10'), level: false };
const lay = (over: Partial<SilenceData> = {}, width = 520, scale = 1, script: 'en' | 'ar' = 'en') => settle(width, scale, words(script), (r) => laySilence(r, { ...data, ...over }), script);
/** The bars: what each is drawn in, where it starts and how long it is. */
const bars = (shapes: readonly Shape[]) =>
  shapes.flatMap((s) => {
    const [, x, along, round] = /^M([\d.]+) [\d.]+h([\d.]+)a([\d.]+) /.exec(s.d) ?? [];
    return x ? [{ of: s.fill ?? 'outline', from: Number(x) - Number(round), long: Number(along) + 2 * Number(round) }] : [];
  });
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

  it('draws one bar whatever the number of days: in ink until the day it was needed, in crimson after it, a day as long in both', () => {
    for (const over of [{}, { since: d('2026-10-01') }]) {
      const [before, after, ...more] = bars(lay(over).laid.over);
      expect([before!.of, after!.of, more]).toEqual(['ink', 'late', []]);
      const until = data.needed - (over.since ?? data.since!);
      // Each stands a little clear of the date's own line.
      expect((before!.long + 4) / until).toBeCloseTo((after!.long + 4) / 10, 0);
      expect(after!.from).toBeGreaterThan(before!.from + before!.long);
    }
  });

  it('is late from the day it was needed alone: before a word, and after a word that came later still', () => {
    for (const over of [{ since: null }, { since: d('2027-03-02') }]) expect(bars(lay(over).laid.over).map((x) => x.of)).toEqual(['late']);
    expect(bars(lay({ since: null, needed: d('2027-03-09') }).laid.over)).toHaveLength(1);
    expect(bars(lay({ needed: data.today }).laid.over).map((x) => x.of)).toEqual(['ink']);
  });

  it('outlines the days that are left, and says nothing of them in crimson', () => {
    expect(bars(lay(none).laid.over).map((x) => x.of)).toEqual(['outline']);
    expect(bars(lay({ needed: d('2027-03-14') }).laid.over).map((x) => x.of)).toEqual(['ink', 'outline']);
    expect(bars(lay({ ...none, needed: d('2027-08-31') }).laid.over).map((x) => x.of)).toEqual(['outline']);
  });

  it('stands on one ground beside another, whatever each has over its days', () => {
    const ground = (over: Partial<SilenceData>) => lay({ ...over, level: true }).laid.over.find((s) => s.line === 'today')!.d;
    const foot = (path: string) => pieces(path).map(([, y0, , y1]) => Math.max(y0, y1));
    expect(foot(ground({}))).toEqual(foot(ground(none)));
  });
});
