import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Shield } from './shield';

const BUTTON = { x: 200, y: 400 };
const ELSEWHERE = { x: 700, y: 120 };

describe('the guard against a double press', () => {
  let now = 0;
  let page: EventTarget;
  let shield: Shield;
  let reached: string[] = [];

  /** Whether each half of a press reaches the page. */
  const down = (at: { x: number; y: number }) => page.dispatchEvent(Object.assign(new Event('pointerdown', { cancelable: true }), { clientX: at.x, clientY: at.y, detail: 0 }));
  const up = (at: { x: number; y: number }, detail = 1) => page.dispatchEvent(Object.assign(new Event('click', { cancelable: true }), { clientX: at.x, clientY: at.y, detail }));
  const press = (at: { x: number; y: number }) => {
    reached = [];
    down(at);
    now += 5;
    up(at);
    return reached;
  };

  beforeEach(() => {
    now = 10_000;
    page = new EventTarget();
    vi.stubGlobal('window', page);
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    shield = new Shield();
    shield.starts();
    for (const what of ['pointerdown', 'click']) page.addEventListener(what, () => reached.push(what));
  });
  afterEach(() => {
    shield.ends();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('holds back the second press of a pair on the same spot, and the third', () => {
    expect(press(BUTTON)).toEqual(['pointerdown', 'click']);
    now += 60;
    shield.goes();
    now += 40;
    expect(press(BUTTON)).toEqual([]);
    now += 100;
    expect(press({ x: BUTTON.x + 10, y: BUTTON.y - 10 })).toEqual([]);
    now += 400;
    expect(press(BUTTON)).toEqual(['pointerdown', 'click']);
  });

  it('lets a press anywhere else through whole, as soon as the page has gone on', () => {
    press(BUTTON);
    shield.goes();
    now += 10;
    expect(press(ELSEWHERE)).toEqual(['pointerdown', 'click']);
  });

  it('lets the first press on a page through whole, though the page has just been read again', () => {
    shield.goes();
    now += 10;
    expect(press(BUTTON)).toEqual(['pointerdown', 'click']);
  });

  it('holds back a press that began before the page went on, and never a key', () => {
    down(BUTTON);
    now += 20;
    shield.goes();
    reached = [];
    now += 20;
    up(BUTTON);
    expect(reached).toEqual([]);
    up({ x: 0, y: 0 }, 0);
    expect(reached).toEqual(['click']);
  });
});
