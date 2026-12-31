import { afterEach, describe, expect, it, vi } from 'vitest';
import { isMeant } from './frame/smooth';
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
    expect(pressed.twice('row', performance.now(), {})).toBe(false);
    expect(pressed.twice('row', performance.now(), { 'aria-haspopup': undefined })).toBe(false);
    expect(pressed.twice('row', performance.now(), { 'aria-haspopup': 'dialog' })).toBe(true);
    const close = pressed.hold();
    expect(pressed.twice('row', performance.now(), {})).toBe(true);
    expect(pressed.twice('another', performance.now(), {})).toBe(false);
    vi.advanceTimersByTime(140);
    expect(pressed.twice('row', performance.now(), {})).toBe(false);
    close();
  });

  it('opens again what has been shut since, however soon the next press comes', () => {
    vi.useFakeTimers();
    for (const says of [{ 'aria-haspopup': 'dialog' }, { 'aria-haspopup': 'dialog', 'aria-expanded': false }]) {
      pressed.note('row', null, null, says);
      const escape = pressed.hold();
      vi.advanceTimersByTime(40);
      escape();
      expect(pressed.twice('row', performance.now(), says)).toBe(false);
    }
  });

  it('goes by what the first of two presses did: a menu is opened once and shut once, and a cell that was only come to opens at the second', () => {
    vi.useFakeTimers();
    const says = (open: boolean) => ({ 'aria-haspopup': 'menu', 'aria-expanded': open });
    pressed.note('menu', null, null, says(false));
    expect(pressed.twice('menu', performance.now(), says(true))).toBe(true);
    vi.advanceTimersByTime(600);
    pressed.note('menu', null, null, says(true));
    expect(pressed.twice('menu', performance.now(), says(false))).toBe(true);
    // A fold follows each press.
    pressed.note('fold', null, null, { 'aria-expanded': false });
    expect(pressed.twice('fold', performance.now(), { 'aria-expanded': true })).toBe(false);
    pressed.note('cell', null, null, says(false));
    expect(pressed.twice('cell', performance.now(), says(false))).toBe(false);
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

  it('has nothing to do with what a key opens straight after, so that a press in that on the same spot is one of its own', () => {
    vi.useFakeTimers();
    const spot = { x: 700, y: 250 };
    pressed.note('row', 'its node', spot);
    vi.advanceTimersByTime(60);
    // Ctrl K opens search, and what is pressed there stands where the row stood.
    expect(isMeant(pressed.asked(), performance.now(), { ...spot, time: performance.now() }, 'alone')).toBe(false);
    pressed.byKey();
    expect(isMeant(pressed.asked(), performance.now(), { ...spot, time: performance.now() }, 'alone')).toBe(true);
    expect([pressed.at(), pressed.node()]).toEqual([null, null]);
    pressed.hold();
    expect(pressed.lit('row')).toBe(false);
  });

  it('shuts nothing that nobody has seen yet, however late the page was: neither while it is on its way, nor before it was drawn', () => {
    vi.useFakeTimers();
    const says = (open: boolean) => ({ 'aria-haspopup': 'menu', 'aria-expanded': open });
    pressed.note('menu', null, null, says(false));
    vi.advanceTimersByTime(400);
    expect(pressed.twice('menu', performance.now(), says(true), 'alone')).toBe(true);
    let drawn: number | null = null;
    const close = pressed.hold(() => drawn);
    vi.advanceTimersByTime(400);
    const early = performance.now();
    expect(pressed.twice('menu', early, says(true))).toBe(true);
    drawn = early + 10;
    vi.advanceTimersByTime(100);
    expect(pressed.twice('menu', early, says(true), 'alone')).toBe(true);
    // A finger could see it for 90 milliseconds, and a mouse's press that is counted by itself shuts it.
    expect(pressed.twice('menu', performance.now(), says(true))).toBe(true);
    expect(pressed.twice('menu', performance.now(), says(true), 'alone')).toBe(false);
    vi.advanceTimersByTime(60);
    expect(pressed.twice('menu', performance.now(), says(true))).toBe(false);
    close();
  });

  it('is pressed as often as the browser counts a press of its own, once what it opened is there', () => {
    vi.useFakeTimers();
    pressed.note('row', null, null);
    const close = pressed.hold(() => performance.now() - 1);
    expect([pressed.twice('row', performance.now(), {}, 'alone'), pressed.twice('row', performance.now(), {}, 'half')]).toEqual([false, true]);
    close();
  });
});
