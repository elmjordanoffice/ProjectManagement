/**
 * What belongs together is moved by one hand, in a browser. Left to itself, a browser slides and fades on a thread of its own,
 * and moves an edge, or cuts something to it, on the page's. Whenever the page is busy for a moment the words of a tile would
 * then go ahead of its ground. Here all of it is set by the page to the same moment in the same frame: a page that is busy
 * shows fewer frames, and each of them whole.
 */

/** The longest that a first frame counts for: what it takes to draw it isn't taken from the way. */
const FRAME = 1000 / 60;
/** The clock is taken away once all of it has arrived, and until then it runs. */
const AFTER = 1000;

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
  const clock = document.documentElement.animate(null, { duration: last + AFTER });
  let first = true;
  const moves = () => {
    if (!all.some(stays)) return clock.cancel();
    if (first) clock.currentTime = Math.min(FRAME, Number(clock.currentTime ?? 0));
    first = false;
    const now = Number(clock.currentTime ?? 0);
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
