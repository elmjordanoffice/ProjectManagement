import { describe, expect, it } from 'vitest';
import { upTo } from './upTo';

describe('the line a chosen change bends', () => {
  const room = { top: 0, bottom: 900 };
  it('comes back whole from above the window', () => {
    expect(upTo({ top: -200, bottom: 80 }, { top: 300, bottom: 500 }, room)).toBe(-224);
  });
  it('comes only so far that what was pressed stays in sight', () => {
    expect(upTo({ top: -500, bottom: -220 }, { top: 300, bottom: 600 }, room)).toBe(-300);
    expect(upTo({ top: -500, bottom: -220 }, { top: 700, bottom: 940 }, room)).toBe(0);
  });
  it('leaves the page where it is while it is in sight', () => {
    expect(upTo({ top: 120, bottom: 400 }, { top: 500, bottom: 800 }, room)).toBe(0);
  });
});
