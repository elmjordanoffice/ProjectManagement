/**
 * A bar in the hand, and bars on their way to other days. The drawing is by whole days and is React's; what lies between two
 * days is put over it here, on the bar's own element, so that a movement of the hand draws nothing again. Every movement can
 * be interrupted: the next one starts from where the eye has the bar.
 */
import type { Drawn } from './layout';

/** A bar's two ends along the drawing, from the reading side. */
export type Ends = readonly [from: number, to: number];

/** Round a row's marks, for the ends of its lines. */
const ROUND = 12;
/** Where a row's marks stand on the drawing. */
export function boxOf({ from, to }: { from: number; to: number }): { x: number; width: number } {
  const x = Math.floor(from) - ROUND;
  return { x, width: Math.ceil(to) + ROUND - x };
}

/** What puts a bar drawn at `drawn` where the eye should have it: how much longer it is, and how far its box goes, counted from the reading side. */
export function over(drawn: Ends, eye: Ends, box: { x: number; width: number }): { scale: number; shift: number } {
  const long = drawn[1] - drawn[0];
  const scale = long > 0 ? (eye[1] - eye[0]) / long : 1;
  const middle = box.x + box.width / 2;
  return { scale, shift: eye[0] - middle - scale * (drawn[0] - middle) };
}

/** Within this of the drawing's edge it slides along by itself, faster the nearer. */
const EDGE = 48;
/** How far it slides in a frame with the pointer at `x` between `from` and `to`; nothing towards an edge that the hand isn't going to. */
export function slideBy(x: number, [from, to]: Ends, gone: number): number {
  const by = (near: number) => 4 + 12 * Math.min(1, (EDGE - near) / EDGE);
  if (gone > 0 && to - x < EDGE) return by(to - x);
  if (gone < 0 && x - from < EDGE) return -by(x - from);
  return 0;
}

const near = (a: Ends, b: Ends) => Math.abs(a[0] - b[0]) < 0.5 && Math.abs(a[1] - b[1]) < 0.5;
const EASE = 'cubic-bezier(0.2, 0, 0, 1)';

/** How long bars take to other days: those that follow the hand, and those that the server or an Undo moves. */
const FOLLOWS = 120;
const TRAVELS = 250;

export interface Commit {
  drawn: ReadonlyMap<string, Drawn>;
  /** The days stand where they stood: neither the scale nor the reading has changed. */
  same: boolean;
  /** Something is being moved, by the hand or with the keyboard. */
  moving: boolean;
  rtl: boolean;
  /** Bars go to their places at once. */
  still: boolean;
}

export class Hand {
  private drawn: ReadonlyMap<string, Drawn> = new Map();
  private rtl = false;
  private held: { id: string; ends: Ends } | null = null;
  /** Let go, and on its way to the day it was put on, or back to its own. */
  private gone: { id: string; ends: Ends; ms: number } | null = null;
  private readonly going = new Map<string, { from: Ends; to: Ends; runs: Animation[] }>();

  constructor(private readonly area: () => HTMLElement | null) {}

  /** Where the eye has a bar. */
  at(id: string): Ends | null {
    if (this.held?.id === id) return this.held.ends;
    const way = this.going.get(id);
    const done = way?.runs[0]?.effect?.getComputedTiming().progress;
    if (way && typeof done === 'number') return [0, 1].map((i) => way.from[i]! + (way.to[i]! - way.from[i]!) * done) as unknown as Ends;
    return this.drawn.get(id)?.marks.grip ?? null;
  }

  hold(id: string, ends: Ends): void {
    this.stop(id);
    this.held = { id, ends };
    this.put(id, ends);
  }

  /** It goes from here to wherever it is drawn next. */
  letGo(ms: number): void {
    if (this.held) this.gone = { ...this.held, ms };
    this.held = null;
  }

  /** The drawing has changed, and the page hasn't been painted yet. */
  commit({ drawn, same, moving, rtl, still }: Commit): void {
    const was = this.drawn;
    const { gone } = this;
    const eyes = new Map<string, Ends>();
    for (const [id, now] of drawn) {
      const before = was.get(id);
      if (!before || (before === now && gone?.id !== id)) continue;
      const eye = gone?.id === id ? gone.ends : this.at(id);
      if (eye) eyes.set(id, eye);
    }
    this.drawn = drawn;
    this.rtl = rtl;
    this.gone = null;
    if (!same) for (const id of [...this.going.keys()]) this.stop(id);
    for (const [id, eye] of eyes) {
      if (this.held?.id === id) {
        this.put(id, eye);
        continue;
      }
      this.stop(id);
      this.put(id, null);
      if (same && !still && !near(eye, drawn.get(id)!.marks.grip)) this.go(id, eye, gone?.ms ?? (moving ? FOLLOWS : TRAVELS));
    }
  }

  private parts(id: string): { bar: HTMLElement | null; words: HTMLElement | null } {
    const row = this.area()?.querySelector(`[data-line="${CSS.escape(id)}"]`);
    return { bar: row?.querySelector<HTMLElement>('[data-hand="bar"]') ?? null, words: row?.querySelector<HTMLElement>('[data-hand="words"]') ?? null };
  }

  /** What the bar and the words at its end are given so that the eye has them at `eye`. */
  private look(id: string, eye: Ends): { bar: { translate: string; scale: string }; words: { translate: string } } {
    const { marks, words } = this.drawn.get(id)!;
    const way = this.rtl ? -1 : 1;
    const { scale, shift } = over(marks.grip, eye, boxOf(marks));
    const end = words?.at === 'end' ? 0 : 1;
    return { bar: { translate: `${way * shift}px`, scale: `${scale} 1` }, words: { translate: `${way * (eye[end] - marks.grip[end])}px` } };
  }

  private put(id: string, eye: Ends | null): void {
    const { bar, words } = this.parts(id);
    const look = eye && this.look(id, eye);
    if (bar) Object.assign(bar.style, look?.bar ?? { translate: '', scale: '' });
    if (words) Object.assign(words.style, look?.words ?? { translate: '' });
  }

  private go(id: string, eye: Ends, ms: number): void {
    const { bar, words } = this.parts(id);
    const look = this.look(id, eye);
    const timing = { duration: ms, easing: EASE };
    const runs = [bar?.animate([look.bar, { translate: '0px', scale: '1 1' }], timing), words?.animate([look.words, { translate: '0px' }], timing)].filter((run) => run !== undefined);
    if (!runs.length) return;
    const way = { from: eye, to: this.drawn.get(id)!.marks.grip, runs };
    this.going.set(id, way);
    runs[0]!.onfinish = () => {
      if (this.going.get(id) === way) this.going.delete(id);
    };
  }

  private stop(id: string): void {
    for (const run of this.going.get(id)?.runs ?? []) run.cancel();
    this.going.delete(id);
  }
}
