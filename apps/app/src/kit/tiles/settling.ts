/**
 * The foot of a tile on its way from what was asked to what was done, in a browser. The page is what it is from the first
 * frame, and all of it can be pressed: only how it is seen comes after. What stays in the foot moves to its new place, and a
 * question that was asked parts from its button and goes to the face of whoever it was asked of. Undone meanwhile, it turns
 * round where it is.
 */
import { movement } from '@almodeer/tokens';
import { inStep } from '../frame/inStep';
import { folds, framesOf, lasts, LEAVING, springAt, type Going } from '../frame/smooth';
import { asItLooked } from '../parts/looked';
import { painted, Unfolding } from '../parts/unfolding';
import { ASIDE, dropAt, FREE, gently, part, pieces, SAID, SENDS, tickAt, WORDS, type Box } from './parting';

interface Stands {
  node: HTMLElement;
  box: Box;
}
/** Everything of the tile that finds its own way, from the tile's own corner. */
export interface Stood {
  button: Stands | null;
  ticks: Map<string, Stands>;
  /** The parts of the foot, and how strong each is seen. */
  parts: Map<HTMLElement, Box & { strong: number }>;
}
/** A question on its way: from which button, to which ticks. */
interface Sent {
  button: Box;
  ticks: Box[];
  from: Going;
  to: 0 | 1;
  soon: number;
  clock: Animation;
}

/** A drop is made of three of these, and only made smaller. */
const SIDE = 52;
/** What comes with no question on its way: how, how long it takes, and how long after, in milliseconds. What goes takes this long. */
const COMES: [Keyframe[], number, number] = [[{ opacity: 0 }, { opacity: 1 }], 160, 60];
const GOES = 90;

const tileOf = (foot: HTMLElement): HTMLElement => {
  let tile = foot.parentElement!;
  while (!painted(tile) && tile.parentElement) tile = tile.parentElement;
  return tile;
};

/** What stays in the foot and stands elsewhere now: how far from there it was. */
const moved = (was: Stood, now: Stood) =>
  [...now.parts].flatMap(([node, box]) => {
    const from = was.parts.get(node);
    return from && (Math.abs(from.x - box.x) > 0.5 || Math.abs(from.y - box.y) > 0.5) ? [{ node, x: from.x - box.x, y: from.y - box.y }] : [];
  });
const shifted = (x: number, y: number, across: number, down = across): Keyframe => ({ transform: `translate(${(x * (1 - across)).toFixed(2)}px, ${(y * (1 - down)).toFixed(2)}px)` });
/** What stood beside a button and now stands where that was, or goes back from there, would go through the button if both were seen. */
const PAST = 60;
/** So it goes along when the button has left and the tile has made the room below; or at once, and the button comes after it. In milliseconds. */
const ALONG = { gone: [150, 330], back: [0, 120] } as const;
const goneFrom = (was: Stood, now: Stood) => [...was.parts].filter(([node]) => !now.parts.has(node));

/** What has left the page, as it looked, where it stood. */
function laid(over: HTMLElement, { node, box }: Stands): HTMLElement {
  const one = asItLooked(node);
  Object.assign(one.style, { position: 'absolute', inset: '0 auto auto 0', width: `${box.w}px`, height: `${box.h}px`, margin: `${box.y}px 0 0 ${box.x}px`, maxWidth: 'none', transition: 'none' });
  over.append(one);
  return one;
}

export class Settling {
  private readonly page = new Unfolding();
  private playing: Animation[] = [];
  private sent: Sent | null = null;
  private box: HTMLElement | null = null;

  /** Where everything is seen now, before the foot is drawn otherwise. */
  stands(foot: HTMLElement): Stood {
    this.page.changes(foot);
    return this.read(foot);
  }

  /** It has been drawn otherwise. */
  goes(foot: HTMLElement, was: Stood, how: { still: boolean; colour: string; rtl: boolean }): void {
    // What the page has read again changes the foot once more while a question is on its way, which goes on.
    const before = new Set(this.playing);
    if (this.sent && foot.querySelector('[data-go]') === (was.button?.node ?? null)) this.changes(foot, was);
    else this.turns(foot, was, how);
    // The ground of the tile goes with its foot (`unfolding.ts`), so all that is in it goes by the same hand.
    inStep(this.playing.filter((one) => !before.has(one)));
  }

  /** Something comes, goes or moves beside what is on its way already. */
  private changes(foot: HTMLElement, was: Stood): void {
    this.page.changed(foot);
    const now = this.read(foot);
    const ways = framesOf({ way: 0, speed: 0 }, 1, folds.opens);
    for (const { node, x, y } of moved(was, now)) this.plays(node, ways.map((way) => shifted(x, y, way)), lasts(ways.length), 0, 'add');
    this.fades(this.box!, goneFrom(was, now));
    for (const node of now.parts.keys()) if (!was.parts.has(node)) this.plays(node, ...COMES);
  }

  private turns(foot: HTMLElement, was: Stood, { still, colour, rtl }: { still: boolean; colour: string; rtl: boolean }): void {
    const going = this.going();
    const { sent } = this;
    // With less motion nothing is on its way to be taken back, and what was fading in goes on.
    if (!still) this.stop();
    const lower = still ? 0 : this.page.changed(foot);
    const now = this.read(foot);
    const other = (one: Stood, two: Stood) => [...one.ticks].flatMap(([id, tick]) => (two.ticks.has(id) ? [] : [tick]));
    const [came, went] = [other(now, was), other(was, now)];
    const comes = [...now.parts].filter(([node]) => !was.parts.has(node)).map(([node]) => node);
    if (still) {
      for (const node of [...comes, ...came.map((tick) => tick.node)]) this.plays(node, [{ opacity: 0 }, { opacity: 1 }], movement.reducedFade);
      return;
    }
    const over = this.over(tileOf(foot));
    const goes = goneFrom(was, now);
    // Another button may stand where the one that was pressed stood, for whoever is still to be reached.
    const others = was.button?.node !== now.button?.node;
    if (was.button && others && came.length) {
      const ways = this.parts(over, { button: was.button.box, ticks: came.map((tick) => tick.box) }, 1, { way: 0, speed: 0 }, colour, rtl);
      this.plays(laid(over, was.button), ways.map((p) => ({ opacity: 1 - part(p, 0, WORDS) })), lasts(ways.length));
      // What goes down does so with the foot of the tile, which makes room for it. Where the button was is free once that has parted.
      const lowers = framesOf({ way: 0, speed: 0 }, 1, folds.opens);
      for (const { node, x, y } of moved(was, now)) {
        const [from, to] = Math.abs(x) > PAST ? FREE : ASIDE;
        const moves = (p: number, i: number) => shifted(x, y, gently(part(p, from, to)), y < 0 ? (lowers[i] ?? 1) : undefined);
        this.plays(node, ways.map(moves), lasts(ways.length));
      }
      came.forEach(({ node }, i) => this.plays(node, ways.map((p) => ({ opacity: tickAt(p, i) })), lasts(ways.length)));
      for (const node of comes) this.plays(node, ways.map((p) => ({ opacity: part(p, ...SAID) })), lasts(ways.length));
      this.fades(over, goes.filter(([node]) => !node.contains(was.button!.node)));
      return;
    }
    const back = now.button && others && went.length ? now.button : null;
    const ways = framesOf({ way: 0, speed: 0 }, 1, folds.opens);
    const along = others && was.button ? ALONG.gone : others && now.button ? ALONG.back : null;
    const [leaves, there] = along ?? [0, 0];
    const past = moved(was, now).filter(({ node, x, y }) => {
      const passes = !!along && Math.abs(x) > PAST;
      this.plays(node, ways.map((way, i) => shifted(x, y, passes ? gently(part(lasts(i + 1), leaves, there)) : way, way)), lasts(ways.length));
      return passes;
    });
    if (back) {
      const button = { ...back.box, y: back.box.y + lower };
      const ways = this.parts(over, { button, ticks: sent?.ticks ?? went.map((tick) => tick.box) }, 0, going ?? { way: 1, speed: 0 }, colour, rtl);
      // It stands under them once they are the button again, and is drawn over them as it comes.
      this.plays(back.node, ways.map((p) => ({ opacity: p < WORDS ? 1 : 0 })), lasts(ways.length));
      this.plays(laid(over, { ...back, box: button }), ways.map((p) => ({ opacity: 1 - part(p, 0, WORDS) })), lasts(ways.length));
      went.forEach((tick, i) => this.plays(laid(over, tick), ways.map((p) => ({ opacity: tickAt(p, i) })), lasts(ways.length)));
    }
    this.fades(over, goes);
    // What comes to a place that something is still going past waits until it has.
    const after = past.length ? 130 : COMES[2];
    for (const node of comes) if (node !== back?.node) this.plays(node, COMES[0], COMES[1], after);
    if (!over.childElementCount) over.remove();
  }

  ends(): void {
    this.page.clear();
    this.stop();
  }

  private read(foot: HTMLElement): Stood {
    const tile = tileOf(foot);
    const corner = tile.getBoundingClientRect();
    const boxOf = (node: Element): Box => {
      const { x, y, width: w, height: h } = node.getBoundingClientRect();
      return { x: x - corner.x, y: y - corner.y, w, h };
    };
    const button = foot.querySelector<HTMLElement>('[data-go]');
    const parts = [...foot.querySelectorAll<HTMLElement>('[data-settles]')].flatMap((node) => (node.dataset.settles === 'each' ? ([...node.children] as HTMLElement[]) : [node]));
    return {
      button: button && { node: button, box: boxOf(button) },
      ticks: new Map([...tile.querySelectorAll<HTMLElement>('[data-tick]')].map((node) => [node.dataset.tick!, { node, box: boxOf(node) }])),
      parts: new Map(parts.map((node) => [node, { ...boxOf(node), strong: Number(getComputedStyle(node).opacity) }])),
    };
  }

  /** What lies over the tile, and is gone when it all is where it belongs. */
  private over(tile: HTMLElement): HTMLElement {
    const over = document.createElement('div');
    over.setAttribute(LEAVING, '');
    over.setAttribute('aria-hidden', 'true');
    over.inert = true;
    Object.assign(over.style, { position: 'absolute', inset: '0 auto auto 0', width: '0', height: '0', pointerEvents: 'none', zIndex: '4' });
    tile.append(over);
    this.box = over;
    return over;
  }

  /** What the foot no longer has goes sooner than anything else comes to its place. */
  private fades(over: HTMLElement, goes: [HTMLElement, Box & { strong: number }][]): void {
    for (const [node, box] of goes) {
      const one = laid(over, { node, box });
      this.plays(one, [{ opacity: box.strong }, { opacity: 0 }], GOES);
      this.playing.at(-1)!.onfinish = () => {
        one.remove();
        if (!over.childElementCount) over.remove();
      };
    }
  }

  /** The drops, and how far they are in every frame. */
  private parts(over: HTMLElement, { button, ticks }: Pick<Sent, 'button' | 'ticks'>, to: 0 | 1, from: Going, colour: string, rtl: boolean): number[] {
    const soon = to ? SENDS.there : SENDS.back;
    const ways = framesOf(from, to, soon);
    ticks.forEach((tick, i) => {
      const drops = ways.map((p) => dropAt(p, i, ticks.length, button, tick, rtl));
      for (let one = 0; one < 3; one += 1) {
        const piece = document.createElement('div');
        Object.assign(piece.style, { position: 'absolute', inset: '0 auto auto 0', width: `${SIDE}px`, height: `${SIDE}px`, borderRadius: one < 2 ? '50%' : '0', backgroundColor: colour });
        over.append(piece);
        this.plays(piece, drops.map((drop) => ({ transform: pieces(drop, SIDE)[one]!, opacity: drop.opacity })), lasts(ways.length));
      }
    });
    this.sent = { button, ticks, from, to, soon, clock: this.playing.at(-1)! };
    this.sent.clock.onfinish = () => this.stop();
    return ways;
  }

  private plays(node: Element, frames: Keyframe[], takes: number, after = 0, composite: CompositeOperation = 'replace'): void {
    // What lies over the tile stays as it ended until it is taken away. A part of the page is itself again at once.
    this.playing.push(node.animate(frames, { duration: takes, delay: after, easing: 'linear', fill: this.box?.contains(node) ? 'both' : 'backwards', composite }));
  }

  private going(): Going | null {
    const { sent } = this;
    return sent && springAt(sent.from, sent.to, sent.soon, Number(sent.clock.currentTime ?? 0) / 1000);
  }

  private stop(): void {
    this.sent = null;
    for (const one of this.playing) {
      one.onfinish = null;
      one.cancel();
    }
    this.playing = [];
    this.box?.remove();
    this.box = null;
  }
}
