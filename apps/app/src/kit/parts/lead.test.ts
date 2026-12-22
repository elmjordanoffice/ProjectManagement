import { describe, expect, it } from 'vitest';
import { fitLead, together } from './lead';

const desktop = { word: 200, space: 15, phone: false, window: 1440, scale: 1 };
const phone = { word: 160, space: 9, phone: true, window: 390, scale: 1 };

describe('fitLead', () => {
  it('stands on one line off a phone, where its two come to 23 characters or fewer and fit', () => {
    expect(fitLead({ ...desktop, lines: [240, 200], characters: 21, room: 1064 })).toEqual({ stands: 'one', size: 1 });
    expect(fitLead({ ...desktop, lines: [240, 200], characters: 24, room: 1064 }).stands).toBe('set');
    expect(fitLead({ ...desktop, lines: [240, 200], characters: 21, room: 454 }).stands).toBe('set');
    expect(fitLead({ ...phone, lines: [140, 120], characters: 21, room: 350 }).stands).toBe('set');
    expect(fitLead({ ...desktop, lines: [300], characters: 10, room: 1064 }).stands).toBe('set');
  });

  it('grows with the text only as far as its longest line fits', () => {
    // At 130% its longest line would be 390 wide in 350.
    const lead = fitLead({ ...phone, scale: 1.3, lines: [390, 260], characters: 33, room: 350 });
    expect(lead.stands).toBe('set');
    expect(lead.size).toBeCloseTo((350 / 390) * 0.98);
  });

  it('keeps a little spare when it is made smaller, because smaller letters are not exactly in proportion', () => {
    for (const fit of [fitLead({ ...phone, scale: 1.3, lines: [390, 260], characters: 33, room: 350 }), fitLead({ ...desktop, word: 390, lines: [560, 440], characters: 33, room: 350 })])
      expect(390 * fit.size).toBeLessThan(350 * 0.985);
    expect(fitLead({ ...phone, lines: [350, 260], characters: 33, room: 350 }).size).toBe(1);
  });

  it('is never made smaller than its style, but on a phone under 360 wide', () => {
    expect(fitLead({ ...phone, scale: 1.1, lines: [420, 260], characters: 33, room: 350 })).toEqual({ stands: 'flow', size: 1 / 1.1 });
    expect(fitLead({ ...phone, window: 340, lines: [330, 260], characters: 33, room: 300 })).toEqual({ stands: 'set', size: (300 / 330) * 0.98 });
    expect(fitLead({ ...phone, window: 320, lines: [370, 260], characters: 33, room: 280 })).toEqual({ stands: 'flow', size: 0.8 });
  });

  it('wraps as one heading past 130%, and beside an open list', () => {
    expect(fitLead({ ...phone, scale: 2, lines: [390, 260], characters: 33, room: 350 })).toEqual({ stands: 'flow', size: 1 });
    expect(fitLead({ ...desktop, window: 820, lines: [480, 300], characters: 33, room: 400 })).toEqual({ stands: 'flow', size: 1 });
  });
});

describe('fitLead, where not even its longest word fits', () => {
  it('is smaller, so no word is ever broken', () => {
    expect(fitLead({ ...desktop, word: 360, lines: [560, 440], characters: 33, room: 240 })).toEqual({ stands: 'flow', size: (240 / 360) * 0.98 });
    expect(fitLead({ ...phone, scale: 2, word: 400, lines: [700, 500], characters: 33, room: 350 })).toEqual({ stands: 'flow', size: (350 / 400) * 0.98 });
  });
});

describe('together', () => {
  it('gives the cards of a deck the size of the smallest', () => {
    expect(together([0.9, 1, 0.95])).toBe(0.9);
    expect(together([])).toBe(1);
  });
});
