import { describe, expect, it } from 'vitest';
import { bend, bendAt, bendDown, box, clearOf, countable, dashes, dayScale, diamond, spanBar, stone, stoneRow, stoneWidth, ticks, touching, wordsAt, type StoneState } from './index';

const numbers = (d: string) => (d.match(/-?\d*\.?\d+/g) ?? []).map(Number);
/** The points of a path written only with absolute pairs. */
const points = (d: string) => numbers(d).reduce<[number, number][]>((all, n, i, list) => (i % 2 ? all : [...all, [n, list[i + 1]!]]), []);

describe('stones', () => {
  const states: StoneState[] = ['done', 'risk', 'late', 'open', 'forecast', 'none'];

  it('tell a state by stance: flat, risen, upright', () => {
    expect(states.map(stoneWidth)).toEqual([16, 13, 10, 16, 16, 16]);
    const height = (state: StoneState) => {
      const ys = points(stone(state, 20, 16).d).map(([, y]) => y);
      return Math.round(Math.max(...ys) - Math.min(...ys));
    };
    expect([height('done'), height('late')]).toEqual([10, 16]);
    expect(height('risk')).toBeGreaterThan(height('done'));
  });

  it('stand on one ground line, inside their own size, whatever their edge', () => {
    for (const state of states.filter((s) => s !== 'none')) {
      const shape = stone(state, 20, 16);
      const edge = shape.line ? shape.width! / 2 : 0;
      const at = points(shape.d);
      expect(Math.max(...at.map(([, y]) => y)) + edge).toBeCloseTo(16, 1);
      expect(Math.min(...at.map(([x]) => x)) - edge).toBeCloseTo(20 - stoneWidth(state) / 2, 1);
    }
  });

  it('take their colours by job, and the at-risk stone always has its edge', () => {
    expect(stone('risk', 0, 0)).toMatchObject({ fill: 'risk', line: 'riskEdge', width: 1.25 });
    expect(stone('late', 0, 0)).toMatchObject({ fill: 'late' });
    expect(stone('open', 0, 0).fill).toBeUndefined();
    expect(stone('forecast', 0, 0).dash).toBe('2.6 2.4');
  });

  it('keep the strength of their edge when they are drawn larger, and no less when smaller', () => {
    expect(stone('open', 0, 0, 2).width).toBe(3.2);
    expect(stone('open', 0, 0, 0.72).width).toBe(1.6);
    expect(stone('done', 0, 0, 2).width).toBeUndefined();
  });

  it('stand 5 apart in a row that grows with the words beside it', () => {
    const row = stoneRow(['done', 'late', 'open']);
    expect(row).toMatchObject({ width: 16 + 5 + 10 + 5 + 16, height: 16 });
    expect(row.shapes).toHaveLength(3);
    expect(stoneRow(['done', 'late', 'open'], 1.5)).toMatchObject({ width: 78, height: 24 });
    expect(stoneRow([])).toEqual({ width: 0, height: 16, shapes: [] });
  });
});

describe('a dashed line', () => {
  /** Where each of its dashes begins and ends. */
  const drawn = (from: number, to: number, [on, off]: readonly [number, number]) => dashes(from, to, 8, [on, off], { line: 'late' }).flatMap(({ d }) => d.split('M').slice(1).map(numbers).map(([a, , b]) => [a!, b!] as const));

  it('is whole dashes of one length with even gaps, both near their own size, over any distance', () => {
    for (const [on, off] of [[5, 4], [8, 4], [4, 3]] as const) {
      for (let length = 3 * on + 2 * off; length < 120; length += 1) {
        const line = drawn(10, 10 + length, [on, off]);
        expect(line[0]![0]).toBeCloseTo(10, 1);
        expect(line.at(-1)![1]).toBeCloseTo(10 + length, 1);
        for (const [a, b] of line) expect(Math.abs(b - a - on) / on, `${on} on ${off} over ${length}`).toBeLessThan(0.2);
        for (const [i, [a]] of line.slice(1).entries()) expect(Math.abs(a - line[i]![1] - off) / off, `${on} on ${off} over ${length}`).toBeLessThan(0.2);
      }
    }
  });

  it('keeps its gap where there are one or two, and stands as clear of what is before it as of what is after', () => {
    expect(drawn(0, 24, [8, 4])).toEqual([[2, 10], [14, 22]]);
    expect(drawn(0, 18, [8, 4])).toEqual([[0, 7], [11, 18]]);
    expect(drawn(0, 12, [8, 4])).toEqual([[2, 10]]);
    expect(drawn(0, 1, [8, 4])).toEqual([]);
    expect(drawn(0, -20, [8, 4])).toEqual([]);
  });
});

describe('a line on glass', () => {
  it('stops short of every mark that stands on it', () => {
    expect(clearOf([50], 0, 100, 6)).toEqual([[0, 44], [56, 100]]);
    expect(clearOf([52, 48], 0, 100, 6)).toEqual([[0, 42], [58, 100]]);
    expect(clearOf([3, 140], 0, 100, 6)).toEqual([[9, 100]]);
    expect(clearOf([], 0, 4, 6)).toEqual([]);
  });
});

describe('diamonds', () => {
  it('are one where they would lie on each other', () => {
    expect([touching(0, 10), touching(20, 9), touching(0, 11), touching(0, 12, 6)]).toEqual([true, false, false, true]);
  });

  it('are solid only when the milestone has been met', () => {
    expect(diamond('met', 10, 10)).toEqual([expect.objectContaining({ fill: 'ink' })]);
    expect(diamond('promised', 10, 10)).toEqual([expect.objectContaining({ fill: 'ground', line: 'ink' })]);
  });

  it('draw a forecast as four whole corners with a gap in the middle of each side', () => {
    const [ground, corners] = diamond('forecast', 10, 10, { r: 7, tone: 'late' });
    expect(ground).toMatchObject({ fill: 'ground' });
    expect(corners).toMatchObject({ line: 'late' });
    expect(corners!.dash).toBeUndefined();
    expect(corners!.d.match(/M/g)).toHaveLength(4);
    // The middle of the side from the top to the end is empty.
    const middle = [10 + 3.5, 10 - 3.5] as const;
    for (const [x, y] of points(corners!.d)) expect(Math.hypot(x - middle[0], y - middle[1])).toBeGreaterThan(0.9);
  });

  it('draw the place a milestone has left as eight dots', () => {
    expect(diamond('left', 10, 10)[0]!.d.match(/M/g)).toHaveLength(8);
  });
});

describe('ticks and bars', () => {
  it('stand one a day, 6 apart, and lower on a day off', () => {
    const d = ticks(7, 0, 24, { off: (i) => i >= 5 }).d;
    expect(d.match(/M/g)).toHaveLength(7);
    expect(d).toContain('M1 24V2');
    expect(d).toContain('M31 24V17');
    expect(ticks(3, 0, 24, { kind: 'plan' })).toMatchObject({ line: 'planned', d: 'M1 24V10M7 24V10M13 24V10' });
  });

  it('turn to a bar past 45 days', () => {
    expect([countable(45), countable(46)]).toEqual([true, false]);
  });

  it('are solid for what has happened, an outline for the plan and dashed for a forecast, all of one length', () => {
    const span = { past: spanBar(10, 60, 13), plan: spanBar(10, 60, 13, { kind: 'plan' }), forecast: spanBar(10, 60, 13, { kind: 'forecast', tone: 'late' }) };
    expect(span.past).toMatchObject({ fill: 'ink' });
    expect(span.plan).toMatchObject({ line: 'ink', width: 1.5 });
    expect(span.plan.fill).toBeUndefined();
    expect(span.forecast).toMatchObject({ line: 'late', dash: '4 3' });
    expect(span.past.d.startsWith('M13 10h44')).toBe(true);
    expect(box(0, 0, 4, 10, 8).startsWith('M2 0h0')).toBe(true);
  });
});

describe('a line through dates', () => {
  it('gives every day one length, so what is drawn is what the label says', () => {
    const { at, per } = dayScale(100, 200, 20, 520);
    expect(per).toBe(5);
    expect(at(126) - at(100)).toBeCloseTo(26 * per);
  });

  it('never passes beyond a point: a delay of 40 days never shows as 45', () => {
    const line: [number, number][] = [[0, 0], [10, 40], [20, 40], [30, 10]];
    const values = points(bend(line)).map(([, value]) => value);
    expect(Math.max(...values)).toBe(40);
    expect(Math.min(...values)).toBe(0);
  });

  it('goes straight down where several points share a place', () => {
    const line: [number, number][] = [[0, 0], [10, 39], [10, 31], [10, 5], [20, 7]];
    expect(bend(line)).not.toContain('NaN');
    expect(points(bend(line)).every(([, value]) => value >= 0 && value <= 39)).toBe(true);
  });

  it('is the same line standing up', () => {
    const line: [number, number][] = [[0, 0], [10, 6], [20, 9]];
    expect(points(bendDown(line)).map(([x, y]) => [y, x])).toEqual(points(bend(line)));
    expect(bend([[0, 0]])).toBe('');
  });

  it('says where it stands between its points, so that words can keep clear of it', () => {
    const line: [number, number][] = [[0, 0], [10, 40], [20, 40], [30, 10]];
    expect([0, 10, 15, 30].map(bendAt(line))).toEqual([0, 40, 40, 10]);
    expect(bendAt([[0, 0], [10, 20]])(5)).toBeCloseTo(10, 6);
    for (let x = 0; x < 10; x += 1) expect(bendAt(line)(x)!).toBeLessThan(bendAt(line)(x + 1)!);
    expect([-1, 31].map(bendAt(line))).toEqual([null, null]);
    expect(bendAt([[4, 2], [4, 9]])(4)).toBe(9);
  });
});

describe('words while the marks travel', () => {
  it('say what was, then nothing, then what is', () => {
    expect(wordsAt(0)).toEqual({ arrived: false, opacity: 1 });
    expect(wordsAt(0.1).arrived).toBe(false);
    expect([wordsAt(0.3), wordsAt(0.6)]).toEqual([{ arrived: true, opacity: 0 }, { arrived: true, opacity: 0 }]);
    expect(wordsAt(0.9).opacity).toBeGreaterThan(0.5);
    expect(wordsAt(1)).toEqual({ arrived: true, opacity: 1 });
  });
});
