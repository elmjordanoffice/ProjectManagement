import { describe, expect, it } from 'vitest';
import { dayNumber } from '../../time';
import type { Shape } from '../shapes';
import { broken, crossed, outside, overlapping, pieces, setWords, settle, type Said } from '../test/laws';
import { layReach, laySigns, SIGN_BAND, type SignsData, type SignsRow } from './index';

const d = dayNumber;
const small = (text: string): Said => [{ text, size: 13, line: 18 }];
const NAMES: Record<string, string> = {
  ux: 'UX design and clickable prototype',
  doc: 'Write the solution design document',
  env: 'Set up development and test environments',
  review: 'Integrate the appointment, prescription and test-result services with the hospital information system of every branch',
  m: 'Solution design accepted',
};
const words =
  (script: 'en' | 'ar') =>
  (key: string): Said => {
    const [kind, id = ''] = key.split(':');
    if (kind === 'name') return [{ text: NAMES[id]!, size: 16, line: 24 }];
    if (kind === 'sign' && id !== 'ux') return script === 'en' ? 'No sign, 24 days late by 10 March' : 'دون إشارة، متأخرة 24 يومًا حتى 10 مارس';
    if (kind === 'sign') return script === 'en' ? 'At risk, 4 March, 22 days after its date' : 'معرّض للخطر، 4 مارس، بعد موعده بـ22 يومًا';
    if (key === 'today') return small(script === 'en' ? 'Today' : 'اليوم');
    return small(script === 'en' ? 'February' : 'فبراير');
  };
const row = (id: string, due: string, over: Partial<SignsRow> = {}): SignsRow => ({ id, due: d(due), sign: null, late: null, milestone: false, open: false, ...over });
const late = d('2027-03-10');
const rows = [row('ux', '2027-02-10', { sign: d('2027-03-04') }), row('doc', '2027-02-14', { late }), row('env', '2027-02-21', { late }), row('review', '2027-02-28', { late }), row('m', '2027-03-07', { late, milestone: true, open: true })];
const data: SignsData = { rows, from: d('2027-01-21'), to: d('2027-03-10'), today: d('2027-03-10'), monthName: () => 'February' };
const lay = (over: Partial<SignsData> = {}, width = 1060, scale = 1, script: 'en' | 'ar' = 'en') => settle(width, scale, words(script), (r) => laySigns(r, { ...data, ...over }), script);
const red = (shapes: readonly Shape[]) => shapes.filter((s) => s.line === 'late');
const stones = (shapes: readonly Shape[]) => shapes.filter((s) => s.fill === 'risk');

const cases: [string, Partial<SignsData>][] = [
  ['a late sign and four without one', {}],
  ['a sign before its date', { rows: [row('ux', '2027-02-20', { sign: d('2027-01-25') }), row('m', '2027-03-07', { milestone: true })] }],
  ['a sign on its date, and a day either side', { rows: [row('ux', '2027-02-20', { sign: d('2027-02-20') }), row('doc', '2027-02-20', { sign: d('2027-02-19') }), row('m', '2027-02-20', { milestone: true, sign: d('2027-02-21') })] }],
  ['a sign the day before today', { rows: [row('ux', '2027-02-10', { sign: d('2027-03-09') })] }],
  ['a sign today', { rows: [row('ux', '2027-02-10', { sign: d('2027-03-10') })] }],
  ['a long way back, without today', { from: d('2026-05-01'), today: null }],
  ['late up to a day before today', { rows: [row('doc', '2027-02-14', { late: d('2027-03-08') }), row('env', '2027-02-21', { late: d('2027-02-22') })] }],
  ['something that came without a sign, today and before', { rows: [row('env', '2027-02-21'), row('review', '2027-03-10')] }],
];

describe('when the first sign came', () => {
  it.each(cases)('keeps its words apart, whole and off its lines: %s', (_, over) => {
    for (const script of ['en', 'ar'] as const)
      for (const [width, scale] of [[1060, 1], [720, 1], [640, 1], [350, 1], [320, 1], [350, 1.35], [350, 2], [1060, 2]] as const) {
        const { laid, room } = lay(over, width, scale, script);
        const all = setWords(laid.places, room);
        expect(overlapping(all)).toEqual([]);
        expect(outside(all, width, laid.height)).toEqual([]);
        expect(broken(laid.places, words(script), room)).toEqual([]);
        expect(crossed(all, laid.over)).toEqual([]);
      }
  });

  it('draws a red tick a day from the date to a sign that came after it, and to the last day known to be late where none came', () => {
    const drawn = red(lay().laid.over).map((s) => pieces(s.d).length);
    expect(drawn).toEqual([22, 24, 17, 10, 3]);
  });

  it('has words for every row, whether a sign came or not', () => {
    for (const width of [1060, 350]) expect(lay({}, width).laid.places.flatMap(({ key }) => (key.startsWith('sign:') ? [key.slice(5)] : []))).toEqual(rows.map((r) => r.id));
  });

  it('draws nothing late where the sign came before the date', () => {
    expect(red(lay({ rows: [row('ux', '2027-02-20', { sign: d('2027-01-25') })] }).laid.over)).toEqual([]);
  });

  it('gives a stone to each sign alone, on the day it came', () => {
    const { laid } = lay();
    expect(stones(laid.over)).toHaveLength(1);
  });

  it('starts each band two weeks before its date', () => {
    const { laid } = lay();
    const bands = laid.under.filter((s) => s.fill === 'fill').map((s) => pieces(s.d).flatMap(([a, , b]) => [a, b]));
    const per = (d('2027-02-21') - d('2027-02-14')) / (Math.max(...bands[2]!) - Math.max(...bands[1]!));
    expect(bands).toHaveLength(5);
    expect((Math.max(...bands[1]!) - Math.min(...bands[1]!)) * per).toBeCloseTo(SIGN_BAND, 1);
  });

  it('leaves today out once it is too far away', () => {
    const { laid } = lay({ today: null });
    expect(laid.places.some((p) => p.key === 'today')).toBe(false);
    expect(laid.over.some((s) => s.line === 'today')).toBe(false);
    expect(red(laid.over)).toHaveLength(5);
  });
});

describe('one milestone and its date', () => {
  const said = (key: string): Said => small({ today: 'Today', due: 'Its date, 17 January', on: 'Reached on 21 January' }[key]!);
  const reach = (over: { on?: number; today?: number }, width = 440, scale = 1) => settle(width, scale, said, (r) => layReach(r, { start: d('2027-01-10'), due: d('2027-01-17'), ...over }));

  it.each([
    ['reached after its date', { on: d('2027-01-21') }],
    ['reached a day after it', { on: d('2027-01-18') }],
    ['on its way', { today: d('2027-01-12') }],
    ['on its way since today', { today: d('2027-01-10') }],
  ])('keeps its words apart and inside: %s', (_, over) => {
    for (const [width, scale] of [[440, 1], [340, 1], [340, 1.35], [340, 2]] as const) {
      const { laid, room } = reach(over, width, scale);
      const all = setWords(laid.places, room);
      expect(overlapping(all)).toEqual([]);
      expect(outside(all, width, laid.height)).toEqual([]);
      expect(crossed(all, laid.shapes)).toEqual([]);
    }
  });

  it('draws a red tick for each day after its date, and none on the way to it', () => {
    expect(red(reach({ on: d('2027-01-21') }).laid.shapes).flatMap((s) => pieces(s.d))).toHaveLength(4);
    expect(red(reach({ today: d('2027-01-12') }).laid.shapes)).toEqual([]);
  });
});
