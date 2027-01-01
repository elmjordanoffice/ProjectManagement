import { describe, expect, it } from 'vitest';
import { flags, type Flag, type FlagRoom, type Flown } from './flags';

/** As wide as letters of 14 points are. */
const wide = (word: string) => word.length * 7;
const flag = (x: number, head: string, name = '', more: Partial<Flag> = {}): Flag => ({ x, head: wide(head), after: name ? [name.split(' ').map(wide)] : [], ...more });
const room = (width: number, scale = 1, most?: number): FlagRoom => ({ width, scale, line: 20 * scale, space: 4 * scale, most });
/** The ten dates of a contract, where they stand on a line of 1056. */
const TEN: [number, string, string][] = [
  [18, '1 Dec', 'Agreement made'], [160, '10 Jan', 'Agreement starts'], [185, '17 Jan', 'Project kick-off'], [359, '7 Mar', 'Solution design document accepted'],
  [552, '30 Apr', 'Integration complete'], [605, '15 May', 'Production environment ready'], [715, '15 Jun', 'Release for user acceptance testing'],
  [740, '22 Jun', 'Release for user acceptance testing'], [889, '3 Aug', 'User acceptance testing complete'], [989, '31 Aug', 'Go-live'],
];
const ten = (width: number, k = 1) => TEN.map(([x, day, name]) => { const f = flag((x / 1056) * width, day, name); return { ...f, head: f.head * k, after: f.after.map((words) => words.map((w) => w * k)) }; });
const box = (f: Flown) => ({ from: f.end ? f.s - f.w : f.s, to: f.end ? f.s : f.s + f.w, top: f.up, foot: f.up - f.h });

/** What holds for every set of them: nothing leaves the drawing, no two lie on each other, and no stem runs through words. */
function readable(all: readonly Flag[], r: FlagRoom) {
  const { of, tall } = flags(all, r);
  expect(new Set(of.map((f) => f.up)).size).toBeLessThanOrEqual(2);
  for (const one of of) {
    const b = box(one);
    expect(b.from).toBeGreaterThanOrEqual(0);
    expect(b.to).toBeLessThanOrEqual(r.width);
    expect(b.foot).toBeGreaterThan(12);
    expect(b.top).toBeLessThanOrEqual(tall);
    for (const other of of) {
      if (other === one) continue;
      const o = box(other);
      expect(b.to < o.from || o.to < b.from || b.foot >= o.top || o.foot >= b.top, `${one.i} lies on ${other.i}`).toBe(true);
      const stem = all[other.i]!.x;
      expect(stem < b.from - 4 || stem > b.to + 4 || o.top <= b.foot, `the stem of ${other.i} runs through ${one.i}`).toBe(true);
    }
  }
  return of;
}

describe('the words of dates on one line', () => {
  it.each([[1056, 1], [896, 1], [700, 1], [1056, 1.5], [320, 1], [320, 2]])('are read at %d wide and %d times the text: in two rows at most, and no stem runs through them', (width, scale) => {
    readable(ten(width, scale), room(width, scale));
  });

  it('give each of a contract’s ten dates its name where a desktop has the room', () => {
    expect(readable(ten(1056), room(1056)).map((f) => [f.i, f.lines.length])).toEqual(TEN.map((_, i) => [i, 1]));
  });

  it('leave a date alone where its name has no room, and keep every date', () => {
    const of = readable(ten(896), room(896));
    expect(of).toHaveLength(10);
    expect(of.filter((f) => f.lines.length).length).toBeGreaterThanOrEqual(8);
  });

  it('stand in one row, nearest the line, while they have the room', () => {
    const of = readable([flag(20, '1 Mar', 'Agreement made'), flag(400, '18 Jul', 'The furniture'), flag(800, '30 Aug', 'The floor')], room(1056));
    expect(new Set(of.map((f) => f.up)).size).toBe(1);
    expect(of.every((f) => f.h === 40)).toBe(true);
  });

  it('break a name between its words, each once and in their order', () => {
    const [one] = readable([flag(10, '15 Jun', 'Release for user acceptance testing'), flag(140, '22 Jun', 'Go-live')], room(300));
    expect(one!.lines[0]!.length).toBeGreaterThan(1);
    expect(one!.lines[0]!.flatMap(([from, to]) => Array.from({ length: to - from }, (_, i) => from + i))).toEqual([0, 1, 2, 3, 4]);
  });

  it('give the one that comes first its words before the others', () => {
    const close = [0, 12, 24, 36, 48].map((x, i) => flag(300 + x, '10 Jan', 'Agreement starts', { first: i === 2 }));
    const of = readable(close, room(700));
    expect(of.find((f) => f.i === 2)?.lines).toHaveLength(1);
  });

  it('name those that come first wherever they stand among many', () => {
    let seed = 7;
    const next = (to: number) => (seed = (seed * 48271) % 2147483647) % to;
    for (let n = 0; n < 60; n++) {
      const count = 3 + next(50);
      const xs = Array.from({ length: count }, () => 10 + next(1000)).sort((a, b) => a - b);
      const one = next(count);
      const many = xs.map((x, i) => flag(x, '10 January 2027'.slice(0, 5 + next(8)), ['Go-live', 'Agreement starts', 'Solution design document accepted'][next(3)]!, { first: i === one || i === count - 1, rather: i >= one }));
      const of = readable(many, room(1056, 1, 12));
      // Two that stand on one day's width of each other may have to do with a date.
      expect(of.map((f) => f.i)).toEqual(expect.arrayContaining([one, count - 1]));
    }
  });

  it('stand before their stem only where the drawing ends first', () => {
    const of = readable([flag(20, '1 Mar', 'Agreement made'), flag(640, '30 Aug', 'Completion of the rollout')], room(700));
    expect(of.map((f) => f.end)).toEqual([false, true]);
  });

  it('are no more than the drawing says, and none where there are no dates', () => {
    const many = Array.from({ length: 60 }, (_, i) => flag(10 + i * 17, '10 Jan', 'Agreement starts', { first: i === 7 || i === 59 }));
    const of = readable(many, room(1056, 1, 12));
    expect(of.length).toBeLessThanOrEqual(12);
    expect(of.map((f) => f.i)).toEqual(expect.arrayContaining([7, 59]));
    expect(flags([], room(1056))).toEqual({ of: [], tall: 0 });
  });
});
