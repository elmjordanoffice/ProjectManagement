import { describe, expect, it } from 'vitest';
import { missing } from './cut';

describe('how far a page scrolls to show what an answer opened', () => {
  const view = { from: 64, to: 582 };
  it('stays where it is while all of it is seen', () => {
    expect(missing({ ...view, top: 300, bottom: 582 })).toBe(0);
  });
  it('goes as far as is missing, and a little more', () => {
    expect(missing({ ...view, top: 500, bottom: 640 })).toBe(58 + 16);
  });
  it('never scrolls the start of it away for its end', () => {
    expect(missing({ ...view, top: 200, bottom: 1200 })).toBe(200 - 64 - 16);
    expect(missing({ ...view, top: 40, bottom: 1200 })).toBe(0);
  });
});
