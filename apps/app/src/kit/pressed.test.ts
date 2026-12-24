import { afterEach, describe, expect, it, vi } from 'vitest';
import { pressed } from './pressed';

describe('what was pressed', () => {
  afterEach(() => vi.useRealTimers());

  it('stays lit for as long as anything it opened is open, and tells whoever draws it', () => {
    const told = vi.fn();
    const deaf = pressed.listen(told);
    pressed.note('row', null, { x: 10, y: 20 });
    expect(pressed.lit('row')).toBe(false);
    const panel = pressed.hold();
    const second = pressed.hold();
    expect(pressed.lit('row')).toBe(true);
    expect(pressed.lit('another')).toBe(false);
    panel();
    expect(pressed.lit('row')).toBe(true);
    second();
    expect(pressed.lit('row')).toBe(false);
    expect(told).toHaveBeenCalledTimes(4);
    deaf();
    pressed.hold()();
    expect(told).toHaveBeenCalledTimes(4);
  });

  it('goes to what is pressed next, and the one before stays lit until its own box has closed', () => {
    pressed.note('first', null, null);
    const first = pressed.hold();
    pressed.note('second', 'its node', { x: 1, y: 2 });
    const second = pressed.hold();
    expect([pressed.lit('first'), pressed.lit('second')]).toEqual([true, true]);
    first();
    expect([pressed.lit('first'), pressed.lit('second')]).toEqual([false, true]);
    second();
    expect(pressed.at()).toEqual({ x: 1, y: 2 });
    expect(pressed.node()).toBe('its node');
  });

  it('is pressed once by a double press where it opened something, and as often as it is pressed where it did not', () => {
    vi.useFakeTimers();
    pressed.note('row', null, null);
    expect(pressed.twice('row', performance.now(), false)).toBe(false);
    expect(pressed.twice('row', performance.now(), true)).toBe(true);
    const close = pressed.hold();
    expect(pressed.twice('row', performance.now(), false)).toBe(true);
    expect(pressed.twice('another', performance.now(), false)).toBe(false);
    vi.advanceTimersByTime(140);
    expect(pressed.twice('row', performance.now(), false)).toBe(false);
    close();
  });

  it('opens again what has been shut since, however soon the next press comes, and a double press that shuts it shuts it once', () => {
    vi.useFakeTimers();
    pressed.note('row', null, null);
    const escape = pressed.hold();
    vi.advanceTimersByTime(40);
    escape();
    expect(pressed.twice('row', performance.now(), true)).toBe(false);
    pressed.note('row', null, null);
    const shut = pressed.hold();
    vi.advanceTimersByTime(600);
    pressed.note('row', null, null);
    shut();
    vi.advanceTimersByTime(40);
    expect(pressed.twice('row', performance.now(), true)).toBe(true);
  });

  it('has nothing to do with what opens by itself, long after', () => {
    vi.useFakeTimers();
    pressed.note('row', 'its node', { x: 10, y: 20 });
    vi.advanceTimersByTime(1600);
    expect(pressed.at()).toBeNull();
    expect(pressed.node()).toBeNull();
    pressed.hold();
    expect(pressed.lit('row')).toBe(false);
  });
});
