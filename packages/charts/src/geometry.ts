import type { Dir } from './sizes';

export interface Point {
  x: number;
  y: number;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Rounds to hundredths, so paths and positions compare and serialise the same everywhere. */
export function round(value: number): number {
  'worklet';
  return Math.round(value * 100) / 100 + 0;
}

/** A position across a width, from the reading start. Right to left it is measured from the other edge. */
export function mirrorX(x: number, width: number, dir: Dir): number {
  return dir === 'rtl' ? round(width - x) : round(x);
}

/** The physical start of a span laid out from the reading start. */
export function mirrorSpan(x: number, span: number, width: number, dir: Dir): number {
  return dir === 'rtl' ? round(width - x - span) : round(x);
}

/** Points joined by straight lines, mirrored for right to left. */
export function polyline(points: readonly Point[], width: number, dir: Dir): string {
  return points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${mirrorX(p.x, width, dir)} ${round(p.y)}`).join(' ');
}

/** A smooth connector from one point to another, leaving and arriving level, mirrored for right to left. */
export function curve(from: Point, to: Point, width: number, dir: Dir): string {
  const mid = (from.x + to.x) / 2;
  const x = (v: number) => mirrorX(v, width, dir);
  return `M ${x(from.x)} ${round(from.y)} C ${x(mid)} ${round(from.y)} ${x(mid)} ${round(to.y)} ${x(to.x)} ${round(to.y)}`;
}

const ARABIC = /[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]/;
const INVISIBLE = /[‎‏⁦-⁩]/;

/**
 * About how wide a label is, for placing labels before they are drawn. It errs a little wide, so a
 * label it says fits does fit; renderers that can measure text may pass real widths instead.
 */
export function estimateTextWidth(text: string, fontSize: number): number {
  let em = 0;
  for (const ch of text) {
    if (INVISIBLE.test(ch)) continue;
    if (ch === ' ') em += 0.3;
    else if (/[0-9]/.test(ch)) em += 0.6;
    else if (ARABIC.test(ch)) em += 0.6;
    else if (/[MW]/.test(ch)) em += 0.9;
    else if (/[A-Z]/.test(ch)) em += 0.68;
    else if (/[mw]/.test(ch)) em += 0.86;
    else if (/[iljtf]/.test(ch)) em += 0.3;
    else if (/[.,:;'’·]/.test(ch)) em += 0.32;
    else em += 0.56;
  }
  return Math.ceil(em * fontSize);
}

/**
 * How far a width estimate may fall short of the drawn text: a label is given this much more room
 * than its estimate, so it is drawn whole and never cut short.
 */
export const LABEL_SLACK = 1.15;

/** The room a label of an estimated width takes, with the slack above. */
export function labelRoom(width: number): number {
  return Math.ceil(width * LABEL_SLACK);
}
