import { describe, expect, it } from 'vitest';
import { barForm, isFolded, type FoldFacts } from './fold';

const at = (facts: Partial<FoldFacts>) => isFolded({ layout: 'desktop', touch: false, scale: 1, shared: false, kept: null, visit: null, ...facts });

describe('the sidebar', () => {
  it('stands open on a desktop, and is always the rail on a tablet', () => {
    expect(at({})).toBe(false);
    expect(at({ layout: 'tablet', kept: 'open' })).toBe(true);
  });

  it('keeps the person’s own choice on this device', () => {
    expect(at({ kept: 'rail' })).toBe(true);
    expect(at({ kept: 'open' })).toBe(false);
  });

  it('starts folded on a wide screen worked by a finger, whose rows are too low to touch', () => {
    expect(at({ touch: true })).toBe(true);
    expect(at({ touch: true, kept: 'open' })).toBe(false);
  });

  it('starts folded with very large text, as a window of half the width would', () => {
    expect(at({ scale: 1.6 })).toBe(true);
    expect(at({ scale: 1.5 })).toBe(false);
    expect(at({ scale: 2, kept: 'open' })).toBe(false);
  });

  it('folds while a page is shared, whatever was chosen, until a press opens it for that visit', () => {
    expect(at({ shared: true, kept: 'open' })).toBe(true);
    expect(at({ shared: true, kept: 'open', visit: false })).toBe(false);
    // The press was for that visit: it says nothing about the next page.
    expect(at({ shared: false, kept: 'rail', visit: false })).toBe(true);
  });
});

describe('a phone’s page bar', () => {
  it('has go-live’s line under the project’s name', () => {
    expect(barForm({ width: 390, scale: 1 })).toBe('two lines');
  });

  it('keeps one line, the name, with very large text and on a very narrow phone', () => {
    expect(barForm({ width: 390, scale: 1.6 })).toBe('name');
    expect(barForm({ width: 359, scale: 1 })).toBe('name');
    expect(barForm({ width: 360, scale: 1.59 })).toBe('two lines');
  });
});
