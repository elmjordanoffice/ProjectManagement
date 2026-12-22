import { describe, expect, it } from 'vitest';
import { placeBeside } from './place';

const window = { width: 1000, height: 800 };
const size = { width: 300, height: 200 };

describe('placeBeside', () => {
  it('opens under its control, from the edge its words start on', () => {
    const anchor = { x: 100, y: 100, width: 80, height: 44 };
    expect(placeBeside(anchor, size, window, false)).toEqual({ start: 100, top: 150, most: 638 });
    // In Arabic that edge is the right one, 820 from the reading side.
    expect(placeBeside(anchor, size, window, true)).toEqual({ start: 688, top: 150, most: 638 });
  });

  it('never leaves the window at either side', () => {
    expect(placeBeside({ x: 960, y: 100, width: 30, height: 44 }, size, window, false).start).toBe(688);
    expect(placeBeside({ x: 2, y: 100, width: 30, height: 44 }, size, window, false).start).toBe(12);
    // A window narrower than what opened still shows where it starts.
    expect(placeBeside({ x: 2, y: 100, width: 30, height: 44 }, size, { width: 280, height: 800 }, false).start).toBe(12);
  });

  it('opens over its control where there is no room under it', () => {
    expect(placeBeside({ x: 100, y: 700, width: 80, height: 44 }, size, window, false)).toEqual({ start: 100, top: 494, most: 682 });
  });

  it('takes the larger side, and scrolls, where neither holds it', () => {
    const tall = { width: 300, height: 900 };
    expect(placeBeside({ x: 100, y: 200, width: 80, height: 44 }, tall, window, false)).toEqual({ start: 100, top: 250, most: 538 });
    expect(placeBeside({ x: 100, y: 600, width: 80, height: 44 }, tall, window, false)).toEqual({ start: 100, top: 12, most: 582 });
  });
});
