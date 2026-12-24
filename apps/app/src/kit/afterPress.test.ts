import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pressesOn } from './afterPress';

describe('what waits for a press to land', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  const page = () => {
    const at = new EventTarget();
    const done: string[] = [];
    at.addEventListener('click', () => done.push('click'));
    return { after: pressesOn(at), done, say: (...names: string[]) => names.forEach((name) => at.dispatchEvent(new Event(name))) };
  };

  it('happens at once where nothing is pressed, as when a field is left with Tab, and where there is no page', () => {
    const { after, done, say } = page();
    after(() => done.push('left'));
    say('pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click');
    vi.runAllTimers();
    after(() => done.push('again'));
    pressesOn(null)(() => done.push('app'));
    expect(done).toEqual(['left', 'click', 'again', 'app']);
  });

  it('happens after the click of a mouse that went down on what comes next', () => {
    const { after, done, say } = page();
    say('pointerdown', 'mousedown');
    after(() => done.push('left'));
    vi.runAllTimers();
    expect(done).toEqual([]);
    say('pointerup', 'mouseup', 'click');
    vi.runAllTimers();
    expect(done).toEqual(['click', 'left']);
  });

  it('happens after the click of a finger, whose mouse goes down only once the finger is up', () => {
    const { after, done, say } = page();
    say('pointerdown', 'pointerup', 'mousedown');
    after(() => done.push('left'));
    say('mouseup', 'click');
    vi.runAllTimers();
    expect(done).toEqual(['click', 'left']);
  });

  it('is never lost: a press that is taken away, or whose end wasn’t heard, lets it go', () => {
    const { after, done, say } = page();
    say('pointerdown');
    after(() => done.push('taken away'));
    say('pointercancel');
    vi.runAllTimers();
    say('pointerdown');
    after(() => done.push('not heard'));
    say('pointerdown');
    expect(done).toEqual(['taken away', 'not heard']);
  });
});
