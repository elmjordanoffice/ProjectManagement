import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { inStep } from './inStep';

/** A browser's own movement, as far as it is used here. Left alone it would go by a clock of its own. */
class Moving {
  currentTime: number | null = 0;
  playState = 'running';
  constructor(private readonly ends: number) {}
  effect = { getComputedTiming: () => ({ endTime: this.ends }) };
  pause = () => void (this.playState = 'paused');
  cancel = () => void ([this.playState, this.currentTime] = ['idle', null]);
  finish = () => void ([this.playState, this.currentTime] = ['finished', this.ends]);
}
const as = (...all: Moving[]) => all as unknown as Animation[];

describe('what is moved by one hand', () => {
  let clock: Moving;
  let frames: (() => void)[];
  /** The page draws its next frame, so long after the last. */
  const frame = (ms: number) => {
    clock.currentTime = clock.currentTime === null ? null : clock.currentTime + ms;
    frames.splice(0).forEach((one) => one());
  };
  beforeEach(() => {
    frames = [];
    vi.stubGlobal('document', { documentElement: { animate: (_: null, { iterations }: { iterations: number }) => (clock = new Moving(iterations)) } });
    vi.stubGlobal('requestAnimationFrame', (one: () => void) => frames.push(one));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('stands at the same moment in every frame, however long the page takes for one', () => {
    const [ground, words] = [new Moving(316), new Moving(316)];
    inStep(as(ground, words));
    const seen = [10, 16, 40, 30].map((ms) => {
      frame(ms);
      return [ground.currentTime, words.currentTime];
    });
    expect(seen).toEqual([[10, 10], [26, 26], [66, 66], [96, 96]]);
    expect([ground.playState, words.playState]).toEqual(['paused', 'paused']);
  });

  it('begins when its first frame has been drawn, however long that took', () => {
    const one = new Moving(316);
    inStep(as(one));
    frame(200);
    expect(one.currentTime).toBeCloseTo(1000 / 60);
  });

  it('never goes the whole way in one frame, however long the page stands still', () => {
    const one = new Moving(316);
    inStep(as(one));
    frame(10);
    frame(900);
    expect(one.currentTime).toBe(60);
    frame(16);
    expect(one.currentTime).toBe(76);
  });

  it('ends each in its own time, and says when the last has arrived', () => {
    const [short, long] = [new Moving(20), new Moving(40)];
    const then = vi.fn();
    inStep(as(short, long), then);
    frame(10);
    frame(15);
    expect([short.playState, long.playState, then.mock.calls.length]).toEqual(['finished', 'paused', 0]);
    frame(20);
    expect([long.playState, then.mock.calls.length, clock.playState, frames.length]).toEqual(['finished', 1, 'idle', 0]);
  });

  it('leaves alone what was taken away, and stops with the last of them', () => {
    const [gone, one, other] = [new Moving(100), new Moving(100), new Moving(100)];
    const then = vi.fn();
    gone.cancel();
    inStep(as(gone, one, other), then);
    expect(gone.playState).toBe('idle');
    frame(10);
    one.cancel();
    frame(10);
    expect([one.currentTime, other.currentTime]).toEqual([null, 20]);
    other.cancel();
    frame(10);
    expect([clock.playState, frames.length, then.mock.calls.length]).toEqual(['idle', 0, 0]);
  });
});
