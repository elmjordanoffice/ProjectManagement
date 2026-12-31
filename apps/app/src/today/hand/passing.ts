/**
 * What is seen between two states of the morning, in a browser. The page is what it is from the first frame: only how it is
 * seen comes after. What was answered leaves. Everything else travels whole, with its words, from where it stood to where it
 * stands; no tile is ever without them. The next thing goes as a tile onto the place of the thing in hand, and turns dark
 * where it is over it.
 */
import { asItLooked } from '../../kit/parts/looked';
import { BUTTON, GROUND, leavesOf, type At, type Item, type Kind, type Leaf } from './looks';
import { Stage } from './stage';
import { twinsOf } from './twins';
import { ALL, between, boxOf, edgeFirst, EVEN, framed, GOES, high, mid, roundBy, shifted, startOf, wayAt, wide, type Box, type Pace, type Side, type Span, type Turn, type Way } from './ways';

/** From when to when: what leaves, what comes with a tile, a tile that is new, and what there is to do, the orange button last of all. */
const LEAVES = [0, 95] as const;
/** What was answered stays readable until the next thing is over it. */
const ANSWERED = [0, 190] as const;
const JOINS = [130, 245] as const;
const COMES = [160, 300] as const;
const ACTS = [170, 280] as const;
const GO = [210, 316] as const;
/** A tile that goes over others stands off them as long as it does. */
const LIFTED = '0 12px 36px rgba(10, 12, 24, 0.24)';
const UP = 22;
/** How far the shade of what comes up over an answered question reaches. */
const EDGE = 26;
/** A line that goes as a card has this much paper beside its words, or the card's round corners would cut them. */
const BESIDE = 16;
/** How a tile goes: when each of its edges does, and where alone it is seen. */
interface How {
  pace: Pace;
  stage?: Box;
}
/** A thing as it stood: a copy of it, and the colour a line stood on. */
interface Was extends Item {
  copy: HTMLElement;
  paper: string;
}
export interface Snap {
  items: Map<string, Was>;
}

/** Whether the one would be read through the other as it sets out. */
const near = (a: Box, b: Box) => a.l < b.r + 6 && b.l < a.r + 44 && a.t < b.b + 4 && b.t < a.b + 4;
const cardOf = (b: Box): Box => ({ ...b, l: b.l - BESIDE, r: b.r + BESIDE });
const asPaper = (line: HTMLElement) => Object.assign(line.style, { boxSizing: 'border-box', paddingInline: `${BESIDE}px`, borderColor: 'transparent' });

export class Passing extends Stage {
  private rtl = false;
  /** What is still seen while the page finds its sizes: a drawing knows its own only once it has been laid out. */
  private holds: { was: Snap; frame: number } | null = null;

  private seen = (node: Element): Box => boxOf(this.shades.get(node) ?? node);

  private items(): Item[] {
    const all = [...this.root.querySelectorAll<HTMLElement>('[data-kept]')].filter((node) => !node.closest('[data-flight]'));
    return all.flatMap((node): Item[] => {
      const { kept: id, as } = node.dataset as { kept: string; as: Kind };
      // The rule over a line goes with it.
      const outer = as === 'line' ? (node.closest<HTMLElement>('[role="listitem"]') ?? node) : getComputedStyle(node).display === 'contents' ? (([...node.children] as HTMLElement[]).find((one) => as === 'plain' || !!one.querySelector(GROUND)) ?? null) : node;
      if (!outer) return [];
      const ground = as === 'line' || as === 'plain' ? outer : outer.querySelector<HTMLElement>(GROUND)!;
      return [{ id: `${as === 'plain' ? 'plain:' : ''}${id}`, kind: as, outer, ground, box: as === 'line' ? cardOf(this.seen(ground)) : this.seen(ground), leaves: as === 'plain' ? [] : leavesOf(ground, as === 'line') }];
    });
  }

  /** How everything stands now, before it is drawn otherwise: where it is on its way, if it is. */
  stands(): Snap {
    if (this.holds) {
      const { was, frame } = this.holds;
      cancelAnimationFrame(frame);
      this.holds = null;
      this.ends();
      return was;
    }
    this.rtl = getComputedStyle(this.root.parentElement!).direction === 'rtl';
    const items = this.items().map((one) => ({ ...one, leaves: one.leaves.map((leaf) => (leaf.kind === 'box' ? { ...leaf, box: this.seen(leaf.node) } : leaf)) }));
    this.ends();
    const copied = ({ kind, ground }: Item) => {
      const copy = asItLooked(ground);
      if (kind === 'line') {
        asPaper(copy);
        // The pointer's own line under the words stays with the page.
        for (const part of copy.querySelectorAll<HTMLElement>('*')) part.style.textDecorationLine = 'none';
      }
      else for (const line of copy.querySelectorAll<HTMLElement>('[role="listitem"]:has(> [data-as="line"])')) line.style.visibility = 'hidden';
      return copy;
    };
    return { items: new Map(items.map((one) => [one.id, { ...one, copy: copied(one), paper: getComputedStyle(one.outer.closest(GROUND) ?? one.ground).backgroundColor }])) };
  }

  goes(was: Snap, still: boolean): void {
    const scrolled = this.toHead();
    // Whoever asked for less movement gets the page as it is now, at once.
    if (still) return;
    if (scrolled) this.keeps(scrolled.page, 'transform', `translateY(${-scrolled.by}px)`);
    for (const node of this.root.querySelectorAll<HTMLElement>('[data-kept]'))
      for (const one of getComputedStyle(node).display === 'contents' ? ([...node.children] as HTMLElement[]) : [node]) this.keeps(one, 'opacity', '0');
    for (const one of was.items.values()) if (one.kind !== 'line') this.flight(this.root, null, this.lay(one.copy.cloneNode(true) as HTMLElement, one.box, this.root.parentElement!));
    const sizes = () => [...this.root.querySelectorAll('[data-kept] [data-testid]')].map((node) => Math.round(node.getBoundingClientRect().height)).join();
    let [last, turns] = ['', 0];
    const look = () => {
      const now = sizes();
      if (now !== last && ++turns < 6) {
        last = now;
        this.holds = { was, frame: requestAnimationFrame(look) };
        return;
      }
      this.holds = null;
      this.ends();
      this.starts(scrolled ? this.further(was, scrolled.by) : was);
      // Everything on the page goes by its own way, and the page with all of it back to its head.
      if (scrolled) this.plays(scrolled.page, this.slide(0, -scrolled.by, EVEN));
    };
    look();
  }

  /** The next thing is ready where it can be read: the page goes back to its head where that isn't in sight. What of it moved, and by how much. */
  private toHead(): { page: HTMLElement; by: number } | null {
    const hand = this.root.querySelector('[data-as="hand"] > *, [data-as="calm"] > *');
    let [page, scroller] = [this.root, this.root.parentElement];
    while (scroller && !(/auto|scroll/.test(getComputedStyle(scroller).overflowY) && scroller.scrollHeight > scroller.clientHeight)) [page, scroller] = [scroller, scroller.parentElement];
    if (!hand || !scroller || boxOf(hand).t >= boxOf(scroller).t) return null;
    const by = scroller.scrollTop;
    scroller.scrollTop = 0;
    return { page, by };
  }
  /** The same things, on the page where it stands now. */
  private further = ({ items }: Snap, by: number): Snap => {
    const on = (one: Leaf): Leaf => ({ ...one, box: shifted(one.box, 0, by), held: shifted(one.held, 0, by) });
    return { items: new Map([...items].map(([id, one]) => [id, { ...one, box: shifted(one.box, 0, by), leaves: one.leaves.map(on) }])) };
  };

  private starts(was: Snap): void {
    const now = this.items();
    const there = new Set(now.map((one) => one.id));
    const hand = now.find((one) => one.kind === 'hand' || one.kind === 'calm') ?? null;
    const held = [...was.items.values()].find((one) => one.kind === 'hand' || one.kind === 'calm') ?? null;
    // Where nothing takes its place, what was in hand goes like any other.
    const gone = [...was.items.values()].filter((old) => !there.has(old.id) && (old !== held || !hand) && old.kind !== 'line' && old.kind !== 'plain');
    for (const one of now) {
      const old = was.items.get(one.id);
      if (one === hand) this.takes(one, old ?? null, held, held !== null && there.has(held.id), gone);
      else if (!old && held?.kind === 'calm' && hand && one.box.t < hand.box.b - 40) this.comesDown(one, hand);
      else if (!old) this.appears(one);
      else if (old.kind === 'hand') this.lets(one, old, hand);
      else if (one.kind === 'line' && old.kind === 'tile') this.folds(one, old);
      else this.travels(one, old);
    }
    for (const old of gone) if (!old.copy.isConnected) this.goesOut(old);
    const said = this.root.ownerDocument.querySelector<HTMLElement>('[data-said]');
    for (const one of said?.children ?? []) this.plays(one, [{ opacity: 0.2, transform: 'translateY(5px)' }, { opacity: 1, transform: 'none' }], [0, 150], 'cubic-bezier(.2,.7,.2,1)');
  }

  /* ---- what each of them does ---- */

  /** It stays: as it is where only its place is another, and part by part where its shape is. */
  private travels(one: Item, old: Was): void {
    const [dx, dy] = [this.start(old.box) - this.start(one.box), old.box.t - one.box.t];
    const same = Math.abs(wide(one.box) - wide(old.box)) < 1 && Math.abs(high(one.box) - high(old.box)) < 1;
    const pace = roundBy(dx, dy);
    this.raise(one.outer, pace === EVEN ? 1 : 2);
    if (one.kind === 'plain' || one.kind === 'line' || same) {
      if (Math.hypot(dx, dy) > 0.5) this.plays(one.outer, this.slide(dx, dy, pace));
      if (one.kind === 'tile' && pace !== EVEN) this.stoodOff(one);
      return;
    }
    // A line that becomes a tile says its words as the tile's name.
    const pairs = old.kind === one.kind ? twinsOf(old, one, this.rtl) : twinsOf(one, old, this.rtl, true);
    this.newLook(one, old.box, pairs, { pace });
    this.oldLook(old, one.box, pairs, one.outer, one.ground, { pace });
    if (pace !== EVEN) this.stoodOff(one);
  }
  private stoodOff({ ground }: Item): void {
    const seen = this.shades.get(ground) ?? ground;
    const { boxShadow } = getComputedStyle(seen);
    this.plays(seen, [{ boxShadow }, { boxShadow: LIFTED, offset: 0.2 }, { boxShadow: LIFTED, offset: 0.6 }, { boxShadow }]);
  }

  /** What is in hand now. It came from a tile or a line, was here already, or comes back to where it was answered. */
  private takes(one: Item, old: Was | null, held: Was | null, goesOn: boolean, gone: Was[]): void {
    if (!held) return this.appears(one);
    this.raise(one.outer, 4);
    if (one.kind === 'calm' || held.kind === 'calm') return this.lifts(one, held, gone);
    if (old?.kind === 'hand') return this.asksNext(one, old);
    const stage = this.shade(one.outer, one.ground, held.box, one.box, one.ground, EVEN);
    stage.dataset.flight = 'stage';
    // What comes back to the place lies under what leaves it.
    const pit = this.flight(one.outer, old ? one.ground : null);
    this.lay(pit, one.box, one.outer);
    Object.assign(pit.style, { overflow: 'clip', borderRadius: getComputedStyle(one.ground).borderRadius });
    // What was in hand: answered, it leaves as it is. Put aside for another, it goes to its own tile, which `lets` shows outside.
    if (!goesOn) {
      this.lay(held.copy, held.box, pit, one.box);
      Object.assign(held.copy.style, { background: 'none', boxShadow: 'none' });
      pit.append(held.copy);
      for (const part of [...held.copy.children] as HTMLElement[]) this.plays(part, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateY(-${UP}px)` }], ANSWERED, 'cubic-bezier(.3,.1,.8,.8)');
    }
    if (!old) {
      this.bare(one.ground);
      for (const leaf of one.leaves) {
        const node = leaf.kind === 'box' ? this.shade(leaf.node, leaf.node.firstElementChild, leaf.box, leaf.box, leaf.node, EVEN) : leaf.node;
        if (leaf.kind === 'box') this.bare(leaf.node);
        this.plays(node, [{ opacity: 0.3 }, { opacity: 1 }], [0, 110]);
      }
      return;
    }
    const pairs = twinsOf(one, old, this.rtl, true);
    // A line that had no number: the tile's top goes ahead, so that the number comes up in the tile and not over its edge.
    const bare = one.leaves.some((leaf) => pairs.has(leaf) && !pairs.get(leaf)!.twin && !pairs.get(leaf)!.says);
    const pace: Pace = { ...edgeFirst(old.box, one.box, true), ...(bare ? { t: [0, 275], words: ALL } : {}) };
    // It is a tile of its own on its way over the place, so what it comes over is covered and never read through it.
    const cover = this.shade(pit, null, old.box, one.box, one.ground, pace, one.box);
    cover.style.boxShadow = '0 0 34px rgba(0, 0, 0, 0.55)';
    this.newLook(one, old.box, pairs, { pace, stage: one.box });
    // Outside the place it is as it stood there, and it is seen only there.
    const outside = this.flight(this.root, null);
    const page = boxOf(this.root.parentElement!);
    Object.assign(outside.style, { inset: '0 auto auto 0', width: `${wide(page)}px`, height: `${high(page)}px`, zIndex: '5', clipPath: this.without(one, page) });
    this.oldLook(old, one.box, pairs, outside, null, { pace, whole: 'light', origin: page });
    // What it says in hand is on the light tile too, in that tile's ink, so that no word is one thing here and another there.
    const ink = old.leaves.find((leaf) => pairs.get(leaf)?.says === 'less')?.ink;
    const longer = one.leaves.filter((leaf) => pairs.get(leaf)?.says === 'more');
    if (!ink) return;
    for (const leaf of longer) {
      const node = this.lay(asItLooked(leaf.node), leaf.held, old.copy, old.box);
      for (const part of [node, ...node.querySelectorAll<HTMLElement>('*')]) part.style.color = ink;
      this.flight(old.copy, null, node);
      this.path({ ...leaf, node }, pairs.get(leaf)!, null, this.inner(pace));
    }
    // Words that it has no room beside go at once.
    for (const leaf of old.leaves) if (leaf.kind !== 'box' && !pairs.has(leaf) && longer.some((other) => near(leaf.box, this.placed(other, pairs.get(other)!)))) this.behind(old.copy, leaf.path).style.visibility = 'hidden';
  }

  /** What was in hand goes back to a tile or a line of its own: light outside the place, and dark while it is over it. */
  private lets(one: Item, old: Was, hand: Item | null): void {
    this.raise(one.outer, 3);
    const card = one.kind === 'line' ? this.card(one) : null;
    const pairs = twinsOf(old, card ?? one, this.rtl, true);
    const pace = edgeFirst(one.box, hand?.box ?? old.box, false);
    if (!hand || hand.kind !== 'hand') return this.newLook(one, old.box, pairs, { pace });
    const pit = ([...hand.outer.children] as HTMLElement[]).find((node) => node.dataset.flight === '')!;
    if (card) {
      this.keeps(card.outer, 'clipPath', this.without(hand, boxOf(this.root.parentElement!)));
      this.laysDown(card, one, old.box, pairs, pace);
    } else {
      this.newLook(one, old.box, pairs, { pace });
      this.keeps(one.outer, 'clipPath', this.without(hand, boxOf(one.outer)));
    }
    // It goes behind the next thing, where that comes the other way.
    this.oldLook(old, one.box, pairs, pit, pit.firstElementChild, { pace, whole: 'dark', origin: hand.box });
  }
  /** A line on its way from the place of the thing in hand, or from a tile, is a card of its own until it lies in its list. */
  private card(one: Item): Item {
    const page = this.root.parentElement!;
    const outer = this.flight(this.root, null);
    Object.assign(outer.style, { inset: '0 auto auto 0', width: `${page.offsetWidth}px`, height: `${page.offsetHeight}px`, zIndex: '3' });
    const ground = this.lay(asItLooked(one.ground), one.box, page);
    asPaper(ground);
    Object.assign(ground.style, { position: 'absolute', margin: '0', borderRadius: '20px', backgroundColor: this.paperOf(one.outer.closest(GROUND)!) });
    outer.append(ground);
    return { ...one, outer, ground, leaves: leavesOf(ground, true) };
  }
  /** The colour a tile is seen in, also while another ground is in the place of its own. */
  private paperOf = (ground: Element) => getComputedStyle(this.shades.get(ground) ?? ground).backgroundColor;
  private laysDown(card: Item, { outer }: Item, from: Box, pairs: Map<Leaf, At>, pace: Pace): void {
    this.newLook(card, from, pairs, { pace });
    this.stoodOff(card);
    this.plays(outer, [{ opacity: 0 }, { opacity: 0 }]);
  }

  /** The thing in hand has several parts, and the next of them comes up into its place: the heading and the rest stay. */
  private asksNext(one: Item, old: Was): void {
    const rest = <T extends Item>(of: T): T => ({ ...of, leaves: of.leaves.filter((leaf) => !leaf.scope) });
    const [now, then] = [rest(one), rest(old)];
    const pairs = twinsOf(then, now, this.rtl);
    this.newLook(now, old.box, pairs, { pace: EVEN });
    this.oldLook(then, one.box, pairs, one.outer, one.ground, { pace: EVEN });
    this.comesOver(one, old);
  }
  /** The next part comes up over the one that was answered, on the tile's own ground. The answered one lies still until it is covered. */
  private comesOver(one: Item, old: Was): void {
    const next = one.ground.querySelector<HTMLElement>('[data-scope]');
    const [asked, answered] = [one, old].map(({ leaves }) => leaves.filter((leaf) => leaf.scope).map((leaf) => leaf.box)) as [Box[], Box[]];
    if (!next || !asked.length || !answered.length) return;
    const at = boxOf(next);
    const t = Math.min(at.t, ...answered.map((box) => box.t)) - 12;
    const b = Math.max(...asked.map((box) => box.b), ...answered.map((box) => box.b)) + 8;
    const edge = (way: Way) => t + (b - t) * (1 - way('t'));
    const cover = this.shade(one.outer, one.ground, old.box, one.box, this.shades.get(one.ground)!, EVEN);
    this.plays(cover, framed(EVEN, (way) => {
      const tile = between(old.box, one.box, way);
      return { clipPath: `inset(${(edge(way) - tile.t).toFixed(2)}px 0 ${(tile.b - b).toFixed(2)}px)` };
    }));
    // What lies under it is a little darker where it ends, as under a tile that stands off it.
    const under = this.lay(this.flight(one.outer, one.ground), { ...one.box, t: t - EDGE, b: t }, one.outer);
    under.style.backgroundImage = 'linear-gradient(to top, rgba(0, 0, 0, 0.36), transparent)';
    this.plays(under, framed(EVEN, (way) => ({ transform: `translateY(${(edge(way) - t).toFixed(2)}px)` })));
    this.plays(under, [{ opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 1, offset: 0.65 }, { opacity: 0 }]);
    this.plays(next, framed(EVEN, (way) => {
      const by = (b - at.t) * (1 - way('t'));
      return { transform: `translateY(${by.toFixed(2)}px)`, clipPath: `inset(-20px -20px ${Math.max(0, at.b + by - b).toFixed(2)}px)` };
    }));
  }

  /**
   * The last thing is answered: it goes up like a blind, whole, with all that stood beside it, and the calm day is under it
   * already. Undone, it comes down again over the calm day.
   */
  private lifts(one: Item, held: Was, gone: Was[]): void {
    if (one.kind !== 'calm') {
      this.flight(this.root, this.root.firstElementChild, this.lay(held.copy, held.box, this.root.parentElement!));
      this.plays(held.copy, [{ opacity: 1 }, { opacity: 0 }], [200, 290]);
      this.comesDown(one, one);
      return;
    }
    const beside = gone.filter((old) => old.box.t < held.box.b - 40);
    const all = [held, ...beside];
    const area: Box = { l: Math.min(...all.map((old) => old.box.l)), r: Math.max(...all.map((old) => old.box.r)), t: held.box.t, b: Math.max(...all.map((old) => old.box.b)) };
    const slot = this.lay(this.flight(this.root, null), { ...area, b: area.b + 60 }, this.root.parentElement!);
    Object.assign(slot.style, { zIndex: '5', overflow: 'clip', borderRadius: '28px 28px 0 0' });
    for (const { copy, box, leaves } of all) {
      this.flight(slot, null, this.lay(copy, box, slot, area));
      copy.style.boxShadow = LIFTED;
      // Empty paper at its foot goes first, so that what is still seen of it always holds words.
      const foot = Math.max(...leaves.map((leaf) => leaf.box.b)) + 28;
      if (foot < box.b - 40) this.plays(copy, [{ clipPath: 'inset(0 round 28px)' }, { clipPath: `inset(0 0 ${(box.b - foot).toFixed(1)}px round 28px)` }], [0, 130], 'ease-in-out');
      this.plays(copy, [{ transform: 'none' }, { transform: `translateY(${-high(area) - 40}px)` }], [0, 265], 'cubic-bezier(.45,0,.8,.65)');
    }
    this.newLook({ ...one, leaves: [] }, { ...held.box, l: Math.min(one.box.l, area.l), r: Math.max(one.box.r, area.r) }, new Map(), { pace: EVEN });
  }

  private comesDown({ outer, ground, box }: Item, hand: Item): void {
    this.keeps(outer, 'clipPath', `inset(${(hand.box.t - box.t).toFixed(1)}px -60px -60px)`);
    const { boxShadow } = getComputedStyle(ground);
    this.plays(ground, [{ boxShadow: LIFTED }, { boxShadow: LIFTED, offset: 0.7 }, { boxShadow }]);
    this.plays(ground, framed(EVEN, (way) => ({ transform: `translateY(${(-high(hand.box) * (1 - way('t'))).toFixed(2)}px)` })));
  }

  /** A tile that wasn't on the page comes where it will stand, whole. */
  private appears(one: Item): void {
    if (one.kind === 'line' || one.kind === 'plain') return void this.plays(one.outer, [{ opacity: 0 }, { opacity: 1 }], COMES);
    this.plays(one.outer, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], COMES, 'cubic-bezier(.2,.7,.2,1)');
  }

  /** One that has no place any more goes, whole. */
  private goesOut(old: Was): void {
    this.lay(old.copy, old.box, this.root.parentElement!);
    this.flight(this.root, null, old.copy);
    this.plays(old.copy, [{ opacity: 1 }, { opacity: 0 }], LEAVES);
  }

  /** A tile becomes a line in the list again: its words go to the line's. */
  private folds(one: Item, old: Was): void {
    const card = this.card(one);
    const pairs = twinsOf(old, card, this.rtl, true);
    this.laysDown(card, one, old.box, pairs, EVEN);
    this.oldLook(old, one.box, pairs, card.outer, card.ground, { pace: EVEN });
  }

  /* ---- the two looks of one thing ---- */

  /** As it is now, from where it stood: its ground, and each part of it. `stage`: seen only in there. */
  private newLook(one: Item, from: Box, pairs: Map<Leaf, At>, how: How): void {
    if (!how.stage) this.shade(one.outer, one.ground, from, one.box, one.ground, how.pace);
    this.bare(one.ground);
    this.clips(one.ground, one.box, from, one.box, how.pace, how.stage);
    // What is new waits until the words above it stand in the lines that they keep.
    const longer = (leaf: Leaf, at?: At) => !!at?.twin && high(at.twin.box) / at.ky > high(leaf.box) + 4;
    const room = Math.max(...one.leaves.map((leaf) => (longer(leaf, pairs.get(leaf)) ? this.fitsAt(leaf, pairs.get(leaf)!, from, one.box, how) * GOES : 0)), 0);
    const joins = [Math.min(200, Math.max(JOINS[0], room)), Math.min(GOES, Math.max(JOINS[1], room + 100))] as const;
    // A button that the other look didn't have comes whole: under a pointer it has a ground that nobody knew of.
    const whole = new Set<Element>();
    for (const leaf of one.leaves) {
      const button = leaf.act && leaf.node.closest<HTMLElement>(BUTTON);
      if (!button || one.leaves.some((other) => pairs.has(other) && button.contains(other.node))) this.moves(leaf, pairs.get(leaf) ?? null, from, one.box, how, pairs.has(leaf) ? joins : this.after(this.passes(leaf, one, from, pairs, how), joins), one.ground);
      else if (!whole.has(button)) this.moves({ ...leaf, node: button, kind: 'whole' }, null, from, one.box, how, joins);
      if (button) whole.add(button);
    }
  }

  private after = (ms: number, [from, to]: Span): Span => [Math.max(from, ms), Math.min(GOES, Math.max(to, ms + 80))];
  /** Until when words on their way to their own place go through the place of this one, which wasn't there before. */
  private passes(leaf: Leaf, { leaves, box }: Item, from: Box, pairs: Map<Leaf, At>, { pace }: How): number {
    const inner = this.inner(pace);
    let last = 0;
    for (const other of leaves) {
      const at = pairs.get(other);
      if (!at || other.kind === 'box' || other.box.l > leaf.box.r || leaf.box.l > other.box.r) continue;
      for (let ms = last; ms < GOES; ms += 8) {
        const way = wayAt(ms, inner.t);
        const [here, there] = [leaf.box.t + (from.t - box.t) * (1 - way), at.y + (other.box.t - at.y) * way];
        if (there < here + high(leaf.box) - 3 && here < there + high(other.box) * (at.ky + (1 - at.ky) * way) - 3) last = ms + 8;
      }
    }
    return Math.min(last, GOES - 60);
  }

  private moves(leaf: Leaf, at: At | null, from: Box, to: Box, how: How, joins: Span = JOINS, ground?: HTMLElement): void {
    const [dx, dy] = [this.start(from) - this.start(to), from.t - to.t];
    const inner = this.inner(how.pace);
    const when = leaf.act === 'go' ? GO : leaf.act ? ACTS : joins;
    if (leaf.kind === 'box') {
      const shade = this.shade(leaf.node, leaf.node.firstElementChild, at ? this.boxAt(leaf, at) : shifted(leaf.box, dx, dy), leaf.box, leaf.node, inner, undefined, undefined, at?.twin ? this.turn(at.twin.box, leaf.box, from, to) : null);
      this.bare(leaf.node);
      if (!at) this.plays(shade, [{ opacity: 0 }, { opacity: 1 }], when);
      return;
    }
    if (!at) {
      this.plays(leaf.node, [{ opacity: 0 }, { opacity: 1 }], when);
      if (Math.hypot(dx, dy) > 0.5) this.plays(leaf.node, this.slide(dx, dy, inner));
      return;
    }
    const turn = at.twin ? this.turn(at.twin.box, leaf.box, from, to) : null;
    this.path(leaf, at, null, inner, turn);
    // A line has no number: its number comes with it.
    if (!at.twin && !at.says) return void this.plays(leaf.node, [{ opacity: 0 }, { opacity: 1 }], [70, 160]);
    const fits = this.fitsAt(leaf, at, from, to, how);
    if (!fits) return;
    this.plays(leaf.node, [{ opacity: 0 }, { opacity: 0, offset: fits }, { opacity: 1, offset: fits }, { opacity: 1 }], ALL, 'linear');
    if (!how.stage || !ground) return;
    // On the dark place nothing else holds its words: until there is room they stand in lines as short as they were.
    const short = asItLooked(leaf.node);
    this.lay(short, { ...leaf.held, ...(this.rtl ? { l: leaf.held.r - wide(at.twin!.held) / at.kx } : { r: leaf.held.l + wide(at.twin!.held) / at.kx }) }, ground, to);
    this.flight(ground, null, short);
    short.style.height = 'auto';
    this.path({ ...leaf, node: short }, at, null, inner, turn);
    this.plays(short, [{ opacity: 1 }, { opacity: 1, offset: fits }, { opacity: 0, offset: fits }, { opacity: 0 }], ALL, 'linear');
  }

  /**
   * As it stood, on its way to where it stands: what the new look can't show yet and what is no longer in it. `whole`: all of
   * it, where the new look isn't seen, on light paper or on the dark place.
   */
  private oldLook(old: Was, to: Box, pairs: Map<Leaf, At>, into: HTMLElement, ahead: Element | null, { pace, whole, origin }: How & { whole?: 'light' | 'dark'; origin?: Box }): void {
    const { copy } = old;
    this.lay(copy, old.box, into, origin);
    this.flight(into, ahead, copy);
    if (whole) {
      if (old.kind === 'line') Object.assign(copy.style, { backgroundColor: old.paper, borderRadius: '28px' });
      // Beside it and not in it, where what it is cut to would cut its shadow too.
      const shade = this.shade(into, copy, old.box, to, copy, pace, origin, whole === 'dark' ? null : LIFTED);
      // On the place of the thing in hand it isn't seen any more, not even at the corners.
      if (whole === 'light') this.plays(shade, [{ opacity: 1 }, { opacity: 0 }], [240, GOES]);
    }
    Object.assign(copy.style, { background: 'none', boxShadow: 'none', borderColor: 'transparent', overflow: 'visible' });
    this.clips(copy, old.box, old.box, to, pace);
    const [dx, dy] = [this.start(to) - this.start(old.box), to.t - old.box.t];
    const inner = this.inner(pace);
    const before = new Map<Leaf, { x: number; y: number }>();
    let last: { x: number; y: number } | undefined;
    for (const leaf of old.leaves) {
      const at = pairs.get(leaf);
      if (at && leaf.kind === 'text') last = { x: at.x - this.start(leaf.box), y: at.y - leaf.box.t };
      else if (last) before.set(leaf, last);
    }
    for (const { leaf, node } of old.leaves.map((leaf) => ({ leaf, node: this.behind(copy, leaf.path) }))) {
      const at = pairs.get(leaf);
      // What has no place in the other look keeps its own under the words it belongs to, wherever these go.
      const by = (whole ? before.get(leaf) : undefined) ?? { x: dx, y: dy };
      if (leaf.kind === 'box') {
        if (!at || whole) {
          const shade = this.shade(node, node.firstElementChild, leaf.box, at ? this.boxAt(leaf, at) : shifted(leaf.box, by.x, by.y), node, inner, undefined, undefined, at?.twin ? this.turn(leaf.box, at.twin.box, old.box, to) : null);
          if (!at) this.plays(shade, [{ opacity: 1 }, { opacity: 0 }], LEAVES);
        }
        this.bare(node);
        continue;
      }
      if (!at) {
        // What has no room here goes with the tile.
        this.plays(node, this.away(by.x, by.y, inner));
        this.plays(node, [{ opacity: 1 }, { opacity: 0 }], LEAVES);
        continue;
      }
      const fits = at.says === 'less' ? 0 : whole ? 1 : at.twin ? (this.fits.get(at.twin) ?? 0) : 0;
      if (!fits) {
        node.style.visibility = 'hidden';
        continue;
      }
      // A line has no number: it goes before the tile's top has come down to it.
      if (!at.twin && !at.says) this.plays(node, [{ opacity: 1 }, { opacity: 0 }], [0, 80]);
      this.path({ ...leaf, node }, null, at, inner, at.twin ? this.turn(leaf.box, at.twin.box, old.box, to) : null);
      if (fits < 1) this.plays(node, [{ opacity: 1 }, { opacity: 1, offset: fits }, { opacity: 0, offset: fits }, { opacity: 0 }], ALL, 'linear');
    }
  }

  /** The copy's own part at a way through it. A ground that was laid in it isn't counted. */
  private behind(copy: HTMLElement, path: string): HTMLElement {
    let node = copy;
    for (const i of path.split('/').slice(1)) node = ([...node.children] as HTMLElement[]).filter((one) => one.dataset.flight === undefined)[Number(i)]!;
    return node;
  }

  /** When new words have room for the first time, so that until then the old are seen. */
  private readonly fits = new WeakMap<Leaf, number>();
  /** How far along the tile has room for the words as they stand in it now. */
  private fitsAt(leaf: Leaf, at: At, from: Box, to: Box, { pace, stage }: How): number {
    const { twin } = at;
    if (!twin || leaf.kind === 'art' || (leaf.kind === 'text' && Math.abs(wide(leaf.box) - wide(twin.box) * at.kx ** -1) < 1)) return 0;
    const begins: Side = this.rtl ? 'r' : 'l';
    const room = Math.min(12, this.rtl ? leaf.box.l - to.l : to.r - leaf.box.r);
    let fits = 0;
    for (let ms = 0; ms <= GOES; ms += 8) {
      const way = (side: Side) => wayAt(ms, pace[side]);
      const tile = between(from, to, way);
      const x = at.x + (this.start(leaf.box) - at.x) * way(begins);
      const far = wide(leaf.box) * (at.kx + (1 - at.kx) * way(begins));
      if (this.rtl ? x - far >= Math.max(tile.l, stage?.l ?? -Infinity) + room : x + far <= Math.min(tile.r, stage?.r ?? Infinity) - room) break;
      fits = Math.min(1, (ms + 8) / GOES);
    }
    this.fits.set(leaf, fits);
    return fits;
  }

  /* ---- the hand's own tools ---- */

  /** The corner a line begins at. */
  private start = (box: Box) => startOf(box, this.rtl);
  private boxAt(leaf: Leaf, at: At): Box {
    return at.twin ? at.twin.box : shifted(leaf.box, at.x - this.start(leaf.box), at.y - leaf.box.t);
  }

  /** What it takes of the other look. */
  private placed({ box }: Leaf, { x, y, kx, ky }: At): Box {
    const across = wide(box) * kx;
    return { l: this.rtl ? x - across : x, r: this.rtl ? x : x + across, t: y, b: y + high(box) * ky };
  }

  private slide = (dx: number, dy: number, pace: Pace): Keyframe[] => framed(pace, (way) => ({ transform: `translate(${(dx * (1 - way(this.rtl ? 'r' : 'l'))).toFixed(2)}px, ${(dy * (1 - way('t'))).toFixed(2)}px)` }));

  private away = (dx: number, dy: number, pace: Pace): Keyframe[] => framed(pace, (way) => ({ transform: `translate(${(dx * way(this.rtl ? 'r' : 'l')).toFixed(2)}px, ${(dy * way('t')).toFixed(2)}px)` }));

  /** What is in a tile goes with the corner its words begin at, whatever the tile's other edges do. */
  private inner(pace: Pace): Pace {
    const along = this.rtl ? pace.r : pace.l;
    const down = pace.words ?? pace.t;
    return { l: along, r: along, t: down, b: down };
  }

  private turn(from: Box, to: Box, tileFrom: Box, tileTo: Box): Turn | null {
    const by = { x: this.start(tileFrom) - this.start(tileTo), y: tileFrom.t - tileTo.t };
    const [x, y] = [this.start(from) - this.start(to) - by.x, from.t - to.t - by.y];
    if (Math.abs(x) < 60 || Math.abs(y) < 24) return null;
    const [soon, late]: [Span, Span] = [[0, 165], [105, GOES]];
    return { by, pace: y < 0 ? { l: late, r: late, t: soon, b: soon } : { l: soon, r: soon, t: late, b: late } };
  }

  /** A part on its way from its place in the other look, or to it. */
  private path({ node, box, held, kind }: Leaf, from: At | null, to: At | null, pace: Pace, turn: Turn | null = null): void {
    const side: Side = this.rtl ? 'r' : 'l';
    const [a, b] = [from, to].map((at) => (at ? [at.x - this.start(box), at.y - box.t, at.kx, at.ky] : [0, 0, 1, 1])) as [number[], number[]];
    const on = (i: number, way: number) => a[i]! + (b[i]! - a[i]!) * way;
    this.keeps(node, 'transformOrigin', `${(this.start(box) - held.l).toFixed(2)}px ${(box.t - held.t).toFixed(2)}px`);
    this.plays(node, framed(pace, (way, ms) => ({ transform: `translate(${mid(a[0]!, b[0]!, side, way, ms, turn).toFixed(2)}px, ${mid(a[1]!, b[1]!, 't', way, ms, turn).toFixed(2)}px) scale(${on(2, way(side)).toFixed(4)}, ${on(3, way(kind === 'art' ? 't' : side)).toFixed(4)})` })));
  }

  /** All of the page but the place of the thing in hand. */
  private without(hand: Item, from: Box): string {
    const c = parseFloat(getComputedStyle(hand.ground).borderTopLeftRadius) || 0;
    const { l, t, r, b } = shifted(hand.box, -from.l, -from.t);
    const corner = (x: number, y: number) => `A${c} ${c} 0 0 1 ${at(x, y)}`;
    const at = (x: number, y: number) => `${x.toFixed(2)} ${y.toFixed(2)}`;
    return `path(evenodd, "M-9999 -9999H9999V9999H-9999Z M${at(l + c, t)}L${at(r - c, t)}${corner(r, t + c)}L${at(r, b - c)}${corner(r - c, b)}L${at(l + c, b)}${corner(l, b - c)}L${at(l, t + c)}${corner(l + c, t)}Z")`;
  }
}
