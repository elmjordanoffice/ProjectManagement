/**
 * What opens, on its way in and out, in a browser. The browser moves it by itself once it is told the whole way, so a busy page
 * doesn't hold it up. And it goes on being seen after the page has let go of it: React takes it away at once, with everything
 * that listened, and what it took away is shown again, out of reach, until it has left. So whoever opened it has nothing to do.
 */
import { movement } from '@almodeer/tokens';
import { answers, countOf, framesOf, isMeant, isUnseen, lasts, LEAVING, moves, springAt, strengthAt, type Asked, type Going, type Growth } from './smooth';

/** Under a sheet's own foot, so its shadow leaves the window with it. */
const SHADOW = 24;

/** Only it was let go of, and not a part of the page that it stood in: nothing else is held by what went. */
function alone(top: Element, box: Element): boolean {
  if (top === box) return true;
  let node: Element | null = box.closest('[data-layer]') ?? box;
  while (node && node !== top) node = node.parentElement?.childElementCount === 1 ? node.parentElement : null;
  return node === top;
}

/** The box in it is seen where that stood, at the size it had, and takes no room from what is still there. */
function keeps(node: HTMLElement, box: Element, { x, y, width, height }: DOMRect): void {
  Object.assign(node.style, { position: 'absolute', boxSizing: 'border-box', inset: '0 auto auto 0', width: `${width}px`, height: `${height}px`, maxWidth: 'none' });
  const at = box.getBoundingClientRect();
  node.style.translate = `${x - at.x}px ${y - at.y}px`;
}

/** How a finger left it: how far down it was pulled, in points, and how fast it went, in points a millisecond. */
export interface Thrown {
  y: number;
  speed: number;
}

export interface Enters {
  how: Growth;
  box: HTMLElement;
  /** What dims the page behind it. */
  dims: HTMLElement | null;
  /** Of two that open in one place, the second takes over from the first. */
  place: string;
  from: { x: number; y: number };
  /** How much of the window a sheet stands on; none where that is as much as it takes. */
  tall: number;
  still: boolean;
  /** The press that opened it. */
  asked: Asked | null;
}

interface Run {
  from: Going;
  strength: number;
  to: 0 | 1;
  soon: number;
  clock: Animation | null;
}

function refuse(e: Event): void {
  e.preventDefault();
  e.stopPropagation();
}

/** What stands in each place, or is just leaving it. */
const places = new Map<string, Moving>();

/** The words that open over it, or that it had: they pass into one another while the box keeps its place. */
const pass = (node: Element, to: 0 | 1) => node.animate([{ opacity: 1 - to }, { opacity: to }], { duration: movement.quick, easing: 'linear', fill: 'both' });

export class Moving {
  private o: Enters | null = null;
  /** The height of a sheet that is as tall as what is in it, when it opened. */
  private high = 0;
  private layers: Element[] = [];
  private run: Run | null = null;
  private playing: Animation[] = [];
  /** What it stood in when it opened, the nearest first. */
  private above: Element[] = [];
  private readonly scrolled = new Map<Element, { x: number; y: number }>();
  /** Where it was when the page let go of it. */
  private ended: { going: Going; strength: number } | null = null;
  private thrown: Thrown = { y: 0, speed: 0 };
  /** What the page let go of, while it is still seen. */
  private seen: Element | null = null;
  /** Where a message stood in the window: those beside it go to their own places without waiting for it. */
  private stood: DOMRect | null = null;
  /** Another took its place. While nothing has been drawn since, what was in this one passes into what is in that one. */
  private after: { at: 'once' | 'later'; tall: number } | null = null;
  /** When what is in it was first on the screen. */
  private drawn: number | null = null;
  /** How often the keyboard was moved in it. It moves it once itself; after that somebody who knows it by heart is ahead of the page. */
  private moved = 0;

  readonly wasDrawn = (): number | null => this.drawn;

  /** The glass, the words and the rim of the pane that moves. */
  readonly holds = (layers: Element[]): void => {
    this.layers = layers;
  };

  enter(o: Enters): void {
    // It was only hidden for a moment, and nothing of it went.
    if (this.ended && this.o?.box === o.box && !this.seen) {
      this.ended = null;
      return;
    }
    this.o = o.how === 'sheet' && !o.tall ? { ...o, tall: window.innerHeight - o.box.getBoundingClientRect().top } : o;
    this.high = this.o === o ? 0 : o.box.offsetHeight;
    this.above = [];
    for (let node = o.box.parentElement; node; node = node.parentElement) this.above.push(node);
    o.box.addEventListener('scroll', this.scrolls, { capture: true, passive: true });
    for (const part of [o.box, o.dims]) part?.addEventListener('click', this.presses as EventListener, { capture: true });
    o.box.addEventListener('keydown', this.keys, { capture: true });
    o.box.addEventListener('focusin', this.comes);
    this.draws();
    const before = places.get(o.place);
    places.set(o.place, this);
    const now = before && before !== this ? before.handsOver(this.o) : null;
    if (now?.going.way === 1) {
      this.run = { from: now.going, strength: 1, to: 1, soon: 1, clock: null };
      // Only what is in it changes.
      this.playing = [this.layers[1]].flatMap((words) => (words ? [pass(words, 1)] : []));
      this.whenDone(() => this.stop());
      return;
    }
    this.goes(1, now?.going ?? { way: 0, speed: 0 }, now?.strength ?? 0);
  }

  /** The page lets go of it. Said while it still stands there. */
  leave(thrown: Thrown | null): void {
    this.ended = this.now();
    if (this.high && this.o) this.o = { ...this.o, tall: this.o.tall + this.o.box.offsetHeight - this.high };
    this.stood = this.o?.how === 'message' ? this.o.box.getBoundingClientRect() : null;
    this.thrown = thrown ?? { y: 0, speed: 0 };
    // Everything that was taken away with it is gone by then, and nothing has been drawn without it.
    queueMicrotask(() => this.out());
  }

  private now(): { going: Going; strength: number } {
    const { run, o } = this;
    if (!run || !o) return { going: { way: 0, speed: 0 }, strength: 0 };
    if (!run.clock) return { going: { way: run.to, speed: 0 }, strength: run.to };
    const t = Number(run.clock.currentTime ?? 0);
    if (o.still) {
      const part = Math.min(1, t / movement.reducedFade);
      return { going: { way: run.to, speed: 0 }, strength: run.strength + (run.to - run.strength) * part };
    }
    if (run.clock.playState === 'finished') return { going: { way: run.to, speed: 0 }, strength: run.to };
    const going = springAt(run.from, run.to, run.soon, t / 1000);
    return { going, strength: strengthAt(o.how, run.to, { way: run.from.way, strength: run.strength }, going.way) };
  }

  /** What takes its place starts where this one is. */
  private handsOver(next: Enters): { going: Going; strength: number } | null {
    const { o } = this;
    if (!o || o.how !== next.how) {
      this.gone();
      return null;
    }
    const at = this.ended && !this.seen ? this.ended : this.now();
    const after = { at: at.going.way === 1 && !this.seen ? 'once' : 'later', tall: next.tall } as const;
    this.after = after;
    requestAnimationFrame(() => {
      if (!this.seen) this.after = { ...after, at: 'later' };
    });
    this.gone();
    // The head of a sheet stays where it is, whichever of the two is the taller.
    const way = Math.min(1, (at.going.way * o.tall) / (next.tall || 1));
    return { going: { way: o.how === 'sheet' ? way : at.going.way, speed: at.going.speed }, strength: at.strength };
  }

  private out(): void {
    const { o, ended: was } = this;
    if (!o || !was || o.box.isConnected) return;
    let top: Element = o.box;
    while (top.parentElement) top = top.parentElement;
    const inPage = this.above.some((node) => node.id === 'root');
    const parent = this.above[this.above.indexOf(top) + 1];
    const home = inPage ? parent : document.body;
    if (!home?.isConnected || (inPage && !alone(top, o.box)) || this.after?.at === 'later') return this.forget();
    this.shows(top, home);
    if (this.after) return this.passes(this.after.tall < o.tall);
    this.goes(0, was.going, was.strength, () => this.gone());
  }

  /** What was let go of is seen again, and can't be pressed, read out or found. */
  private shows(top: Element, home: Element): void {
    this.seen = top;
    top.setAttribute(LEAVING, '');
    top.setAttribute('aria-hidden', 'true');
    (top as HTMLElement).inert = true;
    for (const node of [top, ...top.querySelectorAll('[id], [role], [aria-modal], [aria-live], [data-testid]')]) {
      if (!(node instanceof HTMLElement)) continue;
      for (const name of ['id', 'role', 'aria-modal', 'aria-live', 'data-testid']) node.removeAttribute(name);
    }
    home.append(top);
    if (this.stood && this.o && top instanceof HTMLElement) keeps(top, this.o.box, this.stood);
    for (const [node, { x, y }] of this.scrolled) [node.scrollLeft, node.scrollTop] = [x, y];
  }

  /** The box stays, as the next one's, and only what was in this one goes. A taller one goes whole, or its head would drop at once. */
  private passes(whole: boolean): void {
    this.stop();
    const [ground, words, rim] = this.layers;
    for (const part of [whole ? null : ground, whole ? null : rim, this.o?.dims]) if (part instanceof HTMLElement) part.style.visibility = 'hidden';
    this.playing = (whole ? this.layers : [words]).flatMap((part) => (part ? [pass(part, 0)] : []));
    this.whenDone(() => this.gone());
  }

  private goes(to: 0 | 1, from: Going, strength: number, then?: () => void): void {
    const { o } = this;
    if (!o) return;
    this.stop();
    if (o.still) {
      const fade = { duration: movement.reducedFade, easing: 'linear', fill: 'both' } as const;
      this.playing = [...this.layers, ...(o.dims ? [o.dims] : [])].map((part) => part.animate([{ opacity: strength }, { opacity: to }], fade));
      this.run = { from, strength, to, soon: 1, clock: this.playing[0] ?? null };
      return this.whenDone(() => (then ? then() : this.stop()));
    }
    const sheet = o.how === 'sheet';
    const begins = sheet ? 1 : strength;
    // One that a finger has pulled down has less of the way left.
    const far = sheet ? Math.max(1, o.tall - this.thrown.y + SHADOW) : 0;
    const start = to === 0 && this.thrown.speed > 0 ? { way: from.way, speed: Math.min(from.speed, (-this.thrown.speed * 1000) / far) } : from;
    const soon = moves[o.how][to ? 'opens' : 'closes'];
    const spring = sheet ? answers(soon, far) : soon;
    const { scale } = moves[o.how];
    const stands = (way: number) => (sheet ? `translateY(${((1 - way) * far).toFixed(2)}px)` : `translate(${(o.from.x * (1 - way)).toFixed(2)}px, ${(o.from.y * (1 - way)).toFixed(2)}px) scale(${(scale + (1 - scale) * way).toFixed(4)})`);
    const strong = (way: number) => strengthAt(o.how, to, { way: from.way, strength: begins }, way);
    const all = framesOf(start, to, spring).map((way) => Math.min(1, Math.max(0, way)));
    // Once nothing of it is left to be seen, it has gone.
    const none = to === 0 ? all.findIndex((way) => strong(way) === 0) : -1;
    const ways = none < 0 ? all : all.slice(0, none + 1);
    const timing = { duration: lasts(ways.length), easing: 'linear', fill: 'both' } as const;
    const clock = o.box.animate(ways.map((way) => ({ transform: stands(way) })), timing);
    this.playing = [clock];
    if (!sheet) for (const layer of this.layers) this.playing.push(layer.animate(ways.map((way) => ({ opacity: strong(way) })), timing));
    // A sheet doesn't fade, so what is behind it clears as it goes.
    if (o.dims) this.playing.push(o.dims.animate(ways.map((way) => ({ opacity: sheet ? way : strong(way) })), timing));
    this.run = { from: start, strength: begins, to, soon: spring, clock };
    this.whenDone(() => (then ? then() : this.stop()));
  }

  private whenDone(then: () => void): void {
    const clock = this.playing[0];
    if (!clock) return then();
    clock.onfinish = then;
  }

  /** Nothing of the way is left on it, so it is drawn as anything else on the page. */
  private stop(): void {
    const { run } = this;
    if (run?.clock) this.run = { ...run, clock: null };
    for (const one of this.playing) {
      one.onfinish = null;
      one.cancel();
    }
    this.playing = [];
  }

  private gone(): void {
    if (!this.seen) return;
    this.stop();
    this.seen.remove();
    this.forget();
  }

  private forget(): void {
    this.seen = null;
    this.scrolled.clear();
    for (const [place, one] of places) if (one === this) places.delete(place);
  }

  /**
   * It is on the screen with the first frame after this, and the browser says so as it draws that one. The next can be long in
   * coming on a slow page, and whoever presses meanwhile sees what they press.
   */
  private draws(): void {
    const { o } = this;
    [this.drawn, this.moved] = [null, 0];
    const sees = new ResizeObserver(() => {
      sees.disconnect();
      if (this.o === o) this.drawn ??= performance.now();
    });
    if (o) sees.observe(o.box);
  }

  private readonly comes = (): void => {
    this.moved += 1;
  };

  private readonly presses = (e: MouseEvent): void => {
    // A key's press comes as a click too, and has no count.
    if (this.moved > 1 && e.detail === 0) return;
    if (!isMeant(this.o?.asked ?? null, this.drawn, { x: e.clientX, y: e.clientY, time: e.timeStamp }, countOf(e))) refuse(e);
  };

  private readonly keys = (e: KeyboardEvent): void => {
    // Words can be typed before their field is seen, and Enter after them is meant.
    if (e.key !== 'Enter' && e.key !== ' ') this.moved = 2;
    else if (this.moved < 2 && isUnseen(this.drawn, e.timeStamp)) refuse(e);
  };

  private readonly scrolls = (e: Event): void => {
    const node = e.target;
    if (node instanceof Element && !this.seen) this.scrolled.set(node, { x: node.scrollLeft, y: node.scrollTop });
  };
}
