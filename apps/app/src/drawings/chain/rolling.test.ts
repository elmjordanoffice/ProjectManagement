import { describe, expect, it } from 'vitest';
import { follows, roll, rolled, rolledAt, stopsOn } from './rolling';

const ends = { first: 100, last: 400 };
/** Days 5 and 6 of every seven are off. */
const isOff = (day: number) => [5, 6].includes(day % 7);
const PITCH = 12;

describe('the days of a ruler under a hand', () => {
  it('go with it one to one, and less and less past the ends', () => {
    expect(follows(150.25, ends, PITCH)).toBe(150.25);
    const [near, far, further] = [99, 90, 0].map((day) => ends.first - follows(day, ends, PITCH));
    expect(near).toBeLessThan(1);
    expect(near).toBeGreaterThan(0.4);
    expect(far! - near!).toBeLessThan(9 * near!);
    expect(further).toBeLessThan(108 / PITCH);
    expect(follows(410, ends, PITCH) - ends.last).toBeCloseTo(ends.first - follows(90, ends, PITCH));
  });

  it('stop on the working day nearest to where the hand’s speed carries them', () => {
    expect(stopsOn({ way: 197.2, speed: 0 }, ends, isOff)).toBe(197);
    // Ten days a second are one day further.
    expect(stopsOn({ way: 197.2, speed: 10 }, ends, isOff)).toBe(198);
    expect([208, 209].map(isOff)).toEqual([true, true]);
    expect([208, 209].map((way) => stopsOn({ way, speed: 0 }, ends, isOff))).toEqual([207, 210]);
    // A single day off gives way to the one that is ahead.
    const holiday = (day: number) => day === 212;
    expect([1, -1].map((speed) => stopsOn({ way: 212, speed }, ends, holiday))).toEqual([213, 211]);
  });

  it('never stop outside the days that can be given, nor look for a working day where there is none', () => {
    expect(stopsOn({ way: 395, speed: 900 }, ends, () => false)).toBe(400);
    expect(stopsOn({ way: 101, speed: -900 }, ends, () => false)).toBe(100);
    expect(stopsOn({ way: 250, speed: 0 }, ends, () => true)).toBe(250);
    expect(isOff(stopsOn({ way: 397, speed: 0 }, { first: 100, last: 398 }, isOff))).toBe(false);
  });
});

describe('the way to a day', () => {
  it('starts where they are with the speed they have and ends exactly on it', () => {
    const of = roll({ way: 200.4, speed: 30 }, 206, 'letGo', PITCH);
    const frames = rolled(of, PITCH);
    expect(frames[0]).toBe(200.4);
    expect(frames.at(-1)).toBe(206);
    expect(frames[1]! - frames[0]!).toBeCloseTo(0.5, 0);
    expect(rolledAt(of, 0)).toEqual({ way: 200.4, speed: 30 });
  });

  it('never takes a day further than the eye follows in one frame, and never long', () => {
    for (const far of [1, 7, 30, 60]) {
      const frames = rolled(roll({ way: 200, speed: 0 }, 200 + far, 'given', PITCH), PITCH);
      expect(Math.max(...frames.slice(1).map((day, i) => (day - frames[i]!) * PITCH))).toBeLessThan(64);
      expect(frames.length).toBeLessThan(75);
    }
  });
});
