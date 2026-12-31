/**
 * The numbers of a question on its way to the people it is asked of, apart from the browser: the button parts into a drop for
 * each of them, and each drop becomes the tick on a face. One value, `p`, says how far it is: 0 is the button, 1 the ticks.
 * Taken back, it goes the same way back.
 */

/** How soon it answers, in seconds, there and back. */
export const SENDS = { there: 0.78, back: 0.6 } as const;

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** A drop as it is drawn: from its middle, round at both ends of its longer side. */
export interface Drop extends Box {
  opacity: number;
}

const between = (n: number) => Math.min(1, Math.max(0, n));
/** How much of the way from one point of it to another. */
export const part = (p: number, from: number, to: number) => between((p - from) / (to - from));
export const gently = (t: number) => 0.5 - Math.cos(Math.PI * t) / 2;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** What was said on the button has gone this soon, and what was done is said between these. What stands beside it moves up meanwhile. */
export const WORDS = 0.1;
export const SAID = [0.55, 0.9] as const;
export const ASIDE = [0.12, 0.6] as const;
/** The place of the button itself is free between these: what goes there goes then. */
export const FREE = [0.36, 0.8] as const;

/** Across, as it leaves the button and as it lands. */
const DROP = { leaves: 26, lands: 21 } as const;
/** It is longer and thinner in the middle of its way. */
const LONGER = 0.42;
const THINNER = 0.12;

/** Each goes a moment after the one before it, and no further in a frame than twice its own size. */
const wayOf = (p: number, i: number) => gently(part(p, 0.08 + i * 0.07, Math.min(0.98, 0.74 + i * 0.12)));

/**
 * Drop `i` of `of`, on its way from its part of the button to its tick. The parts lie over each other by a whole round end, so
 * that together they are the button to begin with. In Arabic the first is the one at the right.
 */
export function dropAt(p: number, i: number, of: number, button: Box, tick: Box, rtl: boolean): Drop {
  const place = rtl ? of - 1 - i : i;
  const [from, to] = [(button.w * place) / of - (place ? button.h / 2 : 0), (button.w * (place + 1)) / of + (place < of - 1 ? button.h / 2 : 0)];
  const go = wayOf(p, i);
  const shrinks = gently(part(p, 0, 0.42));
  const size = mix(DROP.leaves, DROP.lands, go);
  const flies = Math.sin(Math.PI * go);
  return {
    x: mix(button.x + (from + to) / 2, tick.x + tick.w / 2, go),
    y: mix(button.y + button.h / 2, tick.y + tick.h / 2, gently(go)),
    w: mix(to - from, size, shrinks) * (1 - flies * THINNER),
    h: mix(button.h, size, shrinks) * (1 + flies * LONGER * shrinks),
    opacity: 1 - part(go, 0.985, 1),
  };
}
/** How much of its tick is there: it takes the drop's place as that lands. */
export const tickAt = (p: number, i: number) => part(wayOf(p, i), 0.95, 1);

/** What a drop is drawn with: two round ends and what is between them, each only moved and scaled from a square of `side`. */
export function pieces({ x, y, w, h }: Drop, side: number): string[] {
  const [round, along] = [Math.min(w, h), Math.abs(w - h) / 2];
  const transform = (dx: number, dy: number, sx: number, sy: number) => `translate(${(x + dx - side / 2).toFixed(2)}px, ${(y + dy - side / 2).toFixed(2)}px) scale(${(sx / side).toFixed(4)}, ${(sy / side).toFixed(4)})`;
  const lies = w >= h;
  return [
    transform(lies ? -along : 0, lies ? 0 : -along, round, round),
    transform(lies ? along : 0, lies ? 0 : along, round, round),
    transform(0, 0, lies ? along * 2 : round, lies ? round : along * 2),
  ];
}
