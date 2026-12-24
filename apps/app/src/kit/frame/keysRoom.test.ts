import { describe, expect, it } from 'vitest';
import { keysRoom } from './keysRoom';

const phone = { page: 664, tallest: 664, seen: 664, top: 0, writing: true };

describe('keysRoom', () => {
  it('knows the keys by the room they take of the page', () => {
    expect(keysRoom({ ...phone, page: 364, seen: 364 })).toEqual({ open: true, behind: 0 });
  });

  it('says how much of the page is behind them where the page stays as tall as it was', () => {
    expect(keysRoom({ ...phone, seen: 364 })).toEqual({ open: true, behind: 300 });
    // Scrolled by the browser to show the field.
    expect(keysRoom({ ...phone, seen: 364, top: 100 })).toEqual({ open: true, behind: 200 });
  });

  it('takes neither the browser’s own bars nor a window made smaller for them', () => {
    expect(keysRoom({ ...phone, page: 580, seen: 580 })).toEqual({ open: false, behind: 0 });
    expect(keysRoom({ ...phone, seen: 600 })).toEqual({ open: false, behind: 0 });
    expect(keysRoom({ ...phone, page: 364, seen: 364, writing: false })).toEqual({ open: false, behind: 0 });
  });
});
