/**
 * What belongs together is moved by one hand, in a browser. Left to itself, a browser slides and fades on a thread of its own,
 * and moves an edge, or cuts something to it, on the page's. Whenever the page is busy for a moment the words of a tile would
 * then go ahead of its ground. Here all of it is set by the page to the same moment in the same frame: a page that is busy
 * shows fewer frames, and each of them whole. However long one of them takes, the way is never gone in a single jump.
 */

/** The most that a frame counts for, in milliseconds: the first, whose drawing isn't taken from the way, and every other. */
const FIRST = 1000 / 60;
const MOST = 50;

/** It wasn't taken away. */
const stays = (one: Animation) => one.playState !== 'idle';
const endOf = (one: Animation) => Number(one.effect?.getComputedTiming().endTime ?? 0);

/** All of these go by one clock from their first moment on. Each ends as it would by itself, and can be taken away at any time. `then`: when the last has arrived. */
export function inStep(begun: readonly Animation[], then?: () => void): void {
  const all = begun.filter(stays);
  if (!all.length) return;
  const ends = all.map(endOf);
  const last = Math.max(...ends);
  for (const one of all) one.pause();
  // It moves nothing, and runs until it is taken away.
  const clock = document.documentElement.animate(null, { duration: 1000, iterations: Infinity });
  let [was, now] = [0, 0];
  const moves = () => {
    if (!all.some(stays)) return clock.cancel();
    const time = Number(clock.currentTime ?? 0);
    now += Math.min(now ? MOST : FIRST, time - was);
    was = time;
    all.forEach((one, i) => {
      if (one.playState !== 'paused') return;
      if (now < ends[i]!) one.currentTime = now;
      else one.finish();
    });
    if (now < last) return void requestAnimationFrame(moves);
    clock.cancel();
    then?.();
  };
  requestAnimationFrame(moves);
}
