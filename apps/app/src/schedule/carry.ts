/**
 * The numbers of a bar in the hand, apart from the browser: how soon each thing answers, what hangs on what, the way of a
 * bar's two ends from wherever the eye has them, and where the bubble with the day stands.
 */
import { springAt } from '../kit/frame/smooth';
import type { Ends } from './hand';

/** What puts a bar drawn at `drawn` where the eye should have it: how much longer it is, and how far its box goes, counted from the reading side. */
export function over(drawn: Ends, eye: Ends, box: { x: number; width: number }): { scale: number; shift: number } {
  const long = drawn[1] - drawn[0];
  const scale = long > 0 ? (eye[1] - eye[0]) / long : 1;
  const middle = box.x + box.width / 2;
  return { scale, shift: eye[0] - middle - scale * (drawn[0] - middle) };
}

/** A bar's two ends as an element that is drawn at `drawn` has to stand for the eye to have them at `eye`. */
export const looks = (drawn: Ends, eye: Ends, box: { x: number; width: number }, way: 1 | -1) => {
  const { scale, shift } = over(drawn, eye, box);
  return { translate: `${(way * shift).toFixed(2)}px`, scale: `${scale.toFixed(4)} 1` };
};

export interface Spring {
  /** How soon it answers, in seconds. */
  soon: number;
  /** Under 1 it has weight, and goes a little past its place. */
  damping?: number;
}

export const SPRINGS = {
  /** The bar leaves the paper, and is laid down again. */
  lift: { soon: 0.2, damping: 0.8 },
  lay: { soon: 0.23, damping: 0.86 },
  /** The outline of its new days goes from one day to the next. */
  snap: { soon: 0.13, damping: 0.9 },
  /** Let go, it goes to its day, or back to its own. */
  lands: { soon: 0.22 },
  /** What hangs on it, and go-live after all of that. */
  follows: { soon: 0.2 },
  live: { soon: 0.3 },
  /** The same bars in the other reading. */
  reads: { soon: 0.36 },
  readsLive: { soon: 0.46 },
} as const satisfies Record<string, Spring>;

/** How far off the paper it is held, in points. */
export const LIFT = 11;
/** Each step along the links answers this much after the one before it, in milliseconds. A long chain doesn't keep anybody waiting. */
const APART = 28;
const MOST = 7;
/** The links are seen one step after the other. */
export const TIES = { waits: 40, apart: 45, comes: 150, stays: 100, goes: 200, strength: 0.8 } as const;
/** The words of the bar in the hand go this soon: the bubble says its day. */
export const HUSH = 90;
/** Words that were away while their bar went elsewhere come back this soon once it stands. */
export const BACK = 90;
/** The bars that don't hang on it take a quieter tone, and have their own again. */
export const DIMS = 150;
/** That tone. No word beside them has it: whoever reads one goes on reading. */
export const QUIET = 0.42;

/** How many steps along the links each task is from the one that is moved. What nothing leads to isn't in it. */
export function stepsFrom(id: string, links: readonly { predecessorId: string; successorId: string }[]): Map<string, number> {
  const after = new Map<string, string[]>();
  for (const { predecessorId: from, successorId: to } of links) after.set(from, [...(after.get(from) ?? []), to]);
  const steps = new Map([[id, 0]]);
  // A map is gone through in the order things were put in it, also those put in on the way.
  for (const [at, step] of steps) for (const next of after.get(at) ?? []) if (!steps.has(next)) steps.set(next, step + 1);
  return steps;
}

/** The phases over them move with their work: each after the last of what is in it. */
export function withPhases(steps: ReadonlyMap<string, number>, parentOf: ReadonlyMap<string, string | null>): Map<string, number> {
  const all = new Map(steps);
  for (const [id, step] of steps) for (let up = parentOf.get(id); up; up = parentOf.get(up)) all.set(up, Math.max(all.get(up) ?? 0, step));
  return all;
}

/** When a step answers, in milliseconds. */
export const later = (step: number): number => Math.min(step, MOST) * APART;
/** Go-live answers one step after the last. */
export const afterAll = (steps: Iterable<number>): number => later(Math.min(MOST, Math.max(0, ...steps))) + APART;

const RATE = 60;
export const FRAME = 1000 / RATE;
/** Nobody sees less than this of a point. */
const NEAR = 0.1;

/** A way that was set out on: where both ends are at every frame. */
export type Frames = readonly Ends[];

/** Where the two ends are so many milliseconds into it. */
export function along(frames: Frames, ms: number): Ends {
  const i = Math.min(frames.length - 1, Math.max(0, ms / FRAME));
  const [a, b] = [frames[Math.floor(i)]!, frames[Math.ceil(i)]!];
  const part = i % 1;
  return [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part];
}

/**
 * Every frame of the way to `to`. While it waits for its step it goes on along the way it was on, `on.ms` into it, and
 * turns from there, with the speed that it has then: nothing stops short, and nothing jumps.
 */
export function wayTo(on: { frames: Frames; ms: number }, to: Ends, { soon, damping }: Spring, waits = 0): Ends[] {
  const turn = along(on.frames, on.ms + waits);
  const next = along(on.frames, on.ms + waits + FRAME);
  const ends = ([0, 1] as const).map((end) => ({ from: { way: turn[end], speed: (next[end] - turn[end]) * RATE }, to: to[end] }));
  const pull = (2 * Math.PI) / soon;
  const frames: Ends[] = [];
  for (let i = 0; i < RATE * 4; i++) {
    const ms = i * FRAME - waits;
    if (ms < 0) {
      frames.push(along(on.frames, on.ms + i * FRAME));
      continue;
    }
    const now = ends.map((end) => ({ ...springAt(end.from, end.to, soon, ms / 1000, damping), to: end.to }));
    if (i > 0 && now.every(({ way, speed, to: end }) => Math.abs(way - end) < NEAR && Math.abs(speed) < NEAR * pull)) break;
    frames.push([now[0]!.way, now[1]!.way]);
  }
  return [...frames, to];
}

/** The bubble with the day, in points: how far it stands from the middle of its bar, and its neck. */
export const BUBBLE = { away: 30, edge: 8, corner: 26, neck: { width: 56, height: 15 } } as const;

/** What the hand holds, in the window: along it, its middle, and whether its day has to stand under it, where that is known already. */
export interface Held {
  x: number;
  y: number;
  under?: boolean;
}

/** Where the bubble stands for a bar at `y` that is held at `x`: over it, or under it where the window has no room above. */
export function bubbleAt({ x, y, under }: Held, { width, height }: { width: number; height: number }, room: { from: number; to: number; top: number }): { from: number; top: number; under: boolean } {
  const half = width / 2;
  const middle = Math.max(room.from + BUBBLE.edge + half, Math.min(x, room.to - BUBBLE.edge - half));
  const below = under ?? y - BUBBLE.away - height < room.top + BUBBLE.edge;
  return { from: middle - half, top: below ? y + BUBBLE.away : y - BUBBLE.away - height, under: below };
}

/**
 * The neck from the bubble's edge to the bar, as a matrix over its own drawing, which stands on its head under the bar: it is
 * only stood elsewhere, leant and stretched. It keeps hold of the bar, which is `LIFT` off the paper, by its near edge.
 */
export function neckAt(bubble: { from: number; to: number; top: number; bottom: number }, grip: { x: number; y: number }): [a: number, b: number, c: number, d: number, e: number, f: number] {
  const { width, height } = BUBBLE.neck;
  const half = width / 2;
  const over = (bubble.top + bubble.bottom) / 2 < grip.y;
  const [edge, tip] = over ? [bubble.bottom + 0.5, grip.y - LIFT - 3] : [bubble.top - 0.5, grip.y - LIFT + 3];
  const inner = Math.min(BUBBLE.corner, (bubble.to - bubble.from) / 2);
  const base = Math.max(bubble.from + inner, Math.min(grip.x, bubble.to - inner));
  // On its way the bubble may still hide the place that the neck would hold.
  const long = over ? Math.max(0, tip - edge) : Math.min(0, tip - edge);
  return [1, 0, long && (grip.x - base) / height, long / height, base - half, edge];
}
