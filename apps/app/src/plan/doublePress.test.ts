import { describe, expect, it } from 'vitest';
import { DOUBLE_MS, isDoublePress, pressedAt } from './doublePress';

describe('a double click on a cell of the plan', () => {
  it('counts two presses on one cell by when they happened, however late the second is handled', () => {
    // The first press at 1,000 ms draws the grid again; the second, at 1,080 ms, is handled after that work.
    const first = { key: 'task:duration', at: pressedAt({ timeStamp: 1000 }) };
    expect(isDoublePress(first, 'task:duration', pressedAt({ timeStamp: 1080 }))).toBe(true);
  });

  it('does not count presses too far apart, on another cell, or with no press before', () => {
    const first = { key: 'task:duration', at: 1000 };
    expect(isDoublePress(first, 'task:duration', 1000 + DOUBLE_MS)).toBe(false);
    expect(isDoublePress(first, 'task:start', 1080)).toBe(false);
    expect(isDoublePress(null, 'task:duration', 1080)).toBe(false);
    expect(isDoublePress(first, 'task:duration', 900)).toBe(false);
  });

  it('takes now for a press with no time of its own', () => {
    const before = Date.now();
    const at = pressedAt(undefined);
    expect(at).toBeGreaterThanOrEqual(before);
    expect(pressedAt({ timeStamp: 0 })).toBeGreaterThanOrEqual(before);
  });
});
