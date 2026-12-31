/**
 * A bar in the hand, and bars on their way to other days. The drawing is by whole days and is React's; what lies between two
 * days is put over it here, on the bar's own element, so that a movement of the hand draws nothing again. Held, a bar stands
 * off the paper and leaves the outline of its new days there; what hangs on it follows a step at a time along the links, and
 * go-live after all of it. The browser moves each by itself once it is told the whole way. Every movement can be interrupted:
 * the next one starts from where the eye has the bar, with the speed it has there. Only what is in sight moves; the rest
 * stands at its new place.
 */
import { framesOf, lasts, type Going } from '../kit/frame/smooth';
import { Bubble } from './bubble';
import { afterAll, along, DIMS, FRAME, later, LIFT, SPRINGS, TIES, wayTo, WORDS, type Spring } from './carry';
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
const same = ({ marks: a }: Drawn, { marks: b }: Drawn) => a.from === b.from && a.to === b.to;

/** How high a bar is, and how wide a milestone's square before it is stood on its corner. */
const BAR = 10;
const STONE = 9;

/** A bar's two ends as an element that is drawn at `drawn` has to stand for the eye to have them at `eye`. */
const looks = (drawn: Ends, eye: Ends, box: { x: number; width: number }, way: 1 | -1) => {
  const { scale, shift } = over(drawn, eye, box);
  return { translate: `${(way * shift).toFixed(2)}px`, scale: `${scale.toFixed(4)} 1` };
};

/** What the drawing has become, before the page is painted with it. */
export interface Commit {
  drawn: ReadonlyMap<string, Drawn>;
  /** The rows in their order, which are the drawing's own children, and those that are in sight. */
  order: readonly string[];
  seen: readonly [first: number, last: number];
  /** What was changed: some days, or how all of them are read. On another scale every bar simply stands. */
  as: 'days' | 'reading' | 'scale';
  /** Something is being moved, by the hand or with the keyboard, and whether its own words say so. */
  moving: boolean;
  speaks: boolean;
  /** Along the links from what is moved. */
  steps: ReadonlyMap<string, number>;
  live: string | null;
  rtl: boolean;
  /** Everything stands at its end at once. */
  still: boolean;
}

interface Way {
  frames: Ends[];
  /** What plays it: the bar's first. */
  runs: Animation[];
  /** How long it takes, in milliseconds. */
  lasts: number;
}

/** A bar off the paper: what it leaves there, and how high it is, 0 to 1. */
interface Lifted {
  bar: HTMLElement;
  mark: Element;
  shadow: HTMLElement;
  outline: HTMLElement;
  ways: number[];
  runs: Animation[];
  /** The outline's own way from day to day. */
  snaps: { frames: Ends[]; run: Animation } | null;
  at: Ends;
}

const msOf = (run: Animation | undefined): number => Number(run?.currentTime ?? 0);
const LINEAR = 'linear';

export class Hand {
  private drawn: ReadonlyMap<string, Drawn> = new Map();
  private order: readonly string[] = [];
  private index = new Map<string, number>();
  private way: 1 | -1 = 1;
  private still = false;
  private held: { id: string; ends: Ends } | null = null;
  /** What is held is being moved, so its day is in the bubble. While a link is drawn from it, it isn't: any row may be the next. */
  private moves = false;
  /** Let go, and on its way to the day it was put on, or back to its own. */
  private gone: { id: string; ends: Ends } | null = null;
  private readonly going = new Map<string, Way>();
  /** The words that are out of sight while their bars move, and those that come or go. */
  private readonly hushed = new Set<string>();
  private readonly fades = new Map<string, { run: Animation; at: (ms: number) => number }>();
  private readonly lifted = new Map<string, Lifted>();
  /** What hangs on the bar in the hand, while the rest steps back. */
  private hung: HTMLElement[] = [];
  private calm: ReturnType<typeof setTimeout> | undefined;
  /** The links that are seen, and the layer they are in as it goes. */
  private readonly tied = new Set<string>();
  private unties: Animation | null = null;
  private view = { top: 0, height: 0 };

  readonly bubble = new Bubble();

  constructor(
    private readonly area: () => HTMLElement | null,
    /** What the page gives it, as it stands now. */
    readonly page: {
      /** How many steps along the links everything is that hangs on a task, itself and its phases among them. */
      stepsOf: (id: string) => ReadonlyMap<string, number>;
      /** The links have gone. */
      untied: () => void;
      /** What is lifted leaves an outline and a shadow on the paper, and whether what doesn't hang on it steps back. */
      look: { outline: string; shadow: string; dims: boolean };
    },
  ) {}

  /** Follows how much of the drawing is in sight, and says when that is half a screen from where it was. */
  watch(scroller: HTMLElement, moved: () => void): () => void {
    let from = scroller.scrollTop;
    const scrolls = () => {
      const { height } = this.view;
      const top = scroller.scrollTop;
      this.view = { top, height };
      if (Math.abs(top - from) <= height / 2) return;
      from = top;
      moved();
    };
    const sized = new ResizeObserver(() => {
      this.view = { top: scroller.scrollTop, height: scroller.clientHeight };
    });
    sized.observe(scroller);
    scroller.addEventListener('scroll', scrolls, { passive: true });
    return () => {
      sized.disconnect();
      scroller.removeEventListener('scroll', scrolls);
    };
  }

  /** The rows in sight, and those within so many screens of them. All of them where nobody knows. */
  rows(height: number, before: number, screens = 0): readonly [first: number, last: number] {
    const { top, height: tall } = this.view;
    if (!tall) return [0, Infinity];
    const beside = tall * screens;
    return [Math.floor((top - before - beside) / height) - 1, Math.ceil((top - before + tall + beside) / height)];
  }

  /** Where the eye has a bar. */
  at(id: string): Ends | null {
    if (this.held?.id === id) return this.held.ends;
    const way = this.going.get(id);
    return way ? along(way.frames, msOf(way.runs[0])) : (this.drawn.get(id)?.marks.grip ?? null);
  }

  hold(id: string, ends: Ends): void {
    if (this.held?.id !== id) {
      this.stop(id);
      this.held = { id, ends };
      this.lift(id);
      this.bears(id);
    }
    this.held = { id, ends };
    this.put(id, ends);
  }

  /** It goes from here to wherever it is drawn next. */
  letGo(): void {
    const { held } = this;
    if (!held) return;
    this.gone = held;
    this.held = null;
    this.moves = false;
    this.lay(held.id);
    this.stepForward();
    this.untie();
  }

  /** The drawing has changed, and the page hasn't been painted yet. */
  commit({ drawn, order, seen: [first, last], as, moving, speaks, steps, live, rtl, still }: Commit): void {
    const { drawn: was, gone, held } = this;
    this.drawn = drawn;
    this.way = rtl ? -1 : 1;
    this.still = still;
    if (order !== this.order) {
      this.order = order;
      this.index = new Map(order.map((id, i) => [id, i]));
    }
    this.gone = null;
    const seen = new Set([...order.slice(Math.max(0, first), last + 1), ...(held ? [held.id] : []), ...(gone ? [gone.id] : [])]);
    for (const id of [...this.going.keys()]) if (as === 'scale' || !seen.has(id)) this.stop(id);
    const goLive = afterAll(steps.values());
    const set = new Map<string, Way>();
    for (const id of seen) {
      const [now, before] = [drawn.get(id), was.get(id)];
      const mine = gone?.id === id;
      if (!now || !before || (before === now && !mine)) continue;
      if (held?.id === id) {
        this.put(id, held.ends);
        this.snap(id);
        if (this.hushed.has(id)) this.quiet(id);
        continue;
      }
      const goal = now.marks.grip;
      const on = mine ? undefined : this.going.get(id);
      // The server has the same days: what is on its way goes on.
      if (on && as === 'days' && near(on.frames.at(-1)!, goal) && same(before, now)) continue;
      const path = on ? { frames: on.frames, ms: msOf(on.runs[0]) } : { frames: [mine ? gone!.ends : before.marks.grip], ms: 0 };
      this.stop(id);
      if (mine) this.put(id, null);
      if (as === 'scale' || still || (!on && near(path.frames[0]!, goal))) continue;
      const step = steps.get(id) ?? 0;
      const [spring, waits]: [Spring, number] = mine
        ? [SPRINGS.lands, 0]
        : as === 'reading'
          ? [id === live ? SPRINGS.readsLive : SPRINGS.reads, 0]
          : id === live
            ? [SPRINGS.live, step ? goLive : 0]
            : [SPRINGS.follows, later(step)];
      const says = mine || (moving && speaks && step === 0);
      const way = this.go(id, wayTo(path, goal, spring, waits), says || !this.hushed.has(id));
      if (!way) continue;
      set.set(id, way);
      if (!says) this.hush(id, as === 'reading');
    }
    if (held && moving && speaks === this.moves) {
      if (speaks) {
        this.moves = false;
        this.speak(held.id, 0);
        this.stepForward();
        this.untie();
      } else this.bears(held.id);
    }
    this.tie(set);
    if (moving) return;
    for (const id of [...this.hushed]) {
      const way = gone?.id === id ? undefined : this.going.get(id);
      this.speak(id, way ? way.lasts - msOf(way.runs[0]) : 0);
    }
  }

  /* ---- what hangs on it ---- */

  /** It is moved, and takes along what hangs on it. */
  private bears(id: string): void {
    this.moves = true;
    this.hush(id);
    this.stepBack(id);
  }

  private stepBack(id: string): void {
    const area = this.area();
    if (!area || !this.page.look.dims) return;
    this.calms();
    this.hung = [...this.page.stepsOf(id).keys()].flatMap((one) => (this.index.has(one) ? (this.row(one) ?? []) : []));
    for (const row of this.hung) row.dataset.hangs = '';
    area.dataset.dims = 'on';
  }

  private stepForward(): void {
    const area = this.area();
    if (!area?.dataset.dims) return;
    // With less motion nothing fades, and there is nothing to wait for.
    if (this.still) return this.calms();
    area.dataset.dims = 'off';
    this.calm = setTimeout(() => this.calms(), DIMS);
  }

  private calms(): void {
    clearTimeout(this.calm);
    for (const row of this.hung) delete row.dataset.hangs;
    this.hung = [];
    delete this.area()?.dataset.dims;
  }

  private untie(): void {
    const layer = this.area()?.querySelector('[data-ties]');
    const gone = () => {
      this.unties = null;
      this.tied.clear();
      this.page.untied();
    };
    if (this.still || !layer) return gone();
    this.unties = layer.animate([{ opacity: TIES.strength }, { opacity: 0 }], { delay: TIES.stays, duration: TIES.goes, easing: LINEAR, fill: 'forwards' });
    this.unties.onfinish = gone;
  }

  /** The links are seen a step after the other, and go along with the bars they come down on. */
  private tie(ways: ReadonlyMap<string, Way>): void {
    if (this.moves && this.unties) {
      this.unties.cancel();
      this.unties = null;
      this.tied.clear();
    }
    for (const tie of this.area()?.querySelectorAll<HTMLElement>('[data-tie]') ?? []) {
      if (!this.tied.has(tie.dataset.tie!)) {
        this.tied.add(tie.dataset.tie!);
        if (!this.still) tie.animate([{ opacity: 0 }, { opacity: 1 }], { delay: TIES.waits + Number(tie.dataset.step) * TIES.apart, duration: TIES.comes, easing: LINEAR, fill: 'backwards' });
      }
      const way = ways.get(tie.dataset.to!);
      if (!way) continue;
      const end = tie.dataset.end === 'to' ? 1 : 0;
      const goal = way.frames.at(-1)!;
      way.runs.push(tie.animate(way.frames.map((at) => ({ translate: `${(this.way * (at[end] - goal[end])).toFixed(2)}px` })), { duration: way.lasts, easing: LINEAR }));
    }
  }

  private row(id: string): HTMLElement | null {
    const area = this.area();
    const at = area?.querySelector('[data-line]')?.parentElement?.children[this.index.get(id) ?? -1] as HTMLElement | undefined;
    return at?.dataset.line === id ? at : (area?.querySelector<HTMLElement>(`[data-line="${CSS.escape(id)}"]`) ?? null);
  }

  private parts(id: string): { bar: HTMLElement | null; words: HTMLElement | null } {
    const days = this.row(id)?.lastElementChild;
    const of = (what: string) => [...(days?.children ?? [])].find((node): node is HTMLElement => (node as HTMLElement).dataset.hand === what) ?? null;
    return { bar: of('bar'), words: of('words') };
  }

  /** What the bar and the words at its end are given so that the eye has them at `eye`. */
  private look(id: string, eye: Ends): { bar: { translate: string; scale: string }; words: { translate: string } } {
    const { marks, words } = this.drawn.get(id)!;
    const end = words?.at === 'end' ? 0 : 1;
    return { bar: looks(marks.grip, eye, boxOf(marks), this.way), words: { translate: `${(this.way * (eye[end] - marks.grip[end])).toFixed(2)}px` } };
  }

  private put(id: string, eye: Ends | null): void {
    const { bar, words } = this.parts(id);
    const look = eye && this.look(id, eye);
    if (bar) Object.assign(bar.style, look?.bar ?? { translate: '', scale: '' });
    if (words) Object.assign(words.style, look?.words ?? { translate: '' });
  }

  /** `read`: its words are seen, and go along. Those that nobody sees stay where they will be read. */
  private go(id: string, frames: Ends[], read: boolean): Way | null {
    const { bar, words } = this.parts(id);
    if (!bar) return null;
    const all = frames.map((eye) => this.look(id, eye));
    const timing = { duration: lasts(frames.length), easing: LINEAR };
    const runs = [bar.animate(all.map((look) => look.bar), timing), ...(read && words ? [words.animate(all.map((look) => look.words), timing)] : [])];
    const way: Way = { frames, runs, lasts: timing.duration };
    this.going.set(id, way);
    runs[0]!.onfinish = () => {
      if (this.going.get(id) === way) this.going.delete(id);
    };
    return way;
  }

  private stop(id: string): void {
    for (const run of this.going.get(id)?.runs ?? []) run.cancel();
    this.going.delete(id);
  }

  /* ---- the words of what moves ---- */

  /** How much of them is seen now. */
  private strength(id: string): number {
    const fade = this.fades.get(id);
    return fade && fade.run.playState !== 'finished' ? fade.at(msOf(fade.run)) : this.hushed.has(id) ? 0 : 1;
  }

  private fade(id: string, words: HTMLElement, points: readonly (readonly [ms: number, strength: number])[]): void {
    const long = points.at(-1)![0];
    const run = words.animate(points.map(([ms, opacity]) => ({ opacity, offset: ms / long })), { duration: long, easing: LINEAR });
    const at = (ms: number) => {
      const i = Math.max(1, points.findIndex(([end]) => end >= ms));
      const [[from, a], [to, b]] = [points[i - 1]!, points[i]!];
      return a + (b - a) * Math.min(1, Math.max(0, (ms - from) / Math.max(1, to - from)));
    };
    this.fades.set(id, { run, at });
  }

  private settle(id: string): number {
    const from = this.strength(id);
    this.fades.get(id)?.run.cancel();
    this.fades.delete(id);
    return from;
  }

  /** Its words go; at `once` where they already say something else. */
  private hush(id: string, once = false): void {
    if (this.hushed.has(id)) return void this.quiet(id);
    const from = once ? 0 : this.settle(id);
    if (once) this.settle(id);
    this.hushed.add(id);
    const words = this.quiet(id);
    if (words && from > 0 && !this.still) this.fade(id, words, [[0, from], [WORDS.goes, 0]]);
  }

  /** What draws the words may be another element by now. */
  private quiet(id: string): HTMLElement | null {
    const { words } = this.parts(id);
    if (words) words.style.opacity = '0';
    return words;
  }

  /** They are written again once their bar stands, so many milliseconds from now. */
  private speak(id: string, waits: number): void {
    if (!this.hushed.has(id)) return;
    const from = this.settle(id);
    this.hushed.delete(id);
    const { words } = this.parts(id);
    if (!words) return;
    words.style.opacity = '';
    if (this.still || !waits) return;
    const gone = WORDS.goes * from;
    this.fade(id, words, [[0, from], [gone, 0], [Math.max(gone, waits), 0], [Math.max(gone, waits) + WORDS.comes, 1]]);
  }

  /* ---- off the paper ---- */

  private lift(id: string): void {
    const { bar } = this.parts(id);
    const mark = bar?.querySelector('svg');
    if (!bar || !mark) return;
    const had = this.lifted.get(id);
    const was = had?.bar === bar ? had : undefined;
    const up = was ? this.height(was) : { way: 0, speed: 0 };
    const [shadow, outline] = was ? [was.shadow, was.outline] : (['shadow', 'outline'] as const).map((what) => {
      const node = document.createElement('div');
      node.setAttribute('aria-hidden', 'true');
      node.dataset.lift = what;
      Object.assign(node.style, { position: 'absolute', pointerEvents: 'none', boxSizing: 'border-box' });
      return node;
    });
    for (const run of was?.runs ?? []) run.cancel();
    if (!was) {
      bar.prepend(shadow!);
      bar.before(outline!);
    }
    const one: Lifted = { bar, mark, shadow: shadow!, outline: outline!, ways: [], runs: [], snaps: was?.snaps ?? null, at: this.drawn.get(id)!.marks.grip };
    this.lifted.set(id, one);
    this.dress(id, one);
    this.rises(one, up, 1, SPRINGS.lift);
  }

  private lay(id: string): void {
    const one = this.lifted.get(id);
    if (!one) return;
    this.rises(one, this.height(one), 0, SPRINGS.lay);
    const end = () => {
      if (this.lifted.get(id) !== one) return;
      this.lifted.delete(id);
      one.shadow.remove();
      one.outline.remove();
      one.snaps?.run.cancel();
    };
    if (one.runs[0]) one.runs[0].onfinish = end;
    else end();
  }

  private readonly height = ({ ways, runs }: Lifted): Going => {
    const at = (ms: number) => along(ways.map((way) => [way, way] as const), ms)[0];
    const ms = msOf(runs[0]);
    return { way: at(ms), speed: ((at(ms + FRAME) - at(ms)) * 1000) / FRAME };
  };

  private rises(one: Lifted, from: Going, to: 0 | 1, { soon, damping }: Spring): void {
    const ways = this.still ? [to] : framesOf(from, to, soon, damping);
    const stand = (up: number) => ({ mark: { translate: `0px ${(-LIFT * up).toFixed(2)}px` }, ground: { opacity: Math.min(1, Math.max(0, up)).toFixed(3) } });
    for (const run of one.runs) run.cancel();
    one.ways = ways;
    const end = stand(to);
    Object.assign((one.mark as SVGElement).style, to ? end.mark : { translate: '' });
    for (const node of [one.shadow, one.outline]) node.style.opacity = end.ground.opacity;
    const timing = { duration: lasts(ways.length), easing: LINEAR };
    one.runs = this.still ? [] : [one.mark.animate(ways.map((up) => stand(up).mark), timing), ...[one.shadow, one.outline].map((node) => node.animate(ways.map((up) => stand(up).ground), timing))];
  }

  /** The shadow is as long as its bar, and the outline has the days that the bar would take. */
  private dress(id: string, one: Lifted): void {
    const { marks } = this.drawn.get(id)!;
    const [from, to] = marks.grip;
    const { x } = boxOf(marks);
    const middle = marks.ends.y;
    const long = Math.max(to - from, 2);
    const { stone } = marks.ends;
    Object.assign(one.shadow.style, { inset: `${middle + 2}px auto auto ${from - x + 3}px`, width: `${long}px`, height: `${BAR}px`, borderRadius: `${BAR / 2}px`, background: this.page.look.shadow, filter: 'blur(4px)' });
    // A milestone is a square stood on its corner.
    const [width, high] = stone ? [STONE, STONE] : [long, BAR];
    Object.assign(one.outline.style, { top: `${middle - high / 2}px`, insetInlineStart: `${stone ? (from + to - STONE) / 2 : from}px`, width: `${width}px`, height: `${high}px`, borderRadius: stone ? '2px' : `${BAR / 2}px`, rotate: stone ? '45deg' : '', boxShadow: `inset 0 0 0 1px ${this.page.look.outline}` });
  }

  /** The hand has come to another day, and the outline goes there whole. */
  private snap(id: string): void {
    const one = this.lifted.get(id);
    if (!one) return;
    const goal = this.drawn.get(id)!.marks.grip;
    const on = one.snaps;
    if (near(goal, one.at)) return this.dress(id, one);
    const path = on && on.run.playState !== 'finished' ? { frames: on.frames, ms: msOf(on.run) } : { frames: [one.at], ms: 0 };
    on?.run.cancel();
    one.snaps = null;
    one.at = goal;
    this.dress(id, one);
    if (this.still) return;
    const frames = wayTo(path, goal, SPRINGS.snap);
    const box = { x: goal[0], width: Math.max(goal[1] - goal[0], 2) };
    const run = one.outline.animate(frames.map((eye) => looks(goal, eye, box, this.way)), { duration: lasts(frames.length), easing: LINEAR });
    one.snaps = { frames, run };
  }
}
