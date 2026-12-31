import { describe, expect, it } from 'vitest';
import { over } from './carry';
import { boxOf, slideBy, type Ends } from './hand';

/** Where a point of the drawing comes to stand with what `over` gives, the box growing about its middle as a browser does it. */
const seen = (x: number, drawn: Ends, eye: Ends) => {
  const box = boxOf({ from: drawn[0], to: drawn[1] + 40 });
  const { scale, shift } = over(drawn, eye, box);
  const middle = box.x + box.width / 2;
  return middle + scale * (x - middle) + shift;
};

describe('a bar drawn by the day, under a hand between two days', () => {
  it('goes along with it, as long as it was', () => {
    expect([seen(100, [100, 160], [103.4, 163.4]), seen(160, [100, 160], [103.4, 163.4])]).toEqual([expect.closeTo(103.4), expect.closeTo(163.4)]);
  });

  it('pulled by its end, keeps its start', () => {
    expect([seen(100, [100, 160], [100, 171]), seen(160, [100, 160], [100, 171])]).toEqual([expect.closeTo(100), expect.closeTo(171)]);
  });
});

it('the drawing slides by itself near the edge the hand is going to, faster the nearer, and never the other way', () => {
  const ends = [300, 1300] as const;
  expect(slideBy(800, ends, 200)).toBe(0);
  expect(slideBy(1260, ends, 200)).toBeCloseTo(6);
  expect(slideBy(1310, ends, 200)).toBe(16);
  expect(slideBy(1290, ends, -5)).toBe(0);
  expect(slideBy(310, ends, -90)).toBeCloseTo(-13.5);
});
