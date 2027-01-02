/**
 * Deputy's stone on its way, in a browser: from the button that was pressed to the title of the panel, and back. What is seen is
 * a likeness of it over everything, out of reach. The button keeps its own all the while, and the panel's is seen once it has
 * come. The panel waits for none of it.
 */
import { pressed } from '../pressed';
import { lasts, LEAVING } from './smooth';
import { clearOf, flight, flown, flownAt, resting, type Flight, type Flying, type Spot } from './stoneWay';

const HOME = '[data-stone="home"]';
const HERE = '[data-stone="here"]';
/** The name of the panel, beside its stone. */
const NAME = 'h1, h2, [role="heading"]';
/** How long the name takes to come once the stone is clear of its letters. */
const NAMED = 120;
/** Over a panel and what dims the page behind it. */
const OVER = '60';
/** A finger that takes the sheet while the stone is on its way: it is in its place in this time. */
const GIVES = 100;

const drawn = (node: Element) => node.querySelector('svg')!;
const spotOf = (node: Element): Spot => {
  const { x, y, width, height } = drawn(node).getBoundingClientRect();
  return { x: x + width / 2, y: y + height / 2, w: width };
};
const inWindow = (node: Element) => {
  const { x, y, w } = spotOf(node);
  return w > 0 && x > 0 && y > 0 && x < window.innerWidth && y < window.innerHeight;
};
/** The one that was pressed, or the nearest to there. */
function homeOf(to: Spot | null): Element | null {
  const all = [...document.querySelectorAll(HOME)].filter(inWindow);
  const node = pressed.node();
  const far = (one: Element) => (to ? Math.hypot(spotOf(one).x - to.x, spotOf(one).y - to.y) : 0);
  return all.find((one) => node instanceof Element && node.contains(one)) ?? all.sort((a, b) => far(a) - far(b))[0] ?? null;
}

interface Run {
  of: Flight;
  likeness: HTMLElement;
  playing: Animation[];
}

export class StoneGoing {
  private run: Run | null = null;
  /** Where it went out from, which is where it goes back to. */
  private home: Element | null = null;
  /** The panel's own, as the page lets go of the panel. */
  private here: HTMLElement | null = null;

  /** Where it is seen now, and how fast it goes. */
  stands(): Flying | null {
    this.here = document.querySelector<HTMLElement>(HERE);
    if (this.run) return flownAt(this.run.of, Number(this.run.playing[0]?.currentTime ?? 0));
    return this.here && inWindow(this.here) ? resting(spotOf(this.here)) : null;
  }

  /** The panel has been drawn and hasn't started to move. */
  comes(from: Flying | null, phone: boolean): void {
    const here = document.querySelector(HERE);
    const goes = this.run ? from : null;
    if (!goes || !this.home?.isConnected) this.home = here && homeOf(spotOf(here));
    this.ends();
    if (!here || !this.home) return;
    const sheet = here.closest('[role="dialog"]');
    const tall = phone && sheet ? window.innerHeight - sheet.getBoundingClientRect().top : 0;
    this.goes(flight(goes ?? resting(spotOf(this.home)), spotOf(here), 'out', phone, tall), here);
    const { run } = this;
    if (!run) return;
    run.playing.push(here.animate([{ opacity: 0 }, { opacity: 0 }], { duration: Number(run.playing[0]!.effect!.getComputedTiming().duration) }));
    this.names(here);
    if (phone) window.addEventListener('pointerdown', this.gives, true);
  }

  /** A stone that comes from the far side of its name would pass over the letters: they come after it. */
  private names(here: Element): void {
    const { run } = this;
    const name = here.closest('[data-over="deputy"]')?.querySelector(NAME);
    if (!run || !name) return;
    const { x, y, width, height } = name.getBoundingClientRect();
    const way = flown(run.of);
    const clear = clearOf(way, { from: x, to: x + width, top: y, foot: y + height });
    if (clear) run.playing.push(name.animate([{ opacity: 0 }, { opacity: 1 }], { delay: (lasts(way.length) * clear) / way.length, duration: NAMED, easing: 'linear', fill: 'backwards' }));
  }

  /** The panel has been let go of, and leaves by itself. */
  returns(from: Flying | null, phone: boolean): void {
    this.ends();
    // What leaves isn't found again.
    if (this.here) delete this.here.dataset.stone;
    if (!this.home?.isConnected || !inWindow(this.home)) this.home = homeOf(null);
    if (!from || !this.home) return;
    this.goes(flight(from, spotOf(this.home), 'back', phone), this.home);
    // There is only one: the panel leaves without it.
    if (this.here) this.here.style.visibility = 'hidden';
  }

  readonly ends = (): void => {
    const { run } = this;
    if (!run) return;
    this.run = null;
    window.removeEventListener('pointerdown', this.gives, true);
    window.removeEventListener('resize', this.ends);
    for (const one of run.playing) {
      one.onfinish = null;
      one.cancel();
    }
    run.likeness.remove();
  };

  private goes(of: Flight, end: Element): void {
    const { w } = of.to;
    const likeness = document.createElement('div');
    likeness.setAttribute(LEAVING, '');
    likeness.setAttribute('aria-hidden', 'true');
    likeness.inert = true;
    const stone = drawn(end).cloneNode(true) as SVGElement;
    const { height } = drawn(end).getBoundingClientRect();
    Object.assign(likeness.style, { position: 'fixed', inset: '0 auto auto 0', width: `${w}px`, height: `${height}px`, pointerEvents: 'none', zIndex: OVER });
    Object.assign(stone.style, { display: 'block', width: '100%', height: '100%' });
    likeness.append(stone);
    document.body.append(likeness);
    const frames = flown(of);
    const clock = likeness.animate(
      frames.map((at) => ({ transform: `translate(${(at.x - w / 2).toFixed(2)}px, ${(at.y - height / 2).toFixed(2)}px) scale(${(at.w / w).toFixed(4)})` })),
      { duration: lasts(frames.length), easing: 'linear', fill: 'both' },
    );
    clock.onfinish = this.ends;
    this.run = { of, likeness, playing: [clock] };
    window.addEventListener('resize', this.ends);
  }

  /** A finger has the sheet, so the stone is where the sheet is: what is on its way gives way to it. */
  private readonly gives = (e: Event): void => {
    const { run } = this;
    const here = document.querySelector(HERE);
    if (!run || !here?.closest('[role="dialog"]')?.contains(e.target as Node)) return;
    window.removeEventListener('pointerdown', this.gives, true);
    const [, hides] = run.playing;
    hides?.cancel();
    run.playing.splice(1, 1, here.animate([{ opacity: 0 }, { opacity: 1 }], { duration: GIVES, easing: 'linear' }), run.likeness.animate([{ opacity: 1 }, { opacity: 0 }], { duration: GIVES, easing: 'linear', fill: 'both' }));
    run.playing[2]!.onfinish = this.ends;
  };
}
