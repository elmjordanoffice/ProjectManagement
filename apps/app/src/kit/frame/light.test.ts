import { describe, expect, it } from 'vitest';
import { facing } from './light';

const box = { x: 100, y: 100, width: 200, height: 100 };

describe('the light on a pane’s rim', () => {
  it('stands where the pointer does, round from the top', () => {
    expect([facing(box, 200, 0), facing(box, 400, 150), facing(box, 200, 400), facing(box, 0, 150)]).toEqual([0, 90, 180, 270]);
  });

  it('turns in steps, so that a small move draws nothing', () => {
    expect(facing(box, 400, 151)).toBe(90);
    for (const x of [0, 37, 180, 260, 555]) expect(facing(box, x, 20) % 3).toBe(0);
    // Just short of a whole turn is the top again.
    expect(facing(box, 199.5, 0)).toBe(0);
  });
});
