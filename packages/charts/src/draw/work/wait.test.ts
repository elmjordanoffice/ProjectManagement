import { describe, expect, it } from 'vitest';
import { dayNumber, isoOfDay } from '../../time';
import { broken, crossed, outside, overlapping, pieces, setWords, settle, type Said } from '../test/laws';
import { layWait, type WaitData } from './index';

const d = dayNumber;
const monthName = (day: number) => isoOfDay(day).slice(5, 7);
const data: WaitData = {
  today: d('2027-03-10'),
  due: d('2027-05-13'),
  rows: [
    { id: 'inTime', wait: null, idle: [d('2027-03-15'), d('2027-04-19')], work: [d('2027-04-19'), d('2027-05-30')] },
    { id: 'again', wait: [d('2027-03-15'), d('2027-05-03')], idle: null, work: [d('2027-05-03'), d('2027-06-13')] },
  ],
  saves: true,
  monthName,
};
const words = (key: string): Said => {
  const [kind, id] = key.split(':');
  if (kind === 'due') return [{ text: 'Production environment, due 13 May' }, { text: '15 May in Annex B, B.5', size: 13 }];
  if (kind === 'head') return id === 'inTime' ? 'Approved by 15 March' : 'Takes seven weeks again Qamar lab results app';
  if (kind === 'idle') return [{ text: 'starts ten working days into the integration', size: 13, line: 18 }];
  if (kind === 'wait') return [{ text: 'Seven weeks', size: 13, line: 18 }];
  if (kind === 'work') return [{ text: '30 working days', size: 13, line: 18 }];
  if (kind === 'lands') return [{ text: '13 June' }, { text: '31 days late' }];
  if (kind === 'saves') return [{ text: '14 days later', size: 13, line: 18 }];
  return [{ text: kind === 'today' ? 'Today' : 'May', size: 13, line: 18 }];
};
const lay = (width: number, of: WaitData = data, scale = 1) => settle(width, scale, words, (room) => layWait(room, of));
const span = (path: string) => {
  const xs = pieces(path).flatMap(([a, , b]) => [a, b]);
  return [Math.min(...xs), Math.max(...xs)] as const;
};
const bars = (shapes: readonly { d: string; dash?: string; width?: number; line?: string }[], line: string) => shapes.filter((s) => s.dash === '4 3' && s.line === line).map((s) => span(s.d));

describe('the wait', () => {
  it.each([[1064, 1], [660, 1], [480, 1], [479, 1], [350, 1], [320, 1], [660, 2], [350, 1.3], [350, 2]])('keeps its words apart, whole and clear of its marks at %i and text %i', (width, scale) => {
    const { laid, room } = lay(width, data, scale);
    const all = setWords(laid.places, room);
    expect(outside(all, width, laid.height)).toEqual([]);
    expect(overlapping(all)).toEqual([]);
    expect(broken(laid.places, words, room)).toEqual([]);
    expect(crossed(all, laid.over, 3)).toEqual([]);
    expect(crossed(all.filter((w) => !w.key.startsWith('month')), laid.under)).toEqual([]);
  });

  it('is red only past the date, for as many days as it says', () => {
    const { laid } = lay(1064);
    const [ink, late] = [bars(laid.over, 'ink'), bars(laid.over, 'late')];
    expect([ink.length, late.length]).toEqual([2, 2]);
    const per = (late[1]![1] - late[0]![1]) / 14;
    late.forEach(([a, b], i) => expect((b - a) / per).toBeCloseTo([17, 31][i]!, 0));
    // The whole of the work, on both sides of the date, is 42 days from its first morning to its last evening.
    ink.forEach(([a], i) => expect((late[i]![1] - a) / per).toBeCloseTo(42, 0));
  });

  it('gives the date one post through both rows, at the end of its day', () => {
    const { laid } = lay(1064);
    const posts = laid.over.filter((s) => s.width === 2 && s.line === 'ink' && s.round).map((s) => pieces(s.d)[0]!);
    const at = bars(laid.over, 'late')[0]![0];
    expect(posts.filter(([x]) => Math.abs(x - at) < 2.5)).toHaveLength(2);
  });

  it('measures what an answer in time saves between the two landings', () => {
    const { laid } = lay(1064);
    const bracket = laid.over.find((s) => s.width === 1.25)!;
    const [a, b] = span(bracket.d);
    const late = bars(laid.over, 'late');
    expect(b - a).toBeCloseTo(late[1]![1] - late[0]![1], 0);
  });

  it('is all ink when the work lands in time, and shows no bracket when nothing is saved', () => {
    const { laid } = lay(1064, { ...data, saves: false, rows: [{ ...data.rows[0]!, work: [d('2027-03-28'), d('2027-05-06')], idle: [d('2027-03-15'), d('2027-03-28')] }] });
    expect(laid.over.some((s) => s.line === 'late')).toBe(false);
    expect(laid.places.some((p) => p.key === 'saves')).toBe(false);
  });
});
