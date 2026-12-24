import { describe, expect, it } from 'vitest';
import { dayNumber } from '../../time';
import type { WorkRoom } from '../work';
import { layRise, stepsAhead, type RiseData } from './rise';

const room = (width: number): WorkRoom => ({ width, scale: 1, note: 21, small: 18, sizeOf: () => undefined });
const ends = ['2027-03-25', '2027-04-08', '2027-04-22', '2027-05-06', '2027-05-20', '2027-06-03'];

describe('the sprints a release still takes', () => {
  it('goes up by the pace so far until all of it is done', () => {
    expect(stepsAhead({ each: 16, done: 60, scope: 96, before: 0 }, ends)).toEqual([
      { from: null, day: '2027-03-25', done: 76 },
      { from: '2027-03-25', day: '2027-04-08', done: 92 },
      { from: '2027-04-08', day: '2027-04-22', done: 96 },
    ]);
  });

  it('waits for the releases before it', () => {
    const steps = stepsAhead({ each: 16, done: 0, scope: 60, before: 36 }, ends);
    expect(steps[0]).toEqual({ from: '2027-04-08', day: '2027-04-22', done: 12 });
    expect(steps.at(-1)).toEqual({ from: '2027-05-20', day: '2027-06-03', done: 60 });
  });
});

describe('a release on its way', () => {
  const data: RiseData = {
    points: [
      { day: '2027-01-17', scope: 94, done: 0 },
      { day: '2027-01-28', scope: 94, done: 13 },
      { day: '2027-02-11', scope: 94, done: 31 },
      { day: '2027-02-25', scope: 94, done: 48 },
      { day: '2027-03-10', scope: 96, done: 60 },
    ],
    ahead: stepsAhead({ each: 16, done: 60, scope: 96, before: 0 }, ends),
    today: '2027-03-10',
    due: '2027-04-29',
  };

  it('stands solid for what is done and in outline for what is only likely', () => {
    const { shapes } = layRise(room(900), data, 240);
    expect(shapes.filter((s) => s.fill === 'ink')).toHaveLength(4);
    expect(shapes.filter((s) => s.line === 'control' && s.d.endsWith('Z'))).toHaveLength(3);
    expect(shapes.some((s) => s.line === 'late')).toBe(false);
  });

  it('draws only the steps past the milestone’s date in red', () => {
    const { shapes } = layRise(room(900), { ...data, due: '2027-04-10' }, 240);
    expect(shapes.filter((s) => s.line === 'late')).toHaveLength(1);
  });

  it('keeps every word inside its room, and hands back what has none', () => {
    for (const width of [330, 620, 900]) {
      const laid = layRise(room(width), data, 240);
      for (const place of laid.places) {
        const wide = { scope: 70, due: 130, today: 40, likely: 110, done: 60, inside: 60 }[place.key] ?? 48;
        const s = place.a === 'mid' ? place.s - wide / 2 : place.s;
        expect(s).toBeGreaterThanOrEqual(-0.01);
        expect(s + wide).toBeLessThanOrEqual(width + 0.01);
      }
      for (const key of ['scope', 'due', 'likely', 'done']) expect(laid.places.some((p) => p.key === key || (key === 'done' && p.key === 'inside')) || laid.unsaid.includes(key)).toBe(true);
    }
  });

  it('names the last step wherever the names don’t all fit, and the first only while the two keep apart', () => {
    const large: WorkRoom = { ...room(280), scale: 2, small: 36, sizeOf: (key) => (key.startsWith('day:') ? { width: 98, height: 36 } : undefined) };
    const delivered: RiseData = { ...data, ahead: [], today: null };
    const at = (of: WorkRoom) => layRise(of, delivered, 240).places.filter(({ key }) => key.startsWith('day:'));
    expect(at(large).map(({ key }) => key)).toEqual(['day:3']);
    const wide = at({ ...large, width: 400 });
    expect(wide.map(({ key }) => key)).toEqual(['day:0', 'day:3']);
    expect(wide[1]!.s - wide[0]!.s).toBeGreaterThanOrEqual(98 + 8);
  });

  it('never writes the likely day over today’s line or its milestone’s', () => {
    for (const width of [330, 480, 620, 900]) {
      const { places, unsaid } = layRise(room(width), data, 240);
      const likely = places.find(({ key }) => key === 'likely');
      const X = (day: string) => ((dayNumber(day) - dayNumber('2027-01-17')) / (dayNumber('2027-04-29') - dayNumber('2027-01-17'))) * (width - 8);
      if (likely) {
        expect(likely.s).toBeGreaterThan(X('2027-03-10'));
        expect(likely.s + 110).toBeLessThan(X('2027-04-29'));
      } else expect(unsaid).toContain('likely');
    }
  });

  it('is only its outline while nothing is done yet', () => {
    const none = layRise(room(900), { points: data.points.map((p) => ({ ...p, done: 0 })), ahead: stepsAhead({ each: 16, done: 0, scope: 60, before: 36 }, ends), today: '2027-03-10', due: '2027-07-01' }, 240);
    expect(none.shapes.some((s) => s.fill === 'ink')).toBe(false);
  });
});
