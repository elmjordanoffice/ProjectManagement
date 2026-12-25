/**
 * The dark place in a phone's tab bar, in a browser. The bar is what it is from the first frame, and every tab can be pressed
 * and read out: over it the place is seen to flow from the tab one was in to the one that was pressed, and what is written
 * turns light where it stands. Pressed again meanwhile, it turns round where it is. A thumb can take it along the bar, too,
 * and the tab it is let go over is the one that is pressed.
 */
import { asItLooked } from '../parts/looked';
import { pieces } from '../tiles/parting';
import { aimAt, drawn, endsAt, litAt, restsAt, TO_TAB, TO_THUMB, waysOf, type Aim, type Ends } from './marker';
import { lasts, LEAVING } from './smooth';

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
interface Stands {
  box: Box;
  /** How it looks: a copy of it. */
  look: HTMLElement;
  on: boolean;
}
export interface Stood {
  tabs: Stands[];
  ends: Ends;
}
/** A tab as it is drawn meanwhile, once for either ground, and where it stood before. */
interface Drawn {
  box: Box;
  from: number;
  quiet: HTMLElement;
  lit: HTMLElement;
  count: HTMLElement | null;
}
interface Run {
  from: Ends;
  aim: Aim;
  clock: Animation;
}

/** A thumb that goes this far along the bar takes the place with it. */
const TAKES = 8;
/** What a browser makes of the same touch comes this soon after, in milliseconds. */
const SAME = 80;
/** A tab that isn't the one by now, in milliseconds, won't be: something keeps the person on their page. */
const KEPT = 600;

const middle = ({ x, w }: Box) => x + w / 2;
const placed = (node: HTMLElement, { x, y, w, h }: Box) => {
  Object.assign(node.style, { position: 'absolute', inset: `${y}px auto auto ${x}px`, width: `${w}px`, height: `${h}px`, minWidth: '0', flex: 'none', opacity: '1', transition: 'none', backgroundColor: 'transparent' });
  return node;
};
/** The same tab, written in another colour. */
function written(tab: HTMLElement, colour: string): HTMLElement {
  const one = tab.cloneNode(true) as HTMLElement;
  for (const node of one.querySelectorAll<HTMLElement | SVGElement>('*')) {
    if (node.closest('[data-count]')) continue;
    if (node instanceof SVGElement) for (const by of ['fill', 'stroke']) if (/^(#|rgb)/.test(node.getAttribute(by) ?? '')) node.setAttribute(by, colour);
    node.style.color = colour;
  }
  return one;
}
const colourOf = (tab: HTMLElement) => getComputedStyle([...tab.querySelectorAll('*')].findLast((node) => !node.childElementCount && node.textContent && !node.closest('[data-count]'))!).color;

export class Flowing {
  private over: HTMLElement | null = null;
  private tabs: Drawn[] = [];
  private marks: HTMLElement[] = [];
  private run: Run | null = null;
  private playing: Animation[] = [];
  private hidden: Animation[] = [];
  private thumb: { id: number; x: number; along: boolean } | null = null;
  /** A tab was pressed for the thumb, and isn't the one yet. */
  private asked: ReturnType<typeof setTimeout> | null = null;
  private letGo = -Infinity;
  /** Not where the bar is only a round, or will be. */
  whole = true;

  constructor(private readonly bar: HTMLElement) {
    bar.addEventListener('pointerdown', this.down);
    bar.addEventListener('pointermove', this.moves);
    bar.addEventListener('pointerup', this.up);
    bar.addEventListener('pointercancel', this.up);
    bar.addEventListener('click', this.clicked, true);
    window.addEventListener('resize', this.ends);
  }

  /** How the bar looks now, before it is drawn otherwise. Null where no tab is the one. */
  stands(): Stood | null {
    if (!this.whole) return null;
    const live = this.live();
    const tabs = live.map((tab): Stands => ({ box: this.boxOf(tab), look: asItLooked(tab), on: tab.hasAttribute('aria-current') }));
    const here = tabs.find((tab) => tab.on);
    if (!here) return null;
    return { tabs, ends: this.now() ?? restsAt(here.box.x, here.box.x + here.box.w) };
  }

  /** Another tab is the one. */
  goes(was: Stood): void {
    this.atOnce();
    const now = this.stands();
    if (!now || now.tabs.length !== was.tabs.length) return this.ends();
    this.thumb = null;
    this.answered();
    this.draws(was, now);
    this.aims(now.tabs.find((tab) => tab.on)!.box, was.ends, TO_TAB);
  }

  /** The bar is as it is. */
  ends = (): void => {
    this.answered();
    this.stop();
    for (const one of this.hidden) one.cancel();
    this.hidden = [];
    this.over?.remove();
    this.over = null;
    this.thumb = null;
  };

  leaves(): void {
    this.ends();
    this.bar.removeEventListener('pointerdown', this.down);
    this.bar.removeEventListener('pointermove', this.moves);
    this.bar.removeEventListener('pointerup', this.up);
    this.bar.removeEventListener('pointercancel', this.up);
    this.bar.removeEventListener('click', this.clicked, true);
    window.removeEventListener('resize', this.ends);
  }

  private live = () => [...this.bar.querySelectorAll<HTMLElement>('a[href]')];
  private row = () => this.live()[0]!.parentElement!.getBoundingClientRect();
  private boxOf(node: Element): Box {
    const row = this.row();
    const { x, y, width: w, height: h } = node.getBoundingClientRect();
    return { x: x - row.x, y: y - row.y, w, h };
  }

  /** The bar's own tabs are at once what they are to be: how they turn isn't seen. */
  private atOnce(): void {
    const live = this.live();
    const had = live.map((tab) => tab.style.transitionProperty);
    for (const tab of live) tab.style.transitionProperty = 'none';
    this.row();
    live.forEach((tab, i) => (tab.style.transitionProperty = had[i]!));
  }

  /** The tabs once more, over the bar's own, which are pressed and read out where they are. */
  private draws(was: Stood, now: Stood): void {
    const live = this.live();
    this.stop();
    for (const one of this.hidden) one.cancel();
    this.over?.remove();
    const over = document.createElement('div');
    over.setAttribute(LEAVING, '');
    over.setAttribute('aria-hidden', 'true');
    over.inert = true;
    Object.assign(over.style, { position: 'absolute', inset: '0', pointerEvents: 'none' });
    live[0]!.parentElement!.append(over);
    this.over = over;
    const lit = [was, now].map(({ tabs }) => tabs.find((tab) => tab.on)!);
    const away = now.tabs.find((tab) => !tab.on)!;
    over.append(lit[1]!.look, away.look);
    const ground = getComputedStyle(lit[1]!.look).backgroundColor;
    const [light, quiet] = [colourOf(lit[1]!.look), colourOf(away.look)];
    this.marks = [0, 1, 2].map((i) => {
      const { h } = lit[1]!.box;
      const mark = document.createElement('div');
      Object.assign(mark.style, { position: 'absolute', inset: '0 auto auto 0', width: `${h}px`, height: `${h}px`, borderRadius: i < 2 ? '50%' : '0', backgroundColor: ground });
      return mark;
    });
    over.replaceChildren(...this.marks);
    this.tabs = now.tabs.map((tab, i): Drawn => {
      const before = was.tabs[i]!;
      const looks = {
        quiet: !tab.on ? tab.look : !before.on ? before.look : written(tab.look, quiet),
        lit: tab.on ? tab.look : before.on ? before.look : written(tab.look, light),
      };
      const both = [looks.quiet, looks.lit].map((look) => {
        // It is no link any more, and nothing finds it.
        for (const name of ['href', 'role', 'aria-label', 'aria-current']) look.removeAttribute(name);
        return placed(look, tab.box);
      });
      const number = looks.quiet.querySelector<HTMLElement>('[data-count]');
      let count: HTMLElement | null = null;
      if (number) {
        // One number for both: it doesn't change with the ground under it.
        count = placed(document.createElement('div'), tab.box);
        count.append(number);
      }
      both[1]!.querySelector('[data-count]')?.remove();
      over.append(...both, ...(count ? [count] : []));
      return { box: tab.box, from: middle(before.box) - middle(tab.box), quiet: both[0]!, lit: both[1]!, count };
    });
    this.hidden = live.map((tab) => tab.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 1, fill: 'forwards' }));
  }

  private aims(to: Box, from: Ends, soon: { ahead: number; behind: number }): void {
    this.stop();
    const aim = aimAt(from, to.x, to.x + to.w, soon);
    const ways = waysOf(from, aim);
    const takes = lasts(ways.length);
    const play = (node: HTMLElement, frames: Keyframe[]) => {
      this.playing.push(node.animate(frames, { duration: takes, easing: 'linear', fill: 'both' }));
    };
    const marks = ways.map((ends) => pieces({ ...drawn(ends, to.y, to.h), opacity: 1 }, to.h));
    this.marks.forEach((mark, i) => play(mark, marks.map((mark) => ({ transform: mark[i]! }))));
    for (const tab of this.tabs) {
      // Where long names need the room, a tab stands a little elsewhere once it is the one.
      const off = ways.map((_, i) => tab.from * (1 - i / (ways.length - 1)) ** 3);
      const lit = ways.map((ends, i) => litAt(ends, middle(tab.box) + off[i]!));
      const goes = off.map((x) => ({ transform: `translateX(${x.toFixed(2)}px)` }));
      play(tab.quiet, goes.map((there, i) => ({ ...there, opacity: 1 - lit[i]! })));
      play(tab.lit, goes.map((there, i) => ({ ...there, opacity: lit[i]! })));
      if (tab.count) play(tab.count, goes);
      tab.from = 0;
    }
    this.run = { from, aim, clock: this.playing[0]! };
    this.run.clock.onfinish = () => this.rests();
  }

  /** It is where it was to go. Under the thumb it waits there. */
  private rests(): void {
    if (!this.thumb?.along && !this.asked) this.ends();
  }

  private answered(): void {
    if (this.asked) clearTimeout(this.asked);
    this.asked = null;
  }

  private now(): Ends | null {
    const { run } = this;
    return run && endsAt(run.from, run.aim, Number(run.clock.currentTime ?? 0) / 1000);
  }

  private stop(): void {
    this.run = null;
    for (const one of this.playing) {
      one.onfinish = null;
      one.cancel();
    }
    this.playing = [];
  }

  private down = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse' || !e.isPrimary) return;
    this.thumb = { id: e.pointerId, x: e.clientX, along: false };
  };

  private moves = (e: PointerEvent): void => {
    const { thumb } = this;
    if (thumb?.id !== e.pointerId || (!thumb.along && Math.abs(e.clientX - thumb.x) < TAKES)) return;
    const now = thumb.along ? null : this.stands();
    if (!thumb.along) {
      if (!now) return;
      this.answered();
      this.draws(now, now);
      thumb.along = true;
    }
    const all = this.tabs.map((tab) => middle(tab.box));
    const at = Math.min(Math.max(...all), Math.max(Math.min(...all), e.clientX - this.row().x));
    const { box } = this.tabs[this.nearest(e.clientX)]!;
    this.aims({ ...box, x: at - box.w / 2 }, now?.ends ?? this.now()!, TO_THUMB);
  };

  private up = (e: PointerEvent): void => {
    const { thumb } = this;
    if (thumb?.id !== e.pointerId) return;
    this.thumb = null;
    if (!thumb.along) return;
    this.letGo = performance.now();
    const live = this.live();
    const here = live.findIndex((tab) => tab.hasAttribute('aria-current'));
    // What the browser took for itself, such as a scroll, leads nowhere.
    const to = e.type === 'pointerup' ? this.nearest(e.clientX) : here;
    this.aims(this.tabs[to]!.box, this.now()!, TO_TAB);
    if (to === here) return;
    this.asked = setTimeout(() => {
      this.asked = null;
      this.aims(this.tabs[here]!.box, this.now()!, TO_TAB);
    }, KEPT);
    live[to]!.click();
  };

  private clicked = (e: MouseEvent): void => {
    if (!e.isTrusted || performance.now() - this.letGo > SAME) return;
    e.preventDefault();
    e.stopPropagation();
  };

  /** The tab under that place in the window. */
  private nearest(x: number): number {
    const off = this.tabs.map((tab) => Math.abs(middle(tab.box) - (x - this.row().x)));
    return off.indexOf(Math.min(...off));
  }
}
