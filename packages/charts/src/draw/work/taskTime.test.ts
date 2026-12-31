import { describe, expect, it } from 'vitest';
import { dayNumber } from '../../time';
import type { Shape } from '../shapes';
import { broken, crossed, isContractDay, outside, overlapping, pieces, settle, setWords, type Said } from '../test/laws';
import { layTaskTime, type TaskTimeData } from './index';

const d = dayNumber;
const today = d('2027-03-10');
const small = (text: string): Said => [{ text, size: 13, line: 18 }];
const said: Record<'en' | 'ar', Record<string, Said>> = {
  en: { today: small('Today'), begun: small('Started 2 Feb'), from: small('Planned from 1 Mar'), due: small('Due 14 Feb'), to: small('Planned 25 Apr, 7 days after'), lands: small('17 Mar, 31 days late'), delivered: small('Delivered on 10 Mar') },
  ar: { today: small('اليوم'), begun: small('بدأت 2 فبراير'), from: small('مخططة من 1 مارس'), due: small('موعدها 14 فبراير'), to: small('مخططة حتى 25 أبريل، بعده بـ7 أيام'), lands: small('17 مارس، متأخرة 31 يومًا'), delivered: small('سُلِّم في 10 مارس') },
};
const wordsOf = (data: Partial<TaskTimeData>, script: 'en' | 'ar') => (key: string) => said[script][key === 'from' && data.started !== false ? 'begun' : key]!;
const lay = (data: Partial<TaskTimeData>, width = 380, scale = 1, script: 'en' | 'ar' = 'en') =>
  settle(width, scale, wordsOf(data, script), (r) => layTaskTime(r, { today, from: d('2027-02-02'), started: true, due: d('2027-02-14'), to: d('2027-02-14'), ...data }), script);

const xs = (shape: Shape) => pieces(shape.d).flatMap(([a, , b]) => [a, b]);
const red = (shapes: readonly Shape[]) => shapes.filter((s) => s.line === 'late' && s.width === 2);
const solid = (shapes: readonly Shape[]) => shapes.filter((s) => s.fill === 'ink');
const outlined = (shapes: readonly Shape[]) => shapes.filter((s) => s.line === 'ink' && s.width === 1.5);
const keys = (data: Partial<TaskTimeData>) => lay(data).laid.places.map((p) => p.key).sort();

const cases: [string, Partial<TaskTimeData>][] = [
  ['late', {}],
  ['late with a day given', { lands: d('2027-03-17') }],
  ['late by a day, with a day given tomorrow', { due: d('2027-03-09'), to: d('2027-03-09'), lands: d('2027-03-11') }],
  ['late by eight months', { from: d('2026-06-01'), due: d('2026-07-10'), to: d('2026-07-10') }],
  ['late, and planned to end after today', { to: d('2027-04-25') }],
  ['planned past its date', { from: d('2027-03-01'), started: false, due: d('2027-04-18'), to: d('2027-04-25') }],
  ['under way', { from: d('2027-03-01'), due: d('2027-04-18'), to: d('2027-04-18') }],
  ['due today', { due: today, to: today }],
  ['due tomorrow and planned past it', { due: d('2027-03-11'), to: d('2027-04-25') }],
  ['a day long, and not begun', { from: d('2027-03-15'), started: false, due: d('2027-03-15'), to: d('2027-03-15') }],
  ['begun after its date', { from: d('2027-03-01') }],
  ['two dates', { from: d('2027-03-01'), due: d('2027-06-15'), or: d('2027-06-22'), to: d('2027-06-15') }],
  ['done', { done: d('2027-02-08') }],
  ['a milestone ahead', { milestone: true, from: d('2027-04-25'), due: d('2027-04-25'), to: d('2027-04-25'), started: false }],
  ['a milestone that passed', { milestone: true, from: d('2027-03-07'), due: d('2027-03-07'), to: d('2027-03-07'), started: false }],
  ['a milestone delivered today', { milestone: true, from: d('2027-04-04'), due: d('2027-03-07'), to: d('2027-04-04'), started: false, delivered: today }],
  ['a milestone delivered on its date', { milestone: true, from: d('2027-04-04'), due: d('2027-03-07'), to: d('2027-04-04'), started: false, delivered: d('2027-03-07') }],
  ['a milestone delivered ahead of either date', { milestone: true, from: d('2027-04-04'), due: d('2027-06-15'), or: d('2027-06-22'), to: d('2027-04-04'), started: false, delivered: d('2027-03-02') }],
];

describe('one task in time', () => {
  it.each(cases)('keeps its words apart, whole and off its lines: %s', (_, data) => {
    for (const script of ['en', 'ar'] as const)
      for (const [width, scale] of [[380, 1], [350, 1], [420, 1], [280, 1], [350, 1.35], [350, 2]] as const) {
        const { laid, room } = lay(data, width, scale, script);
        const all = setWords(laid.places, room);
        const at = `${script} ${width} ${scale}`;
        expect(outside(all, width, laid.height), at).toEqual([]);
        expect(overlapping(all), at).toEqual([]);
        expect(crossed(all, laid.shapes), at).toEqual([]);
        expect(broken(laid.places, wordsOf(data, script), room), at).toEqual([]);
      }
  });

  it('gives each day past its date one red tick, none of them on the date or on today', () => {
    const { shapes } = lay({}).laid;
    const [ticks] = red(shapes);
    const each = pieces(ticks!.d).map(([x]) => x);
    expect(each).toHaveLength(24);
    const due = Math.max(...xs(shapes.find((s) => s.line === 'ink' && s.width === 2)!));
    const now = Math.max(...xs(shapes.find((s) => s.line === 'today')!));
    expect(Math.min(...each)).toBeGreaterThan(due + 1);
    expect(Math.max(...each)).toBeLessThan(now - 1);
  });

  it('draws days nobody could count as one red bar', () => {
    const { shapes } = lay({ from: d('2026-06-01'), due: d('2026-07-10'), to: d('2026-07-10') }).laid;
    expect(red(shapes)).toHaveLength(0);
    expect(shapes.filter((s) => s.fill === 'late')).toHaveLength(1);
  });

  it('is solid as far as it has come, and an outline where it is only planned', () => {
    expect([solid(lay({}).laid.shapes).length, outlined(lay({}).laid.shapes).length]).toEqual([1, 0]);
    const ahead = lay({ from: d('2027-03-01'), started: false, due: d('2027-04-18'), to: d('2027-04-25') }).laid.shapes;
    expect([solid(ahead).length, outlined(ahead).length]).toEqual([0, 1]);
    const under = lay({ from: d('2027-03-01'), due: d('2027-04-18'), to: d('2027-04-18') }).laid.shapes;
    expect([solid(under).length, outlined(under).length]).toEqual([1, 1]);
  });

  it('says the day the plan ends only where that is not its date', () => {
    expect(keys({})).toEqual(['due', 'from', 'today']);
    expect(keys({ from: d('2027-03-01'), started: false, due: d('2027-04-18'), to: d('2027-04-25') })).toEqual(['due', 'from', 'to', 'today']);
    // The plan may end it on either of two dates that nobody has settled.
    expect(keys({ from: d('2027-03-01'), due: d('2027-06-15'), or: d('2027-06-22'), to: d('2027-06-22') })).not.toContain('to');
  });

  it('dashes the way to a day that was given, in red only where it is past its date', () => {
    const dashed = (data: Partial<TaskTimeData>) => lay(data).laid.shapes.filter((s) => s.width === 2.5 && s.line !== 'today').map((s) => s.line);
    expect(dashed({ lands: d('2027-03-17') })).toEqual(['late']);
    expect(dashed({ from: d('2027-03-01'), due: d('2027-04-18'), to: d('2027-04-18'), lands: d('2027-04-10') })).toEqual(['ink']);
    // It isn't late before its date: only the days past that are red.
    expect(dashed({ from: d('2027-03-01'), due: d('2027-04-18'), to: d('2027-04-18'), lands: d('2027-05-10') })).toEqual(['ink', 'late']);
    expect(dashed({ milestone: true, from: d('2027-04-30'), due: d('2027-04-30'), to: d('2027-04-30'), started: false, lands: d('2027-05-30') })).toEqual(['ink', 'late']);
    expect(keys({ lands: d('2027-03-17') })).toContain('lands');
  });

  it('holds no today and no red once it is done', () => {
    const { shapes, places } = lay({ done: d('2027-02-20') }).laid;
    expect(shapes.filter((s) => s.line === 'late' || s.fill === 'late' || s.line === 'today')).toEqual([]);
    expect(places.map((p) => p.key).sort()).toEqual(['due', 'from']);
  });

  it('stands open on the day it was delivered while it waits, with nothing red, nothing solid and no day still expected', () => {
    const { shapes, places } = lay({ milestone: true, from: d('2027-04-04'), due: d('2027-02-25'), to: d('2027-04-04'), started: false, delivered: d('2027-03-02'), lands: d('2027-03-20') }).laid;
    expect(shapes.filter((s) => s.line === 'late' || s.fill === 'late' || s.fill === 'ink')).toEqual([]);
    expect(shapes.filter((s) => s.fill === 'ground' && s.line === 'ink')).toHaveLength(1);
    expect(places.map((p) => p.key).sort()).toEqual(['delivered', 'due', 'today']);
  });

  it('has the contract’s day where a milestone is due, and the full diamond once it is met', () => {
    const at = { milestone: true, from: d('2027-03-07'), due: d('2027-03-07'), to: d('2027-03-07'), started: false };
    expect(lay(at).laid.shapes.filter(isContractDay)).toHaveLength(1);
    expect(lay(at).laid.shapes.some((s) => s.fill === 'ink')).toBe(false);
    expect(lay({ ...at, done: d('2027-03-07') }).laid.shapes.some((s) => s.fill === 'ink')).toBe(true);
  });
});
