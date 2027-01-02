/**
 * A fold on its way open or shut, in a browser. What it holds has its whole place from the first moment to the last, and
 * what stands under it is moved back over that place and let go: so nothing is laid out again on the way, and it can be turned
 * round at any moment.
 */
import { movement } from '@almodeer/tokens';
import { inStep } from '../frame/inStep';
import { folds, framesOf, lasts, LEAVING, springAt, type Going } from '../frame/smooth';
import { leftOut, partsOf, strength, type Part } from './whole';

/** What moves with a fold, and how far off its place it stands while that is shut. */
interface Moved {
  node: Element;
  by: number;
}
interface Around {
  moved: Moved[];
  /** What scrolls it, and how far it was. */
  scroller: HTMLElement | null;
  scrolled: number;
  /** The tiles and cards that hold it, whose own foot goes with it, and those beside them that are as tall as they are. */
  grounds: (Moved & { round: string })[];
  /** The layers of the glass that holds it. */
  panes: Moved[];
}
/** A part of what it holds: how much of it stands under this one, and what isn't there yet is seen up to no further than that. */
interface Held {
  node: Element;
  under: number;
}
/** What it holds, as it is read and pressed, and the room for it: what was there before, all of it, and what may be used of the next thing's distance. */
interface Holds {
  parts: Part[];
  had: number;
  all: number;
  spare: number;
}
/** How a part that is there in two sizes stood when it was small. */
interface Small {
  node: HTMLElement;
  all: Near;
  /** So many of what is beside it are in the page's flow. The rest stays in sight. */
  flows: number;
  height: number;
  shut: Places;
}
interface Run {
  from: Going;
  to: 0 | 1;
  soon: number;
  clock: Animation;
}

/** Room for a ring or a shadow round what is seen. */
const ROUND = 24;
/** What is in a fold stays this far from the foot of the tile it is in, and this far from what stands under it. */
const [EDGE, APART] = [8, 2];

const scrolls = (node: Element) => /auto|scroll/.test(getComputedStyle(node).overflowY);
const top = (node: Element) => node.getBoundingClientRect().top;
const foot = (node: Element) => node.getBoundingClientRect().bottom;

/** What stands in the place of a node. One that only names or groups others has no box of its own, and they stand there. */
const standing = (node: Element): Element[] => (getComputedStyle(node).display === 'contents' ? [...node.children].flatMap(standing) : [node]);

/** The page round a part of it. */
interface Near {
  /** Everything beside it in the flow, and beside what holds it. */
  beside: Element[];
  holds: Element[];
  scroller: HTMLElement | null;
  /** All that is scrolled with it. */
  whole: Element;
  /** What stands right under it, whose foot is what stays with what it says, should its head come closer. */
  under: Set<Element>;
  /** The tiles beside it in a row, with all that is in them: what stands at the foot of one goes with that foot. */
  rows: { tile: Element; inside: Element[] }[];
}

/** A pile of tiles beside a tile that opens: each of them has its own way. */
function piled(node: Element): Element[] {
  const inside = [...node.children].flatMap(standing);
  return inside.length > 1 && !tileOf(node) && inside.some(tileOf) ? inside : [node];
}

function near(node: Element): Near {
  const [beside, holds]: Element[][] = [[], []];
  let part = node;
  let box = node.getBoundingClientRect();
  const rows: Near['rows'] = [];
  let [scroller, whole]: [HTMLElement | null, Element | null] = [null, null];
  for (let parent = part.parentElement; parent && parent !== document.body; parent = part.parentElement) {
    const groups = getComputedStyle(parent).display === 'contents';
    for (const other of parent.children)
      for (const one of other === part ? [] : standing(other)) {
        const { top, bottom } = one.getBoundingClientRect();
        const row = bottom > top && top < box.bottom && bottom > box.top;
        for (const each of row ? piled(one) : [one]) {
          beside!.push(each);
          const tile = row && tileOf(each);
          if (tile) rows.push({ tile, inside: [...tile.querySelectorAll('*:not(svg *)')] });
        }
      }
    if (!scroller && scrolls(parent)) {
      [scroller, whole] = [parent, part];
      // A box that all of its list has room in grows with the list. One that scrolls keeps its size.
      if (parent.scrollHeight > parent.clientHeight + 1) break;
    }
    part = parent;
    if (groups) continue;
    holds!.push(parent);
    box = parent.getBoundingClientRect();
  }
  const own = [...(node.parentElement?.children ?? [])];
  return { beside: beside!, holds: holds!, scroller, whole: whole ?? part, under: new Set(own.slice(own.indexOf(node) + 1).flatMap(standing)), rows };
}

/** What stays in sight while the page is scrolled, and so doesn't go with the rest of it. */
function sticks({ beside, whole }: Near): Element[] {
  const known = new Set(beside);
  return [...whole.querySelectorAll('*')].filter((node) => getComputedStyle(node).position === 'sticky' && !known.has(node));
}

export const painted = (node: Element) => {
  const { backgroundColor, boxShadow, borderEndEndRadius } = getComputedStyle(node);
  return parseFloat(borderEndEndRadius) > 0 && (boxShadow !== 'none' || !/^(transparent|rgba\(.*, 0\))$/.test(backgroundColor)) ? borderEndEndRadius : null;
};

/** A pane's layers are laid over it, and hold nothing that would have to be laid out again with them. */
const layersOf = (node: Element) => (node.querySelector(':scope > [data-glass]') ? [...node.children].filter((layer) => layer.getAttribute('aria-hidden') === 'true') : []);

/** Seen where it stands or where it comes from. */
const seen = (node: Element, by: number) => {
  const box = node.getBoundingClientRect();
  return Math.min(box.top, box.top + by) < window.innerHeight && Math.max(box.bottom, box.bottom + by) > 0;
};

/** The tile that a part of the page is, or is the only thing in. */
function tileOf(node: Element): Element | null {
  for (let one: Element | null = node; one; one = one.children.length === 1 ? one.firstElementChild : null) if (painted(one)) return one;
  return null;
}

interface Places {
  stands: number[];
  /** The feet of what is beside it, and of what holds it. */
  ends: number[];
  feet: number[];
  /** How far under the head of its tile everything in a row stands. */
  rows: number[][];
  scrolled: number;
}

function read({ beside, holds, scroller, under, rows }: Near): Places {
  return {
    stands: beside.map((one) => (under.has(one) ? foot(one) : top(one))),
    ends: beside.map(foot),
    feet: holds.map(foot),
    rows: rows.map(({ tile, inside }) => {
      const head = top(tile);
      return inside.map((one) => top(one) - head);
    }),
    scrolled: scroller?.scrollTop ?? 0,
  };
}

/** What isn't as far under the head of a tile as it was: by how much, without what it goes along with. */
function within({ tile, inside }: Near['rows'][number], shut: number[], open: number[]): Moved[] {
  const gone = new Map<Element, number>([[tile, 0]]);
  return inside.flatMap((node, i) => {
    const along = gone.get(node.parentElement!) ?? 0;
    const by = getComputedStyle(node).display === 'contents' ? along : shut[i]! - open[i]!;
    gone.set(node, by);
    return Math.abs(by - along) > 0.5 && seen(node, by) ? [{ node, by: by - along }] : [];
  });
}

function between(all: Near, shut: Places, open: Places): Around {
  // The page is scrolled by this much between the two, and all of it goes with that.
  const less = open.scrolled - shut.scrolled;
  const off = (was: number, now: number) => was - now - less;
  const moved: Moved[] = [];
  for (const [i, node] of all.beside.entries()) {
    const by = off(shut.stands[i]!, open.stands[i]!) - (moved.find((one) => one.node.contains(node))?.by ?? 0);
    if (Math.abs(by) > 0.5 && seen(node, by + less)) moved.push({ node, by });
  }
  const [grounds, panes]: [Around['grounds'], Moved[]] = [[], []];
  const layers = new Set(all.holds.flatMap(layersOf));
  // A tile in the same row is as tall as the one that opens, and grows with it. So is a layer of the glass that holds it, which has its own way below.
  for (const [i, node] of all.beside.entries()) {
    const by = off(shut.ends[i]!, open.ends[i]!) - off(shut.stands[i]!, open.stands[i]!);
    if (by > -0.5 || all.under.has(node) || layers.has(node)) continue;
    const tile = tileOf(node);
    if (!tile) continue;
    grounds.push({ node: tile, by, round: painted(tile)! });
    const row = all.rows.findIndex((one) => one.tile === tile);
    if (row >= 0) moved.push(...within(all.rows[row]!, shut.rows[row]!, open.rows[row]!));
  }
  for (const [i, node] of all.holds.entries()) {
    const by = off(shut.feet[i]!, open.feet[i]!);
    if (by > -0.5) continue;
    const round = painted(node);
    if (round) grounds.push({ node, by, round });
    for (const layer of layersOf(node)) panes.push({ node: layer, by });
  }
  if (Math.abs(less) > 0.5) moved.push({ node: all.whole, by: less });
  return { moved, grounds, panes, scroller: all.scroller, scrolled: open.scrolled };
}

/**
 * What a part of the page moves while it is there and while it isn't, measured by leaving it out for a moment.
 * With `bring` the page is scrolled to where it is seen best, as a part of the same movement.
 */
function around(node: HTMLElement, bring = false): Around {
  const all = near(node);
  const { scroller } = all;
  const scrolled = scroller?.scrollTop ?? 0;
  const { display } = node.style;
  node.style.display = 'none';
  if (bring || (scroller && scroller.scrollTop !== scrolled)) all.beside.push(...sticks(all));
  const shut = read(all);
  node.style.display = display;
  if (scroller) scroller.scrollTop = scrolled;
  if (bring) comes(node, scroller);
  return between(all, shut, read(all));
}

/** As much of it as there is room for, with its name still over it. */
function comes(node: HTMLElement, scroller: HTMLElement | null): void {
  const whole = node.parentElement!;
  whole.scrollIntoView({ block: whole.offsetHeight > (scroller?.clientHeight ?? window.innerHeight) * 0.8 ? 'start' : 'nearest', behavior: 'instant' });
}

/** How far the head of what holds a part is under the page's bar: less than nothing, where some of it is out of sight. */
const over = (node: Element, scroller: Element) => top(node.parentElement ?? node) - top(scroller) - (parseFloat(getComputedStyle(scroller).scrollPaddingTop) || 0);

export class Unfolding {
  private run: Run | null = null;
  private playing: Animation[] = [];
  private about: Around = { moved: [], grounds: [], panes: [], scroller: null, scrolled: 0 };
  private held: Held[] = [];
  private tall = 0;
  private whole: Holds = { parts: [], had: 0, all: 0, spare: 0 };
  private sizes: ResizeObserver | null = null;
  /** What is in it comes and goes. Otherwise it is there all along, and more or less of it is seen. */
  private fades = true;
  private small: Small | null = null;
  /** What the page has let go of and is still seen on its way shut. */
  private left: HTMLElement | null = null;
  /** Where everything stood round a part that is about to be drawn otherwise. */
  private before: { all: Near; places: Places; foot: number } | null = null;

  /** It is there now, in the page's flow. */
  opens(node: HTMLElement, still: boolean, bring: boolean): void {
    const going = this.going();
    this.clear();
    this.about = around(node, bring);
    this.holds([node]);
    this.goes(1, going ?? { way: 0, speed: 0 }, still);
    // What it holds may come to more once it is laid out: the rest of the way is to where it ends then.
    this.sizes = new ResizeObserver(() => {
      const now = this.going();
      if (!now || Math.abs(node.offsetHeight - this.tall) < 1) return;
      this.stop();
      this.about = around(node);
      this.holds([node]);
      this.goes(1, now, still);
    });
    this.sizes.observe(node);
  }

  /** The page is about to let go of it. */
  shuts(node: HTMLElement, still: boolean): void {
    const { parentElement: parent, nextSibling: next, previousSibling: before } = node;
    const going = this.going() ?? { way: 1, speed: 0 };
    if (!this.run) this.about = around(node);
    queueMicrotask(() => {
      // It went with the page or the panel it stood in, or it is still there.
      if (node.parentNode || !parent?.isConnected) return this.clear();
      if (next?.parentNode === parent) parent.insertBefore(node, next);
      else if (before?.parentNode === parent) parent.insertBefore(node, before.nextSibling);
      else parent.append(node);
      node.setAttribute(LEAVING, '');
      node.setAttribute('aria-hidden', 'true');
      node.inert = true;
      for (const one of [node, ...node.querySelectorAll('[id], [data-testid]')]) {
        if (!(one instanceof HTMLElement)) continue;
        one.removeAttribute('id');
        one.removeAttribute('data-testid');
      }
      this.clear();
      // Without it the page was shorter for a moment, and may have been scrolled back by that much.
      const { scroller, scrolled } = this.about;
      if (scroller) scroller.scrollTop = scrolled;
      this.holds([node]);
      this.left = node;
      this.goes(0, going, still);
    });
  }

  /** More of a list, put in where `from` stands: `change` puts it in. */
  grows(from: Element, change: () => void, still: boolean): void {
    this.clear();
    const all = near(from);
    const shut = read(all);
    const come = new MutationObserver(() => undefined);
    come.observe(all.whole, { childList: true, subtree: true });
    change();
    queueMicrotask(() => {
      const added = come.takeRecords().flatMap((record) => [...record.addedNodes]).filter((node) => node instanceof Element && node.isConnected) as Element[];
      come.disconnect();
      if (!added.length) return;
      this.about = between(all, shut, read(all));
      this.holds(added);
      this.goes(1, { way: 0, speed: 0 }, still);
    });
  }

  /** A part that is there in two sizes is about to be drawn large. */
  widens(node: HTMLElement): void {
    this.clear();
    const all = near(node);
    this.small = { node, all, flows: all.beside.length, height: node.offsetHeight, shut: { stands: [], ends: [], feet: [], rows: [], scrolled: 0 } };
    all.beside.push(...sticks(all));
    this.small.shut = read(all);
  }

  /** It has been drawn large, and is seen no further than it was. */
  wide(): void {
    if (this.small) this.resizes(this.small, this.small.shut, 1, { way: 0, speed: 0 });
  }

  /** Back to where it was. It is still drawn large on the way, and `then` draws it small. Asked again meanwhile, it turns round. */
  narrows(then: () => void): void {
    const { small } = this;
    if (!small) return then();
    const going = this.going() ?? { way: 1, speed: 0 };
    if (this.run?.to === 0) return this.goes(1, going, false);
    this.stop();
    const { node, all, flows, height, shut } = small;
    const { scroller } = all;
    let scrolled = scroller?.scrollTop ?? 0;
    if (scroller) {
      const now = scrolled;
      scrolled = Math.min(now, Math.max(0, scroller.scrollHeight - (node.offsetHeight - height) - scroller.clientHeight));
      scrolled = Math.max(0, scrolled + Math.min(0, over(node, scroller) + now - scrolled));
    }
    const by = shut.scrolled - scrolled;
    this.resizes(small, { stands: shut.stands.map((at, i) => (i < flows ? at + by : at)), ends: shut.ends.map((at, i) => (i < flows ? at + by : at)), feet: shut.feet.map((at) => at + by), rows: shut.rows, scrolled }, 0, going, then);
  }

  /** It has been drawn small, and what holds it is seen from its top. */
  narrow(node: HTMLElement): void {
    this.clear();
    const { scroller } = near(node);
    if (scroller) scroller.scrollTop += Math.min(0, over(node, scroller));
  }

  private resizes({ node, all, height }: Small, shut: Places, to: 0 | 1, from: Going, then?: () => void): void {
    this.about = between(all, shut, read(all));
    this.held = [{ node, under: 0 }];
    this.tall = node.offsetHeight - height;
    this.fades = false;
    this.reads(height);
    this.goes(to, from, false, then);
  }

  /** A part is about to be drawn otherwise. What is in it finds its own way: only the page round it goes along. */
  changes(node: HTMLElement): void {
    const all = near(node);
    this.before = { all, places: read(all), foot: foot(node.parentElement!) };
  }

  /**
   * It has been drawn. Where it takes less room, that room is there until what stands under it has moved up, and the tile it
   * is in may then have it stand a little lower: by how much is what this gives.
   */
  changed(node: HTMLElement): number {
    const { before } = this;
    this.clear();
    if (!before) return 0;
    const { all, places } = before;
    /** How much further down what holds it ended. */
    const less = () => places.scrolled - (all.scroller?.scrollTop ?? 0) + before.foot - foot(node.parentElement!);
    if (less() < 0.5) {
      this.about = between(all, places, read(all));
      this.goes(1, { way: 0, speed: 0 }, false);
      return 0;
    }
    const room = document.createElement('div');
    room.setAttribute(LEAVING, '');
    room.setAttribute('aria-hidden', 'true');
    room.style.flexShrink = '0';
    node.after(room);
    // Some of it is taken by a tile that was taller than what it holds, beside one that is taller still.
    for (let height = less(); height > 0 && less() > 0.5; height += less()) room.style.height = `${height}px`;
    this.about = around(room);
    this.left = room;
    this.goes(0, { way: 1, speed: 0 }, false);
    return this.about.moved.find((moved) => moved.node === node)?.by ?? 0;
  }

  clear(): void {
    this.before = null;
    this.held = [];
    this.whole = { parts: [], had: 0, all: 0, spare: 0 };
    this.fades = true;
    this.sizes?.disconnect();
    this.sizes = null;
    this.stop();
    this.left?.remove();
    this.left = null;
  }

  private holds(nodes: Element[]): void {
    const boxes = nodes.map((node) => node.getBoundingClientRect());
    const end = Math.max(...boxes.map((box) => box.bottom));
    this.held = nodes.map((node, i) => ({ node, under: end - boxes[i]!.bottom }));
    this.tall = end - Math.min(...boxes.map((box) => box.top));
    this.reads(0);
  }

  /** What there is to read and to press in it, `had` of which was there before, and how near it may come to what stands round it. */
  private reads(had: number): void {
    const nodes = this.held.map((one) => one.node);
    const head = Math.min(...nodes.map(top));
    const all = Math.max(...nodes.map(foot)) - head;
    // What stands under it may begin with some room of its own.
    const near = this.about.moved.filter(({ node }) => top(node) - head > all - 1 && top(node) - head < all + ROUND);
    const under = near.flatMap(({ node }) => partsOf(node, head)).map((one) => one.top - all);
    const edges = this.about.grounds.filter(({ node }) => node.contains(nodes[0]!)).map(({ node }) => foot(node) - head - all - EDGE);
    this.whole = { parts: nodes.flatMap((node) => partsOf(node, head)), had, all, spare: Math.max(APART, Math.min(ROUND, ...under.map((far) => far - APART), ...edges)) };
  }

  private going(): Going | null {
    const { run } = this;
    return run && springAt(run.from, run.to, run.soon, Number(run.clock.currentTime ?? 0) / 1000);
  }

  private goes(to: 0 | 1, from: Going, still: boolean, then?: () => void): void {
    this.stop();
    const soon = to ? folds.opens : folds.closes;
    const ways = still ? [1 - to, to] : framesOf(from, to, soon).map((way) => Math.min(1, Math.max(0, way)));
    const timing = { duration: still ? movement.reducedFade : lasts(ways.length), easing: 'linear', fill: 'both' } as const;
    const play = (node: Element, frame: (way: number) => Keyframe, composite: CompositeOperation = 'replace') => this.playing.push(node.animate(ways.map(frame), { ...timing, composite }));
    // What stands under it passes over its place, so it is seen as far as there is room for it and never through other words.
    const { parts, had, all, spare } = this.whole;
    const room = (way: number, under: number) => `inset(-${ROUND}px -${ROUND}px ${Math.max(-ROUND, this.tall * (1 - way) - spare - under).toFixed(2)}px -${ROUND}px)`;
    for (const { node, under } of this.held) play(node, (way) => (still ? { opacity: way } : { ...(this.fades ? { transform: `translateY(${(-folds.from * (1 - way)).toFixed(2)}px)` } : null), clipPath: room(way, under) }));
    if (!still) {
      // Each line, field, button and row in it is whole or not there. A ground that holds others is as high as there is room for.
      for (const { node, top, foot, strong, line, round } of parts) {
        const free = (way: number) => all - this.tall * (1 - way) + spare;
        if (foot <= had + 0.5) continue;
        if (round !== undefined) play(node, (way) => ({ clipPath: `inset(-1px -1px ${Math.max(-1, foot - free(way)).toFixed(2)}px -1px round ${round})` }));
        else if (line) play(node, (way) => ({ clipPath: `inset(-${ROUND}px -${ROUND}px ${(leftOut(free(way), { top, foot, line }) || -ROUND).toFixed(2)}px -${ROUND}px)` }));
        else play(node, (way) => ({ opacity: strong * strength(free(way) - spare, foot, { all, spare, had }) }));
      }
      for (const { node, by } of this.about.moved) if (node.isConnected) play(node, (way) => ({ transform: `translateY(${(by * (1 - way)).toFixed(2)}px)` }), 'add');
      for (const { node, by, round } of this.about.grounds) play(node, (way) => ({ clipPath: `inset(-1px -1px ${(-by * (1 - way)).toFixed(2)}px -1px round ${round})` }));
    }
    for (const { node, by } of still ? [] : this.about.panes) play(node, (way) => ({ marginBottom: `${(-by * (1 - way)).toFixed(2)}px` }));
    const clock = this.playing[0];
    if (!clock) return this.clear();
    this.run = { from, to, soon, clock };
    // What draws it anew takes the movement away with that, so nothing is seen between the two.
    clock.onfinish = then ?? (() => this.clear());
    inStep(this.playing);
  }

  private stop(): void {
    this.run = null;
    for (const one of this.playing) {
      one.onfinish = null;
      one.cancel();
    }
    this.playing = [];
  }
}
