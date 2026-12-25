/**
 * The first look at Today on a new day, apart from the browser: one clear lens passes over the page once, the way it is
 * read, and gathers into where Deputy is asked. One value, `p`, says how much of its time has gone, from 0 to 1. Every edge
 * goes gently in and out, and the one that follows a little later, so the lens grows as it sets off and closes as it arrives.
 */
import { gently, part, type Box } from '../../kit/tiles/parting';

/** How long it takes, in milliseconds. */
export const TAKES = 880;
/** With how round its corners are. */
export interface Lens extends Box {
  round: number;
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const within = (p: number, from: number, to: number) => gently(part(p, from, to));
const between = (a: Box, b: Box, t: number): Box => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), w: mix(a.w, b.w, t), h: mix(a.h, b.h, t) });
const rounded = (box: Box, most: number): Lens => ({ ...box, round: Math.min(most, box.w / 2, box.h / 2) });
/** The same place in a window that is read from the right. */
const mirrored = <Of extends Box>(box: Of, width: number): Of => ({ ...box, x: width - box.x - box.w });

/** How round a tall one is on a computer, and a wide one on a phone. */
export const ROUND = { across: 88, falls: 72 } as const;
/** Between it and the window's edges. */
const APART = { across: 12, falls: 6 } as const;
/** How wide it is before it has set off, how far it goes past the field's middle, and how much of it is behind the sidebar. */
const WIDE = 157;
const PAST = { ahead: -40, behind: -202 } as const;
const BEHIND = 30;

interface Room {
  width: number;
  height: number;
  rtl: boolean;
}

/** On a computer: tall, from behind the sidebar that ends at `side`, across the page, and up into the `field`. */
export function acrossAt(p: number, { width, height, rtl }: Room, side: number, field: Box): Lens {
  const to = rtl ? mirrored(field, width) : field;
  const from = side - BEHIND;
  const end = to.x + to.w;
  const ahead = mix(from, end + PAST.ahead, within(p, 0, 0.6));
  const behind = mix(from - WIDE, end + PAST.behind, within(p, 0.05, 0.68));
  const tall = { x: behind, y: APART.across, w: ahead - behind, h: height - 2 * APART.across };
  const gathers = within(p, 0.6, 0.94);
  const box = { ...between(tall, to, gathers), h: mix(tall.h, to.h, within(p, 0.54, 0.94)) };
  return rounded(rtl ? mirrored(box, width) : box, mix(ROUND.across, to.h / 2, gathers));
}

/** On a phone: wide, from over the window's head down to its foot, where it parts into the tab bar and Deputy's round. */
export function fallsAt(p: number, { width, rtl }: Room, bar: Box, deputy: Box): { bar: Lens; deputy: Lens } {
  const top = mix(-150, bar.y - 36, within(p, 0.03, 0.6));
  const foot = mix(-20, bar.y + bar.h + 8, within(p, 0, 0.52));
  const whole = { x: APART.falls, y: top, w: width - 2 * APART.falls, h: foot - top };
  const end = { ...whole, x: whole.x + whole.w * 0.3, w: whole.w * 0.7 };
  const parts = within(p, 0.5, 0.82);
  const round = mix(ROUND.falls, bar.h / 2, parts);
  return { bar: rounded(between(whole, bar, parts), round), deputy: rounded(between(rtl ? mirrored(end, width) : end, deputy, parts), round) };
}

/** The second drop is seen once it leaves the first. */
export const partedAt = (p: number) => part(p, 0.54, 0.7);
/** What it gathers into is seen in its place between these, and the lens until the last of them. */
export const ARRIVES = { from: 0.84, to: 0.98 } as const;
export const strongAt = (p: number) => part(p, 0, 0.06) * (1 - part(p, 0.92, 1));

/** Where Deputy's stone rides in it: near its head on a computer, in its middle on a phone, and at last where it belongs. */
export function stoneAt(p: number, lens: Lens, to: { x: number; y: number }, phone: boolean): { x: number; y: number } {
  const goes = phone ? within(p, 0.5, 0.82) : within(p, 0.6, 0.94);
  return { x: mix(lens.x + lens.w / 2, to.x, goes), y: mix(phone ? lens.y + lens.h / 2 : Math.max(lens.y + 26, 60), to.y, goes) };
}
