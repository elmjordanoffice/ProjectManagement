import { describe, expect, it } from 'vitest';
import { framesOf } from '../kit/frame/smooth';
import { CROSSES, landing, laidDown, strengths, tickAt, type Place, type Tick, type Turn } from './crossing';

const bar: Place = { x: 400, y: 285, width: 48, height: 10 };
const tick: Tick = { x: 670, y: 200, width: 2.5, height: 18, strength: 0.35 };
const there: Turn = { from: { way: 0, speed: 0 }, to: 1, goes: 1, comes: 0 };

describe('the way between Today and the Schedule', () => {
  it('lays the ticks down without a gap, the oldest day where reading starts', () => {
    const days = laidDown(24, bar, false);
    expect(days[0]!.x).toBe(400);
    expect(days.every((day, i) => i === 0 || Math.abs(day.x - days[i - 1]!.x - days[i - 1]!.width) < 1e-9)).toBe(true);
    expect(days.at(-1)!.x + days.at(-1)!.width).toBeCloseTo(448);
    expect(laidDown(24, bar, true).map(({ x }) => x)).toEqual(days.map(({ x }) => x).reverse());
  });

  it('starts a tick as it stands on Today and ends it as a day of the bar', () => {
    const end = laidDown(24, bar, false)[3]!;
    expect(tickAt(tick, end, 0)).toEqual({ transform: 'translate(670.00px, 200.00px) scale(1.2500, 1.8000)', opacity: 0.35 });
    expect(tickAt(tick, end, 1)).toEqual({ transform: 'translate(406.00px, 285.00px) scale(1.0000, 1.0000)', opacity: 1 });
  });

  it('never has both pages read at once', () => {
    for (const [to, soon] of [
      [1, CROSSES.there],
      [0, CROSSES.back],
    ] as const) {
      const turn: Turn = { ...there, from: { way: 1 - to, speed: 0 }, to };
      const all = framesOf(turn.from, to, soon).map((way) => strengths(turn, way));
      expect(all[0]).toEqual({ goes: 1, comes: 0 });
      expect(all.at(-1)).toEqual({ goes: 0, comes: 1 });
      expect(Math.max(...all.map(({ goes, comes }) => Math.min(goes, comes)))).toBeLessThan(0.2);
    }
  });

  it('goes on from how strong both pages were when it is turned round', () => {
    const was = strengths(there, 0.3);
    const back: Turn = { from: { way: 0.3, speed: 1.5 }, to: 0, goes: was.comes, comes: was.goes };
    expect(strengths(back, 0.3)).toEqual({ goes: was.comes, comes: was.goes });
    // It still goes a little further the way it went, and no page flickers for it.
    expect(strengths(back, 0.34)).toEqual({ goes: was.comes, comes: was.goes });
    expect(strengths(back, 0)).toEqual({ goes: 0, comes: 1 });
  });

  it('shows the page’s own mark before what travelled goes', () => {
    expect(landing(0)).toEqual({ own: 0, travels: 1 });
    expect(landing(1)).toEqual({ own: 1, travels: 0 });
    for (let way = 0; way <= 1; way += 0.001) expect(Math.max(...Object.values(landing(way))), String(way)).toBeCloseTo(1, 9);
  });
});
