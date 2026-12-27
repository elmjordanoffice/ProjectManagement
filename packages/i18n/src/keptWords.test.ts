import { describe, expect, it } from 'vitest';
import { keptDroppedText, keptOf } from './keptWords';

describe('what code kept of Deputy’s draft', () => {
  it('says how many were dropped only when some were', () => {
    expect(keptDroppedText('en', 4, 1)).toBe('Kept 4, dropped 1');
    expect(keptDroppedText('ar', 4, 1)).toBe('أُبقي 4، وأُسقط 1');
    expect(keptDroppedText('en', 1, 0)).toBe('Kept 1');
    expect(keptDroppedText('ar', 1, 0)).toBe('أُبقي 1');
    expect(keptDroppedText('en', 0, 2)).toBe('Kept 0, dropped 2');
  });

  it('says it of Deputy’s own lines where nothing beside it says what was kept', () => {
    expect([keptOf('en', 7, 0), keptOf('en', 7, 1), keptOf('en', 1, 0), keptOf('en', 0, 3)]).toEqual(['All 7 lines kept', '7 of its 8 lines kept', 'Its one line kept', 'None of its 3 lines kept']);
    expect([keptOf('ar', 7, 0), keptOf('ar', 2, 1), keptOf('ar', 1, 0)]).toEqual(['أُبقيت أسطره كلها، وعددها 7', 'أُبقي سطران من أسطره، وعددها 3', 'أُبقي سطره الوحيد']);
  });
});
