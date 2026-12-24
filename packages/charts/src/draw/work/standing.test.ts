import { describe, expect, it } from 'vitest';
import type { WorkRoom } from './room';
import { layStanding } from './standing';

const room = (width: number): WorkRoom => ({ width, scale: 1, note: 20, small: 18, sizeOf: () => ({ width: 60, height: 18 }) });
const laid = (width = 480) =>
  layStanding(room(width), [
    { id: 'salma', influence: 3, interest: 3 },
    { id: 'rami', influence: 2, interest: 3 },
    { id: 'khalid', influence: 2, interest: 1 },
    { id: 'dana', influence: 3, interest: 1 },
  ]);
const line = (d: string) => (d.match(/-?[\d.]+/g) ?? []).map(Number);

describe('everybody by influence and interest', () => {
  it('stands on the side of the lines that the rule says', () => {
    const { shapes, people } = laid();
    const [wide] = line(shapes[0]!.d);
    const high = line(shapes[1]!.d)[1]!;
    const at = Object.fromEntries(people.map((p) => [p.id, [p.s > wide! ? 'cares' : 'less', p.y < high ? 'moves' : 'little']]));
    expect(at).toEqual({ salma: ['cares', 'moves'], rami: ['cares', 'little'], khalid: ['less', 'little'], dana: ['less', 'moves'] });
  });

  it('gives several people of one place each their own room, and a line of their own once it is full', () => {
    const four = ['a', 'b', 'c', 'd'].map((id) => ({ id, influence: 3, interest: 3 }));
    const { people } = layStanding(room(480), four);
    expect(new Set(people.map((p) => `${p.s}:${p.y}`)).size).toBe(4);
    expect(people.every((p) => p.w >= 72)).toBe(true);
    expect(people.every((p) => p.s + 36 <= 480)).toBe(true);
    expect(new Set(people.map((p) => p.y)).size).toBe(2);
  });

  it('keeps everybody inside the frame, between the words over it and under it', () => {
    const { people, places, height } = laid(300);
    const under = places.find((p) => p.key === 'watch')!.y;
    for (const p of people) expect(p.y + 60).toBeLessThanOrEqual(under);
    expect(height).toBeGreaterThan(under);
  });
});
