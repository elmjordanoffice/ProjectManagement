import { describe, expect, it } from 'vitest';
import { broken, crossed, outside, overlapping, setWords, settle, type Said } from '../test/laws';
import { latesForm, layLates, type LatesData } from './index';

const TODAY = 20000;
const days = [24, 28, 17, 10, 3];
const row = (n: number, i: number) => ({ id: `${i}`, due: TODAY - n });
const demo: LatesData = { today: TODAY, lateWidth: 90, items: [row(24, 0), row(28, 1), { head: 'behind' }, row(17, 2), row(10, 3), row(3, 4)] };
const long: LatesData = { ...demo, items: [row(120, 0), row(28, 1), { head: 'behind' }, row(17, 2)] };
const many: LatesData = { ...demo, items: [...days, ...days, ...days].flatMap((n, i) => (i === 2 ? [{ head: 'behind' }, row(n, i)] : [row(n, i)])) };

const words = (form: number) => (key: string): Said => {
  const [kind, id] = key.split(':');
  if (kind === 'who') return [{ text: id === '1' ? 'UX design and clickable prototype for the patient portal' : 'Write the solution design document', size: 16, line: 22 }, { text: form === 0 ? 'Yousef Karim · due 14 Feb · No new date yet' : 'Yousef Karim · due 14 Feb' }];
  if (kind === 'late') return '24 days late';
  if (kind === 'end') return 'Waits for the design document';
  if (kind === 'head') return form === 0 ? [{ text: 'Three more are late behind them', size: 18, line: 26 }] : 'Three more are late behind them';
  if (kind === 'more') return '7 more';
  if (kind === 'today') return [{ text: 'Today', size: 13, line: 18 }];
  return '';
};
const lay = (width: number, data: LatesData, scale = 1) => settle(width, scale, words(latesForm({ width, scale })), (room) => layLates(room, { ...data, lateWidth: 90 * scale }));

describe('what is past its date', () => {
  it.each([1240, 1064, 940, 939, 720, 699, 390, 350, 320].flatMap((w) => [demo, long, many].map((d, i) => [w, ['demo', 'long', 'many'][i]!, d] as const)))('keeps every word on the page and off every other at %i, %s', (width, _, data) => {
    for (const scale of [1, 1.3, 2]) {
      const { laid, room } = lay(width, data, scale);
      const own = laid.places.filter((p) => !p.key.startsWith('face:'));
      const set = setWords(own, room);
      expect(overlapping(set)).toEqual([]);
      expect(outside(set, width, laid.height)).toEqual([]);
      expect(crossed(set, laid.shapes)).toEqual([]);
      expect(broken(own, words(latesForm(room)), room)).toEqual([]);
    }
  });

  it('draws a tick for each day, ending at one line, and keeps the order it is given', () => {
    const { laid } = lay(1064, demo);
    const line = laid.shapes.at(-1)!;
    expect(line.line).toBe('today');
    const now = Number(/M([\d.]+)/.exec(line.d)![1]);
    const runs = laid.shapes.filter((s) => s.line === 'late');
    expect(runs.map((s) => s.d.match(/M/g)!.length)).toEqual(days);
    for (const run of runs) expect(now - Number(/M([\d.]+)[^M]*$/.exec(run.d)![1])).toBeCloseTo(7, 0);
    expect(laid.rows.map((r) => r.id)).toEqual(['0', '1', '2', '3', '4']);
  });

  it('turns every row to a bar once one has more days than anyone counts, at one scale', () => {
    const { laid } = lay(1064, long);
    expect(laid.shapes.filter((s) => s.line === 'late')).toEqual([]);
    expect(laid.shapes.filter((s) => s.fill === 'late')).toHaveLength(3);
  });

  it('hands over to its list past eight rows, and leaves no heading with nothing under it', () => {
    expect(lay(1064, many).laid).toMatchObject({ left: 7 });
    expect(lay(390, many).laid.left).toBe(8);
    const cut = lay(1064, { ...many, items: [...Array.from({ length: 9 }, (_, i) => row(5, i)), { head: 'behind' }] }).laid;
    expect(cut.left).toBe(0);
    expect(cut.places.some((p) => p.key.startsWith('head:'))).toBe(false);
  });
});
