import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../ui/web', () => ({ isWeb: true }));

/** A page that is scrolled, with a button that stands `place` points down all that is in it. */
const page = { scrollTop: 0, clientHeight: 800, top: 0, parentElement: null, addEventListener: () => undefined, removeEventListener: () => undefined, getBoundingClientRect: () => ({ top: page.top }) };
let place = 0;
const button = { isConnected: true, parentElement: page, matches: () => false, getBoundingClientRect: () => ({ top: page.top + place - page.scrollTop }) };
/** Something on the page was drawn. Whoever watches it is told at once, and of a scroll only a frame later. */
let drawn: () => void = () => undefined;

describe('what the hand is on, while the page is drawn anew', () => {
  const heard = new Map<string, (e: unknown) => void>();
  let done: () => void = () => undefined;
  let reads: Promise<void>;
  beforeEach(async () => {
    vi.useFakeTimers();
    [page.scrollTop, page.top, place] = [300, 0, 900];
    vi.stubGlobal('addEventListener', (name: string, tell: (e: unknown) => void) => heard.set(name, tell));
    vi.stubGlobal('removeEventListener', () => undefined);
    vi.stubGlobal('getComputedStyle', () => ({ overflowY: 'auto' }));
    vi.stubGlobal('document', { activeElement: null, elementFromPoint: () => button });
    vi.stubGlobal(
      'MutationObserver',
      class {
        constructor(tell: () => void) {
          drawn = tell;
        }
        observe() {}
        disconnect() {}
      },
    );
    const { followHand, steadily } = await import('./underHand');
    followHand();
    heard.get('pointermove')!({ clientX: 500, clientY: 600, pointerType: 'mouse' });
    reads = steadily(() => new Promise<void>((then) => (done = then)));
  });
  afterEach(async () => {
    done();
    await vi.runAllTimersAsync();
    await reads;
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('stays where it stood when lines come in above it', () => {
    place += 120;
    drawn();
    expect(page.scrollTop).toBe(420);
    expect(button.getBoundingClientRect().top).toBe(600);
  });

  it('goes along when the page is scrolled, and isn’t taken back by what is drawn before the browser has told of it', () => {
    page.scrollTop = 0;
    drawn();
    expect(page.scrollTop).toBe(0);
    // From there on it is held where it stands now.
    place += 50;
    drawn();
    expect(page.scrollTop).toBe(50);
    expect(button.getBoundingClientRect().top).toBe(900);
  });

  it('goes along with the list it is in, when that is moved by what it stands in itself', () => {
    page.top = -200;
    drawn();
    expect(page.scrollTop).toBe(300);
  });
});
