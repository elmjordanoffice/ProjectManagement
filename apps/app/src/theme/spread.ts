/**
 * The numbers of a page that turns into another, apart from the browser: night goes out in a ring from what was pressed, and
 * a page whose lines run the other way comes behind its sidebar as that crosses the window. In milliseconds and points.
 *
 * What is seen through is a window over the new page: the window grows or moves, and what is in it is held back by as much,
 * so that the page itself never does.
 */

/** How long the ring takes to the farthest corner, and the sidebar to the other side. */
export const SPREADS = 1000;
export const CROSSES = 980;
/** Where a page only fades into the other: on a phone, where there is no sidebar, and on a page too long to be copied twice. */
export const FADES = 180;
/** What stands on the sidebar, and what is open beside it, goes as it sets off. */
export const LEAVES = 110;
/** Its new words come as it slows down, and what is open beside it after them. */
export const RETURNS = { after: 560, takes: 240 };

/** How large the ring is at first: what is in it is held back by one over its size, which would be without end at none. */
const FIRST = 8;
/** A browser draws a straight line between two steps, and one over a straight line isn't straight. So close together nobody sees it. */
const STEPS = 480;

const over = (steps: number) => Array.from({ length: steps + 1 }, (_, i) => i / steps);

/** The ring's own size, from its middle to its edge: it holds the whole window from there. */
export const reachOf = (from: { x: number; y: number }, window: { width: number; height: number }): number =>
  Math.hypot(Math.max(from.x, window.width - from.x), Math.max(from.y, window.height - from.y)) + 2;

/** How large the ring is at every step, as a part of its own size. It slows down as it goes out, as in water. */
export const ringOf = (reach: number): number[] => over(STEPS).map((t) => (FIRST + (1 - (1 - t) ** 2) * (reach - FIRST)) / reach);

/** The sidebar's way across, from 0 to 1, at sixty steps a second. It sets off and arrives without a jolt. */
export const crossing = (): number[] => over(Math.round((CROSSES * 60) / 1000)).map((t) => 0.5 - Math.cos(Math.PI * t) / 2);
