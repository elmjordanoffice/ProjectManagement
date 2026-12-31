import { marks, type Role } from '@almodeer/tokens';
import { round } from '../geometry';
import { box, type Shape } from './shapes';

/**
 * The marks of the house style, section 6.1: a stone is a state, a tick is a day, a diamond is a milestone. (A face,
 * the fourth, is words on a circle, so the app draws it.) A drawing never makes a mark of its own.
 */

/**
 * How a thing stands. It is told by the stone's stance as well as its colour: it lies when it is fine, sits up when
 * it needs a look, and stands when it is late, missed or over.
 */
export type StoneState = 'done' | 'risk' | 'late' | 'open' | 'forecast' | 'none';

interface Stance extends Omit<Shape, 'd'> {
  size: readonly [width: number, height: number];
}

const STANCES: Record<StoneState, Stance> = {
  done: { size: marks.stone.flat, fill: 'ink' },
  risk: { size: marks.stone.risen, fill: 'risk', line: 'riskEdge', width: 1.25 },
  late: { size: marks.stone.upright, fill: 'late' },
  open: { size: marks.stone.flat, line: 'ink', width: 1.6 },
  forecast: { size: marks.stone.flat, line: 'ink', width: 1.6, dash: '2.6 2.4' },
  none: { size: marks.stone.flat, line: 'planned', width: 2, round: true },
};

export function stoneWidth(state: StoneState): number {
  return STANCES[state].size[0];
}

/** Two outlines in a box of `w` by `h`: a pebble, a little flatter below than above, and the same stone standing. */
const PEBBLE = [0, 0.55, 0, 0.2, 0.22, 0, 0.54, 0, 1, 0.17, 1, 0.52, 0.8, 1, 0.48, 1, 0, 0.86, 0, 0.55];
const STANDING = [0.47, 0, 0.82, 0, 1, 0.24, 1, 0.55, 0.84, 1, 0.52, 1, 0, 0.86, 0, 0.55, 0.14, 0, 0.47, 0];

function outline(points: number[], x: number, y: number, w: number, h: number): string {
  const at = points.map((n, i) => round(i % 2 ? y + n * h : x + n * w));
  const pair = (i: number) => `${at[i]} ${at[i + 1]}`;
  const smooth = [8, 12, 16].map((i) => `S${pair(i)} ${pair(i + 2)}`).join('');
  return `M${pair(0)}C${pair(2)} ${pair(4)} ${pair(6)}${smooth}Z`;
}

/** A stone standing on the ground line `y`, its middle at `x`, drawn `k` times its size. */
export function stone(state: StoneState, x: number, y: number, k = 1): Shape {
  const { size, ...look } = STANCES[state];
  const [w, h] = [size[0] * k, size[1] * k];
  if (state === 'none') return { ...look, d: `M${round(x - w * 0.3)} ${round(y - h * 0.5)}H${round(x + w * 0.3)}` };
  // An edge is drawn inside the stone's own size, so every stance keeps its box.
  const inset = look.line ? ((look.width ?? 0) * k) / 2 : 0;
  // Drawn larger its edge is stronger with it, or it would look weak beside large words. Smaller, it stays clear.
  return { ...look, ...(look.width ? { width: look.width * Math.max(1, k) } : null), d: outline(state === 'late' ? STANDING : PEBBLE, x - w / 2 + inset, y - h + inset, w - inset * 2, h - inset * 2) };
}

export interface StoneRow {
  width: number;
  height: number;
  shapes: Shape[];
}

/** Stones on one ground line, 5 apart. Never stacked, and never a chart of their own. */
export function stoneRow(states: readonly StoneState[], k = 1): StoneRow {
  const height = Math.ceil(marks.stone.upright[1] * k);
  const gap = marks.stone.gap * k;
  let x = 0;
  const shapes = states.map((state) => {
    const w = stoneWidth(state) * k;
    const shape = stone(state, x + w / 2, height, k);
    x += w + gap;
    return shape;
  });
  return { width: Math.ceil(Math.max(0, x - gap)), height, shapes };
}

/**
 * How a milestone stands. Solid is only for what has been met; an outline is a day that is planned or promised; four
 * corners are a forecast; eight dots are the place it has left.
 */
export type DiamondState = 'met' | 'promised' | 'forecast' | 'left';

/** A diamond with softened corners. */
export function diamondPath(x: number, y: number, r: number): string {
  'worklet';
  const q = r * 0.26;
  const b = q * 0.2;
  const at = (dx: number, dy: number) => `${round(x + dx)} ${round(y + dy)}`;
  return `M${at(-q, -r + q)}Q${at(0, -r - b)} ${at(q, -r + q)}L${at(r - q, -q)}Q${at(r + b, 0)} ${at(r - q, q)}L${at(q, r - q)}Q${at(0, r + b)} ${at(-q, r - q)}L${at(-r + q, q)}Q${at(-r - b, 0)} ${at(-r + q, -q)}Z`;
}

/**
 * Four whole corners with one gap in the middle of each side, so the shape holds at 12 points. A dash pattern can't do
 * it, because its gaps fall anywhere, on a corner too.
 */
export function cornersPath(x: number, y: number, r: number): string {
  'worklet';
  const q = r * 0.13;
  const b = q * 0.1;
  const far = (r - r * 0.27) / 2;
  const close = r - far;
  const at = (dx: number, dy: number) => `${round(x + dx)} ${round(y + dy)}`;
  return (
    `M${at(-far, -close)}L${at(-q, -r + q)}Q${at(0, -r - b)} ${at(q, -r + q)}L${at(far, -close)}` +
    `M${at(close, -far)}L${at(r - q, -q)}Q${at(r + b, 0)} ${at(r - q, q)}L${at(close, far)}` +
    `M${at(far, close)}L${at(q, r - q)}Q${at(0, r + b)} ${at(-q, r - q)}L${at(-far, close)}` +
    `M${at(-close, far)}L${at(-r + q, q)}Q${at(-r - b, 0)} ${at(-r + q, -q)}L${at(-close, -far)}`
  );
}

/** The place a milestone has left: a dot on each corner and one in the middle of each side. */
function dotsPath(x: number, y: number, r: number): string {
  'worklet';
  const ring = [[0, -1], [0.5, -0.5], [1, 0], [0.5, 0.5], [0, 1], [-0.5, 0.5], [-1, 0], [-0.5, -0.5]] as const;
  return ring.map(([a, b]) => `M${round(x + a * r)} ${round(y + b * r)}h.01`).join('');
}

/**
 * A milestone with its middle at `x`, `y`. The radius is 6, 7 for a landing, 5 where two stand close. `tone` is for a
 * forecast: `late` when it lands after its date. Its ground is drawn first, so no line shows through it.
 */
export function diamond(state: DiamondState, x: number, y: number, { r = 6, tone = 'ink' }: { r?: number; tone?: Extract<Role, 'ink' | 'late'> } = {}): Shape[] {
  if (state === 'met') return [{ d: diamondPath(x, y, r), fill: 'ink' }];
  if (state === 'promised') return [{ d: diamondPath(x, y, r), fill: 'ground', line: 'ink', width: 1.75 }];
  if (state === 'left') return [{ d: dotsPath(x, y, r), line: 'planned', width: 1.9, round: true }];
  return [
    { d: diamondPath(x, y, r), fill: 'ground' },
    { d: cornersPath(x, y, r), line: tone, width: 1.9 },
  ];
}

/**
 * The contract's day: a line in ink across the line of days, taller than what stands on it. It looks the same on every line
 * of days, so that a diamond beside it is always the milestone itself, as planned, met or where it lands. `reach` is how far
 * it stands over the line and under it.
 */
export function contractDay(x: number, y: number, reach = 9): Shape {
  return { d: `M${round(x)} ${round(y - reach)}V${round(y + reach)}`, line: 'ink', width: 2, round: true };
}

/** Whether two milestones would lie on each other, at the smaller size drawn where they stand close. Then one is drawn, and the words say both. */
export function touching(a: number, b: number, r = 5): boolean {
  'worklet';
  return Math.abs(a - b) < 2 * r + 1;
}

/** How a day or a span stands to today: it has happened, it is planned, or it is a forecast. */
export type SpanKind = 'past' | 'plan' | 'forecast';
export type MarkTone = Extract<Role, 'ink' | 'late'>;

/**
 * One tick a day from `x`, standing on `y`. A day that has passed is tall; one planned or forecast is short, and a
 * forecast's stand on a dashed line that the drawing gives them. A day off, where `off` says so, stands lowest.
 */
export function ticks(
  count: number,
  x: number,
  y: number,
  { kind = 'past', tone = 'ink', pitch = marks.tick.pitch, off }: { kind?: SpanKind; tone?: MarkTone; pitch?: number; off?: (index: number) => boolean } = {},
): Shape {
  const tall = kind === 'past' ? marks.tick.tall : marks.tick.short;
  const d = Array.from({ length: count }, (_, i) => `M${round(x + i * pitch + marks.tick.width / 2)} ${round(y)}V${round(y - (off?.(i) ? marks.tick.off : tall))}`).join('');
  return { d, line: kind === 'plan' ? 'planned' : tone, width: marks.tick.width };
}

/** Whether a span is short enough to be drawn a day at a time. Past this it is a bar, because nobody counts sixty ticks. */
export function countable(days: number): boolean {
  return days <= marks.tick.most;
}

/** A span as a bar round the line `y`: solid has happened, an outline is planned, dashed is a forecast. */
export function spanBar(from: number, to: number, y: number, { kind = 'past', tone = 'ink', height = marks.bar.height }: { kind?: SpanKind; tone?: MarkTone; height?: number } = {}): Shape {
  const w = Math.max(to - from, 1.5);
  if (kind === 'past') return { d: box(from, y - height / 2, w, height, height / 2), fill: tone };
  const edge = 1.5;
  return {
    d: box(from + edge / 2, y - height / 2 + edge / 2, Math.max(w - edge, 0.1), height - edge, height / 2),
    line: tone,
    width: edge,
    ...(kind === 'forecast' ? { dash: '4 3' } : {}),
  };
}

/**
 * What a drawing's words do while its marks travel to a change, `t` being the movement's clock from 0 to 1. Marks
 * travel and words don't: on its way a line passes dates that neither plan holds, so what was said goes out in the
 * first fifth, nothing is said on the way, and the new dates come in at their own places in the last third.
 */
export function wordsAt(t: number): { arrived: boolean; opacity: number } {
  'worklet';
  if (t >= 1) return { arrived: true, opacity: 1 };
  if (t < 0.21) return { arrived: false, opacity: 1 - t / 0.21 };
  return { arrived: true, opacity: Math.max(0, (t - 0.69) / 0.31) };
}
