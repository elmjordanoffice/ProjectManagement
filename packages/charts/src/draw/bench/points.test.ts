import { describe, expect, it } from 'vitest';
import { settle, setWords } from '../test/laws';
import type { WorkRoom } from '../work';
import { layBricks, layBurn, layPast, layStrip, marksOf, shareBar, type BurnData, type PointsLayout } from './points';

const room = (width: number): WorkRoom => ({ width, scale: 1, note: 21, small: 18, sizeOf: () => undefined });
const place = (laid: PointsLayout, key: string) => laid.places.find((p) => p.key === key);

describe('a brick', () => {
  it('is one point, solid once it is done', () => {
    const three = layBricks(3, true)!;
    expect(three.shapes).toHaveLength(3);
    expect(three.shapes.every((s) => s.fill === 'ink')).toBe(true);
    const open = layBricks(3, false)!;
    expect(open.shapes.every((s) => s.fill === undefined && s.line === 'control')).toBe(true);
    expect(open.width).toBe(three.width);
  });

  it('is half as long for half a point', () => {
    expect(layBricks(0.5, true)!.width).toBe(6);
    expect(layBricks(2.5, true)!.width).toBe(12 + 2 + 12 + 2 + 6);
  });

  it('is left out where there are too many to count, or none', () => {
    expect(layBricks(40, false, { room: 200 })).toBeNull();
    expect(layBricks(8, false, { room: 80 })).not.toBeNull();
    expect(layBricks(0, false)).toBeNull();
  });
});

describe('the whole sprint in a strip', () => {
  const items = [
    { points: 5, done: false },
    { points: 8, done: true },
    { points: 0, done: false },
    { points: 3, done: true },
  ];

  it('has a brick for each point, what is done first, within its room', () => {
    const strip = layStrip(items, 400);
    expect(strip.shapes).toHaveLength(16);
    expect(strip.shapes.slice(0, 11).every((s) => s.fill === 'ink')).toBe(true);
    expect(strip.shapes.slice(11).every((s) => s.line === 'control')).toBe(true);
    expect(strip.width).toBeLessThanOrEqual(400);
    const starts = strip.shapes.map((s) => Number(/^M(-?[\d.]+)/.exec(s.d)![1]));
    expect([...starts].sort((a, b) => a - b)).toEqual(starts);
  });

  it('has what isn’t done with the largest before the others', () => {
    const open = layStrip([1, 5, 3].map((points) => ({ points, done: false })), 400);
    const starts = open.shapes.map((s) => Number(/^M(-?[\d.]+)/.exec(s.d)![1]));
    const apart = starts.slice(1).map((at, i) => Math.round(at - starts[i]!));
    const wide = Math.max(...apart);
    expect(apart.map((gap, i) => (gap === wide ? i + 1 : 0)).filter(Boolean)).toEqual([5, 8]);
  });

  it('is one bar filled as far as it is done once its bricks are too many', () => {
    const strip = layStrip(Array.from({ length: 30 }, (_, i) => ({ points: 5, done: i < 15 })), 400);
    expect(strip.shapes).toHaveLength(2);
    expect(strip.shapes[1]!.d).toBe(shareBar(0.5, 400, 14).shapes[1]!.d);
  });

  it('draws nothing done as an empty bar', () => {
    expect(shareBar(0, 200).shapes).toHaveLength(1);
    expect(layStrip([], 200).shapes).toHaveLength(1);
  });
});

describe('the scale both charts stand on', () => {
  it('is read by six lines at most', () => {
    expect(marksOf(21)).toEqual([0, 5, 10, 15, 20]);
    expect(marksOf(4)).toEqual([0, 1, 2, 3, 4]);
    for (const most of [1, 7, 33, 180, 640]) expect(marksOf(most).length).toBeLessThanOrEqual(6);
  });
});

describe('what is left, day by day', () => {
  const four: BurnData = { days: 10, after: 0, start: 19, remaining: [19, 19, 14, 16, 13, 13, 9, 9], added: [{ day: 3, amount: 2 }], now: 9, today: 8, steady: 3.8 };
  const scale = { most: 21, height: 300 };

  it('goes up on a day something is added and comes down as things are done', () => {
    const laid = layBurn(room(900), four, scale);
    const line = laid.shapes.find((s) => s.line === 'ink' && s.width === 3)!;
    const heights = [...line.d.matchAll(/V([\d.]+)/g)].map((m) => Number(m[1]));
    // 19, 19, 14, then up by the two added, 13, 13, 9, 9, and where it stands now.
    expect(heights).toHaveLength(9);
    expect(heights[2]!).toBeGreaterThan(heights[3]!);
    expect(heights[4]!).toBeGreaterThan(heights[3]!);
    expect(heights[7]!).toBeGreaterThan(heights[0]!);
    expect(place(laid, 'added:3')).toBeDefined();
    expect(place(laid, 'left')).toBeDefined();
    expect(place(laid, 'today')).toBeDefined();
  });

  it('never goes up and down on one spot: what was added and done on one day are both seen', () => {
    const line = layBurn(room(900), { ...four, remaining: [19, 19, 14, 11, 11, 11, 9, 9] }, scale).shapes.find((s) => s.line === 'ink' && s.width === 3)!;
    const across = [...line.d.matchAll(/H([\d.]+)V/g)].map((m) => Number(m[1]));
    expect(new Set(across).size).toBe(across.length);
    const heights = [...line.d.matchAll(/V([\d.]+)/g)].map((m) => Number(m[1]));
    expect(heights[3]!).toBeLessThan(heights[2]!);
    expect(heights[4]!).toBeGreaterThan(heights[2]!);
  });

  it('says how far today is from a steady pace beside it, or leaves it to be said under the drawing', () => {
    expect(place(layBurn(room(900), four, scale), 'gap')).toBeDefined();
    const narrow = layBurn(room(300), four, scale);
    expect(Boolean(place(narrow, 'gap')) || narrow.unsaid.includes('gap')).toBe(true);
    const even = layBurn(room(900), { ...four, now: 4 }, scale);
    expect(place(even, 'gap')).toBeUndefined();
    expect(even.unsaid).not.toContain('gap');
  });

  it('is red only past the last day', () => {
    expect(layBurn(room(900), four, scale).shapes.some((s) => s.line === 'late')).toBe(false);
    const over = layBurn(room(900), { ...four, after: 2, remaining: [...four.remaining, 7, 7, 5], today: 11, now: 5, steady: 0 }, scale);
    expect(over.shapes.filter((s) => s.line === 'late')).toHaveLength(1);
  });

  it('keeps every word it places inside the drawing and off the others', () => {
    for (const width of [300, 340, 520, 760, 1040]) {
      const says: Record<string, string> = { left: '9 left', gap: '5 points behind a steady pace', steady: 'a steady pace', 'added:3': '+2 points', today: 'Today' };
      const { laid, room: set } = settle(width, 1, (key) => [{ text: says[key] ?? key.split(':')[1]!, size: 13, line: 18 }], (room) => layBurn(room, four, scale));
      const loose = setWords(laid.places, set).filter(({ key }) => says[key] && key !== 'today');
      expect(loose.length).toBeGreaterThan(1);
      for (const words of loose) {
        expect(words.left).toBeGreaterThanOrEqual(0);
        expect(words.right).toBeLessThanOrEqual(width + 1);
      }
    }
  });

  it('has neither today nor a gap once it closed, and says at the end of its line what was left', () => {
    const closed = (...ends: number[]) => layBurn(room(900), { ...four, remaining: [...four.remaining, ...ends], now: null, today: null, steady: null }, scale);
    const laid = closed(4, 2);
    expect(place(laid, 'today')).toBeUndefined();
    expect(place(laid, 'gap')).toBeUndefined();
    const line = laid.shapes.find((s) => s.line === 'ink' && s.width === 3)!;
    const end = Number(line.d.match(/H([\d.]+)$/)![1]);
    // Over the last level alone, clear of the step that came down to it.
    expect(place(laid, 'left')!.s).toBeGreaterThan(Number([...line.d.matchAll(/H([\d.]+)V/g)].at(-1)![1]));
    expect(place(laid, 'left')!.s).toBeLessThan(end);
    expect(place(closed(4, 0), 'left')).toBeUndefined();
  });

  it('has each day’s name under where the day begins, so today’s line stands over today', () => {
    const laid = layBurn(room(900), four, scale);
    const today = laid.shapes.find((s) => s.line === 'today')!;
    expect(place(laid, 'day:8')!.s).toBeCloseTo(Number(today.d.match(/M([\d.]+)/)![1]), 0);
  });
});

describe('what each sprint finished', () => {
  const past = [
    { planned: 16, done: 13 },
    { planned: 18, done: 18 },
    { planned: 20, done: 17 },
  ];
  const scale = { most: 21, height: 300 };

  it('stands solid in the outline of what was planned, against the average', () => {
    const laid = layPast(room(356), past, 16, scale);
    expect(laid.bars).toHaveLength(3);
    expect(laid.shapes.filter((s) => s.fill === 'ink')).toHaveLength(3);
    expect(place(laid, 'average')).toBeDefined();
    expect(place(laid, 'planned:0')).toBeDefined();
    expect(laid.bars.every(({ x, w }) => x >= 0 && x + w <= 356)).toBe(true);
  });

  it('is as tall for a point as what is left', () => {
    const laid = layPast(room(356), past, null, scale);
    const burn = layBurn(room(900), { days: 10, after: 0, start: 18, remaining: [], added: [], now: null, today: null, steady: null }, scale);
    const foot = burn.places.find((p) => p.key === 'mark:0')!.y;
    const twenty = burn.places.find((p) => p.key === 'mark:20')!.y;
    expect(laid.bars[2]!.h).toBeCloseTo(foot - twenty, 1);
  });

  it('leaves the average to be said beside it where there is no room', () => {
    const laid = layPast(room(300), Array.from({ length: 6 }, () => past[0]!), 16, scale);
    expect(place(laid, 'average')).toBeUndefined();
    expect(laid.unsaid).toEqual(['average']);
  });

  it('never puts the average over what the last bar says', () => {
    for (const planned of [14, 15, 16, 17, 18]) {
      const laid = layPast(room(356), [...past, { planned, done: 9 }], 16, scale);
      const [average, said] = [place(laid, 'average')!, place(laid, 'planned:3')!];
      expect(Math.abs(average.y - (said.y + 9)), String(planned)).toBeGreaterThanOrEqual(18);
    }
  });

  it('takes the whole width, whatever that is: the average’s words end at its edge', () => {
    const says = (key: string) => [{ text: key === 'average' ? '16 on average' : key.startsWith('name:') ? `Sprint ${key.slice(5)}` : key === 'planned:2' ? '20 planned' : '16', size: 13, line: 18 }];
    let before = 0;
    for (const width of [356, 460, 700, 1040]) {
      const { laid, room: set } = settle(width, 1, says, (room) => layPast(room, past, 16, scale));
      const { right } = setWords(laid.places, set).find(({ key }) => key === 'average')!;
      expect(right).toBeCloseTo(width, 0);
      const [first, , last] = laid.bars;
      expect(first!.x).toBe(0);
      expect(first!.w).toBeGreaterThanOrEqual(before);
      expect(first!.w).toBeLessThanOrEqual(84);
      expect(last!.x + last!.w).toBeLessThan(right - set.sizeOf('average')!.width);
      before = first!.w;
    }
  });

  it('draws what it doesn’t know as not there', () => {
    const laid = layPast(room(356), [{ planned: null, done: 6 }, { planned: 4, done: 0 }], null, scale);
    expect(laid.shapes.filter((s) => s.fill === 'ink')).toHaveLength(1);
    expect(place(laid, 'planned:0')).toBeUndefined();
  });
});
