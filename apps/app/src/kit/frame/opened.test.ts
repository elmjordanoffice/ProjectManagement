import { describe, expect, it } from 'vitest';
import { opening, type Standing } from './opened';

const nothing: Standing = { over: null, deputy: false };

describe('what stands open over the page', () => {
  it('is one thing at a time', () => {
    expect(opening(nothing, 'search', 'phone')).toEqual({ over: 'search', deputy: false });
    expect(opening({ over: 'projects', deputy: false }, 'account', 'phone')).toEqual({ over: 'account', deputy: false });
    expect(opening({ over: 'search', deputy: false }, null, 'phone')).toEqual(nothing);
  });

  it('keeps Deputy beside a desktop’s page while a menu or search is open over it', () => {
    const beside: Standing = { over: null, deputy: true };
    expect(opening(beside, 'search', 'desktop')).toEqual({ over: 'search', deputy: true });
    expect(opening({ over: 'search', deputy: true }, null, 'desktop')).toEqual(beside);
    expect(opening(beside, null, 'desktop')).toEqual(nothing);
  });

  it('puts Deputy’s sheet away for anything else on a tablet and a phone', () => {
    expect(opening({ over: null, deputy: true }, 'search', 'tablet')).toEqual({ over: 'search', deputy: false });
    expect(opening({ over: null, deputy: true }, 'account', 'phone')).toEqual({ over: 'account', deputy: false });
  });

  it('opens Deputy in the place of what was open', () => {
    expect(opening({ over: 'search', deputy: false }, 'deputy', 'desktop')).toEqual({ over: null, deputy: true });
  });
});
