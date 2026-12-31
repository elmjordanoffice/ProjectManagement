/**
 * The paper on its way to another scale. Work that comes after the last day makes the paper longer, and every day on it
 * narrower. Everything that lies on a day, its lines and its names, the bars, the marks and the words beside them, then goes
 * there on one clock, from where the eye has it, so that in every frame all of it is one drawing.
 */
import { framesOf, lasts } from '../kit/frame/smooth';
import { FRAME, looks } from './carry';
import type { Ends } from './hand';

/** Where day 0 stands, and how wide a day is. */
export interface Scale {
  zero: number;
  per: number;
}

const CLOCK = framesOf({ way: 0, speed: 0 }, 1, 0.17);
/** How long the paper takes, in milliseconds. */
export const TURNS = lasts(CLOCK.length);
const LINEAR = 'linear';

const between = (from: number, to: number, part: number) => from + (to - from) * part;

/** Where a place of the paper stands on another scale. */
export const placeOn = (scale: Scale, now: Scale, x: number): number => scale.zero + ((x - now.zero) * scale.per) / now.per;

/** From one place to another on the paper's clock. */
export const onClock = (from: Ends, to: Ends): Ends[] => CLOCK.map((part) => [between(from[0], to[0], part), between(from[1], to[1], part)]);

/** Nobody sees less than this. */
const NEAR = 0.5;
const same = (a: Scale, b: Scale) => [0, 1000].every((x) => Math.abs(placeOn(a, b, x) - x) < NEAR);

export class Paper {
  private scale: Scale | null = null;
  private from: Scale | null = null;
  private runs: Animation[] = [];

  /** It is drawn on a scale. Says which one the eye still has, where it has to go there from it. */
  takes(scale: Scale, atOnce: boolean): Scale | null {
    const was = this.scale;
    if (atOnce || !was) this.stop();
    if (was && same(was, scale)) return null;
    this.scale = scale;
    if (atOnce || !was) return null;
    const eye = this.eye(was);
    this.stop();
    this.from = eye;
    return eye;
  }

  /** All that lies on it goes along: `data-lies` is where, one place that it keeps to, or the two that it reaches from and to. */
  turns(eye: Scale, nodes: Iterable<HTMLElement>, way: 1 | -1): void {
    const { scale } = this;
    if (!scale) return;
    for (const node of nodes) {
      const [from, to] = node.dataset.lies!.split(' ').map(Number) as [number, number?];
      const box = to === undefined ? { x: from, width: 0 } : { x: from, width: to - from };
      const drawn: Ends = [from, to ?? from];
      const frames = onClock([placeOn(eye, scale, drawn[0]), placeOn(eye, scale, drawn[1])], drawn);
      this.runs.push(node.animate(frames.map((at) => looks(drawn, at, box, way)), { duration: TURNS, easing: LINEAR }));
    }
  }

  private eye(to: Scale): Scale {
    const { from, runs } = this;
    if (!from || !runs[0]) return to;
    const at = Math.min(CLOCK.length - 1, Number(runs[0].currentTime ?? 0) / FRAME);
    const part = between(CLOCK[Math.floor(at)]!, CLOCK[Math.ceil(at)]!, at % 1);
    return { zero: between(from.zero, to.zero, part), per: between(from.per, to.per, part) };
  }

  private stop(): void {
    for (const run of this.runs) run.cancel();
    this.runs = [];
    this.from = null;
  }
}
