import { describe, expect, it } from 'vitest';
import { afterAll, along, BUBBLE, bubbleAt, FRAME, later, LIFT, neckAt, SPRINGS, stepsFrom, wayTo, withPhases } from './carry';
import type { Ends } from './hand';

const link = (predecessorId: string, successorId: string) => ({ predecessorId, successorId });
const links = [link('a', 'b'), link('b', 'c'), link('a', 'c'), link('c', 'live'), link('x', 'y')];

describe('what hangs on a task', () => {
  it('is reached a step at a time, by the shortest way, and nothing else is in it', () => {
    expect([...stepsFrom('a', links)]).toEqual([['a', 0], ['b', 1], ['c', 1], ['live', 2]]);
    expect([...stepsFrom('live', links)]).toEqual([['live', 0]]);
  });

  it('is gone through once where links run in a ring', () => {
    expect([...stepsFrom('a', [link('a', 'b'), link('b', 'a')])]).toEqual([['a', 0], ['b', 1]]);
  });

  it('takes the phases over it along, each after the last of what is in it', () => {
    const parents = new Map([['a', 'one'], ['b', 'one'], ['c', 'two'], ['live', null], ['one', 'all'], ['two', 'all'], ['all', null]]);
    const all = withPhases(stepsFrom('a', links), parents);
    expect([all.get('one'), all.get('two'), all.get('all')]).toEqual([1, 1, 1]);
    expect(all.has('x')).toBe(false);
  });

  it('answers a step after the one before it, go-live after all of it, and a long chain keeps nobody waiting', () => {
    expect([0, 1, 2].map(later)).toEqual([0, 28, 56]);
    expect(later(300)).toBe(later(7));
    expect(afterAll([0, 1, 2])).toBe(later(3));
    expect(afterAll([0, 300])).toBeLessThan(250);
  });
});

describe('the way of a bar’s two ends', () => {
  const [from, to]: [Ends, Ends] = [[100, 160], [180, 252]];
  const stands = { frames: [from], ms: 0 };
  const steps = (frames: readonly Ends[]) => frames.slice(1).map((at, i) => at[0] - frames[i]![0]);

  it('starts where the eye has them and ends on the day', () => {
    const way = wayTo(stands, to, SPRINGS.follows);
    expect([way[0], way.at(-1)]).toEqual([from, to]);
    expect(steps(way).every((by) => by >= 0)).toBe(true);
    // Whoever waits for it to stand waits less than half a second.
    expect(way.length * FRAME).toBeLessThan(500);
  });

  it('stands until its step has come', () => {
    const way = wayTo(stands, to, SPRINGS.follows, later(2));
    const before = Math.floor(later(2) / FRAME);
    expect(way.slice(0, before + 1).every((at) => at[0] === from[0])).toBe(true);
    expect(way[before + 2]![0]).toBeGreaterThan(from[0]);
  });

  it('is turned round where it is with the speed it has', () => {
    const there = wayTo(stands, to, SPRINGS.follows);
    const ms = 4 * FRAME;
    const back = wayTo({ frames: there, ms }, from, SPRINGS.follows);
    expect(back[0]![0]).toBeCloseTo(there[4]![0], 6);
    // It goes on a little the way it went, and only then comes back.
    const [last, next] = [there[4]![0] - there[3]![0], back[1]![0] - back[0]![0]];
    expect(Math.abs(next - last)).toBeLessThan(last);
    expect(back.at(-1)).toEqual(from);
  });

  it('goes on along its old way while it waits to be turned', () => {
    const there = wayTo(stands, to, SPRINGS.follows);
    const back = wayTo({ frames: there, ms: 2 * FRAME }, from, SPRINGS.follows, 3 * FRAME);
    expect(back.slice(0, 3).map((at) => at[0])).toEqual([2, 3, 4].map((i) => expect.closeTo(there[i]![0], 6)));
    expect(Math.max(...steps(back).map(Math.abs))).toBeLessThan(Math.max(...steps(there)) * 1.2);
  });

  it('is known between two frames, and stands at its end from there on', () => {
    const frames: Ends[] = [[0, 10], [6, 16]];
    expect(along(frames, FRAME / 2)).toEqual([3, 13]);
    expect(along(frames, 9000)).toEqual([6, 16]);
  });
});

describe('the bubble with the day', () => {
  const size = { width: 200, height: 56 };
  const room = { from: 0, to: 1100, top: 0 };

  it('stands over the hand, within the drawing', () => {
    expect(bubbleAt({ x: 500, y: 300 }, size, room)).toEqual({ from: 400, top: 300 - BUBBLE.away - 56, under: false });
    expect(bubbleAt({ x: 4, y: 300 }, size, room).from).toBe(BUBBLE.edge);
    expect(bubbleAt({ x: 1090, y: 300 }, size, room).from).toBe(1100 - BUBBLE.edge - 200);
  });

  it('stands under the bar where there is no room over it', () => {
    expect(bubbleAt({ x: 500, y: 60 }, size, room)).toEqual({ from: 400, top: 60 + BUBBLE.away, under: true });
  });

  it('keeps hold of the bar by a neck that ends at it, wherever the bubble is', () => {
    const tipOf = (bubble: { from: number; to: number; top: number; bottom: number }, grip: { x: number; y: number }) => {
      const [a, b, c, d, e, f] = neckAt(bubble, grip);
      const [x, y] = [BUBBLE.neck.width / 2, BUBBLE.neck.height];
      return [a * x + c * y + e, b * x + d * y + f];
    };
    const over = { from: 400, to: 600, top: 214, bottom: 270 };
    for (const x of [500, 460, 402]) expect(tipOf(over, { x, y: 300 })).toEqual([expect.closeTo(x), expect.closeTo(300 - LIFT - 3)]);
    const under = { from: 400, to: 600, top: 90, bottom: 146 };
    expect(tipOf(under, { x: 500, y: 60 })).toEqual([expect.closeTo(500), expect.closeTo(60 - LIFT + 3)]);
    // While the bubble still lies over the bar there is nothing to hold it by.
    expect(neckAt({ from: 480, to: 520, top: 280, bottom: 320 }, { x: 500, y: 310 }).slice(0, 4).map(Math.abs)).toEqual([1, 0, 0, 0]);
  });
});
