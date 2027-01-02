import { describe, expect, it } from 'vitest';
import { estimateTextWidth } from '../../geometry';
import type { StoneState } from '../marks';
import { outside, overlapping, setWords, settle, type Said } from '../test/laws';
import { layMonths, type MonthsData } from './index';

const NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const counts: [string, number, StoneState][] = [['01', 4, 'done'], ['02', 4, 'late'], ['03', 1, 'late'], ['03', 1, 'risk'], ['04', 2, 'risk'], ['04', 2, 'open'], ['05', 2, 'open'], ['06', 2, 'open'], ['07', 4, 'open'], ['08', 4, 'open'], ['09', 2, 'open']];
const demo: MonthsData = {
  today: '2027-03-10',
  items: counts.flatMap(([m, n, state]) => Array.from({ length: n }, (_, i) => ({ on: `2027-${m}-${state === 'risk' && m === '03' ? '21' : `0${i + 1}`}`, state }))),
  contract: ['2027-01', '2027-03', '2027-08'],
  monthName: (m) => NAMES[Number(m.slice(5)) - 1]!,
};
const many: MonthsData = { ...demo, items: demo.items.flatMap((x) => Array.from({ length: 8 }, () => x)) };
const words = (key: string): Said => {
  const [kind, month] = key.split(':');
  if (kind === 'name') return [{ text: NAMES[Number(month!.slice(5)) - 1]!, size: 13, line: 18 }];
  if (kind === 'own') return [{ text: '15 or 22 Jun', size: 13, line: 18 }];
  if (kind === 'today') return [{ text: 'Today', size: 13, line: 18 }];
  return '12';
};
const lay = (width: number, data: MonthsData, scale = 1) => settle(width, scale, words, (room) => layMonths(room, data));
const stones = (shapes: readonly { d: string }[]) => shapes.filter((s) => s.d.includes('S')).length;

describe('every commitment by its month', () => {
  it.each([1240, 1064, 800, 696, 390, 350, 320].flatMap((w) => [demo, many].map((d, i) => [w, i ? 'many' : 'demo', d] as const)))('keeps its words apart and on the page at %i, %s', (width, _, data) => {
    for (const scale of [1, 1.3, 2]) {
      const { laid, room } = lay(width, data, scale);
      const set = setWords(laid.places, room);
      expect(overlapping(set)).toEqual([]);
      expect(outside(set, width, laid.height)).toEqual([]);
    }
  });

  it.each([[326, 1], [326, 2], [256, 1], [256, 2]])('gives every number room for all its figures in a tile %i wide at %i times the size, under the names where it has none beside them', (width, scale) => {
    const { laid } = lay(width, many, scale);
    const figures = estimateTextWidth('32', 15 * scale);
    const numbers = laid.places.filter((p) => p.key.startsWith('count:'));
    expect(numbers.length).toBeGreaterThan(9);
    for (const { w } of numbers) expect(w).toBeGreaterThanOrEqual(figures);
    const january = (kind: string) => laid.places.find((p) => p.key.startsWith(`${kind}:2027-01`))!.y;
    expect(january('count') > january('name')).toBe(scale === 2);
  });

  it('draws a stone for each, one ground line on a wide page and one a month on a phone', () => {
    expect(stones(lay(1064, demo).laid.shapes)).toBe(28);
    expect(stones(lay(350, demo).laid.shapes)).toBe(28);
    expect(lay(1064, demo).laid.places.filter((p) => p.key.startsWith('name:'))).toHaveLength(9);
    expect(lay(350, demo).laid.places.filter((p) => p.key.startsWith('own:'))).toHaveLength(3);
  });

  it('stands today between the last that was due and the first to come', () => {
    const { laid } = lay(1064, demo);
    const now = Number(/M([\d.]+)/.exec(laid.shapes.find((s) => s.line === 'today')!.d)![1]);
    const xs = laid.shapes.filter((s) => s.d.includes('S')).map((s) => Number(/M([\d.]+)/.exec(s.d)![1]));
    expect(xs.filter((x) => x < now)).toHaveLength(9);
  });

  it('stands today in its own month where nothing of that month was due yet', () => {
    const data: MonthsData = { ...demo, items: [...['01', '02'].map((m) => ({ on: `2027-${m}-20`, state: 'done' as const })), ...['11', '14'].map((d) => ({ on: `2027-03-${d}`, state: 'open' as const })), { on: '2027-06-01', state: 'open' }] };
    const { laid, room } = lay(1064, data);
    const now = Number(/M([\d.]+)/.exec(laid.shapes.find((s) => s.line === 'today')!.d)![1]);
    const tick = laid.shapes.filter((s) => s.line === 'planned').map((s) => Number(/M([\d.]+)/.exec(s.d)![1]))[2]!;
    const xs = laid.shapes.filter((s) => s.d.includes('S')).map((s) => Number(/M([\d.]+)/.exec(s.d)![1]));
    expect(now).toBeGreaterThan(tick);
    expect(xs.filter((x) => x < now)).toHaveLength(2);
    expect(overlapping(setWords(laid.places, room))).toEqual([]);
  });

  it('gives a number to each state once there are more in a month than anyone counts', () => {
    const { laid } = lay(1064, many);
    expect(laid.places.filter((p) => p.key.startsWith('count:')).map((p) => p.key)).toContain('count:2027-04:risk');
    expect(stones(laid.shapes)).toBe(11);
  });

  it('says nothing where there is nothing', () => {
    expect(layMonths({ width: 390, scale: 1, note: 20, small: 18, sizeOf: () => undefined }, { ...demo, items: [] })).toEqual({ height: 0, shapes: [], places: [] });
  });
});
