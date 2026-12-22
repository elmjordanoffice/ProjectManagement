import { describe, expect, it } from 'vitest';
import { keptDroppedText } from './keptWords';

describe('what code kept of Deputy’s draft', () => {
  it('says how many were dropped only when some were', () => {
    expect(keptDroppedText('en', 4, 1)).toBe('Kept 4, dropped 1');
    expect(keptDroppedText('ar', 4, 1)).toBe('أُبقي 4، وأُسقط 1');
    expect(keptDroppedText('en', 1, 0)).toBe('Kept 1');
    expect(keptDroppedText('ar', 1, 0)).toBe('أُبقي 1');
    expect(keptDroppedText('en', 0, 2)).toBe('Kept 0, dropped 2');
  });
});
