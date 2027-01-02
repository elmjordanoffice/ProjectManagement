/**
 * What is seen between two states of the morning, in a browser. The page is what it is from the first frame: only how it is
 * seen comes after. A thing is one box with one ground on its whole way: it goes straight from where it stood to where it
 * stands, or round the corner of what is in its way, turns dark or light as a whole as it sets out, and its words are drawn only
 * while they lie in it. One that would still have to cross another lies in its own place instead, and what goes from over it
 * uncovers it. What stood where another comes to is there until that covers it, so the place is never empty.
 */
import { asItLooked } from '../../kit/parts/looked';
import { BUTTON, GROUND, leavesOf, type At, type Item, type Kind, type Leaf } from './looks';
import { lookOf, Stage, type Look } from './stage';
import { twinsOf } from './twins';
import { between, boxOf, common, framed, goneBy, GOES, high, mid, routes, shifted, startOf, wayOn, wide, type Bend, type Box, type Goes, type Span, type Turn, type Way } from './ways';

/** From when to when: what leaves, what comes with a tile, a tile that is new, and what there is to do, the orange button last of all. */
const LEAVES: Span = [0, 95];
const JOINS: Span = [130, 245];
const COMES: Span = [130, 290];
const ACTS: Span = [170, 280];
const GO: Span = [210, 316];
/** All of it is over by now, also what had no room before. */
const LAST = 340;
/** A ground turns from light to dark, or back, in the whole box at once. The words on it turn when both inks are read as well on it. */
const TURNS: Span = [0, 105];
const INK = { dark: 60, light: 45 } as const;
/** Words that aren't said any more have gone before the ground under them has turned. */
const UNSAID = 55;
/** In a box that stays where it is, the next heading comes as soon as the last one has gone. The rest of the old look is read until then, and what comes to its place waits for that. */
const SWAPS: Span = [40, 130];
const STILL = 120;
/** What was answered is read until the next thing reaches it, and never half under it. */
const ANSWERED = [40, 190] as const;
/** Words have gone this long before what covers them is there. */
const BEFORE = 16;
/** A tile that goes over others stands off them as long as it does; over the dark place too, where a shade alone isn't seen. */
const LIFTED = '0 12px 36px rgba(10, 12, 24, 0.24), 0 0 34px rgba(0, 0, 0, 0.3)';
/** One light tile that goes from over another has an edge as long as they lie on each other. */
const OFF = '0 8px 28px rgba(10, 12, 24, 0.16), 0 0 14px rgba(10, 12, 24, 0.1)';
/** A line that goes as a card has this much paper beside its words, or the card's round corners would cut them. */
const BESIDE = 16;
const PAPER = { backgroundImage: 'none', borderRadius: '28px', boxShadow: 'none', borderStyle: 'none', borderWidth: '0px', borderColor: 'transparent' };

/** A thing as it stood: a copy of it, and how the ground was painted that it stood on. */
interface Was extends Item {
  copy: HTMLElement;
  look: Look;
}
export interface Snap {
  items: Map<string, Was>;
}

/** Whether the one would be read through the other as it sets out. */
const near = (a: Box, b: Box) => a.l < b.r + 6 && b.l < a.r + 44 && a.t < b.b + 4 && b.t < a.b + 4;
const meets = (a: Box, b: Box) => wide(common(a, b)) > 2 && high(common(a, b)) > 3;
const cardOf = (b: Box): Box => ({ ...b, l: b.l - BESIDE, r: b.r + BESIDE });
const asPaper = (line: HTMLElement) => Object.assign(line.style, { boxSizing: 'border-box', paddingInline: `${BESIDE}px`, borderColor: 'transparent' });
const isIn = (leaf: Leaf, box: Leaf) => leaf !== box && leaf.path.startsWith(`${box.path}/`);

export class Passing extends Stage {
  private rtl = false;
  /** What is still seen while the page finds its sizes: a drawing knows its own only once it has been laid out. */
  private holds: { was: Snap; frame: number } | null = null;

  private seen = (node: Element): Element => this.shades.get(node) ?? node;

  private items(): Item[] {
    const all = [...this.root.querySelectorAll<HTMLElement>('[data-kept]')].filter((node) => !node.closest('[data-flight]'));
    return all.flatMap((node): Item[] => {
      const { kept: id, as } = node.dataset as { kept: string; as: Kind };
      // The rule over a line goes with it.
      const outer = as === 'line' ? (node.closest<HTMLElement>('[role="listitem"]') ?? node) : getComputedStyle(node).display === 'contents' ? (([...node.children] as HTMLElement[]).find((one) => as === 'plain' || !!one.querySelector(GROUND)) ?? null) : node;
      if (!outer) return [];
      const ground = as === 'line' || as === 'plain' ? outer : outer.querySelector<HTMLElement>(GROUND)!;
      const box = boxOf(this.seen(ground));
      return [{ id: `${as === 'plain' ? 'plain:' : ''}${id}`, kind: as, outer, ground, box: as === 'line' ? cardOf(box) : box, leaves: as === 'plain' ? [] : leavesOf(ground, as === 'line') }];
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
    const paper = (line: HTMLElement): Look => ({ ...PAPER, backgroundColor: getComputedStyle(this.seen(line.closest(GROUND) ?? line)).backgroundColor });
    const items = this.items().map((one) => ({
      ...one,
      look: one.kind === 'line' ? paper(one.outer) : lookOf(this.seen(one.ground)),
      leaves: one.leaves.map((leaf) => (leaf.kind === 'box' ? { ...leaf, box: boxOf(this.seen(leaf.node)) } : leaf)),
    }));
    this.ends();
    const copied = ({ kind, ground }: Item) => {
      const copy = asItLooked(ground);
      if (kind === 'line') {
        asPaper(copy);
        // The pointer's own line under the words stays with the page.
        for (const part of copy.querySelectorAll<HTMLElement>('*')) part.style.textDecorationLine = 'none';
      } else for (const line of copy.querySelectorAll<HTMLElement>('[role="listitem"]:has(> [data-as="line"])')) line.style.visibility = 'hidden';
      return copy;
    };
    return { items: new Map(items.map((one) => [one.id, { ...one, copy: copied(one) }])) };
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
      if (scrolled) this.plays(scrolled.page, this.slide(0, -scrolled.by));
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
    const first = (items: Iterable<Item>) => [...items].find(({ kind }) => kind === 'hand' || kind === 'calm');
    const hand = first(now) ?? null;
    const held = (first(was.items.values()) as Was | undefined) ?? null;
    const before = (one: Item) => was.items.get(one.id) ?? null;
    /** Where the next thing comes from, if it was on the page. */
    const from = hand && before(hand);
    const comes = held && hand?.kind === 'hand' && from && from.kind !== 'hand' ? from : null;
    const tiles = new Map<Item, Goes>(now.filter(({ kind }) => kind === 'tile').map((one) => [one, [before(one)?.kind === 'tile' ? before(one)!.box : one.box, one.box]]));
    /** What was in hand has a place of its own again. It goes there from over the next thing, which lies in its own place by then. */
    const back = comes ? null : (now.find((one) => one !== hand && before(one)?.kind === 'hand') ?? null);
    const past: Goes[] = held && hand ? (back ? [[hand.box, hand.box], [held.box, back.box]] : [[held.box, hand.box]]) : [];
    const ways = routes(tiles, past);
    const stays = (one: Item) => !!before(one) && before(one)!.kind === one.kind && (one.kind !== 'tile' || ways.has(one));
    // What goes from over the place of another uncovers it: the next thing, the one that was in hand, or a tile that moves on.
    const over = [comes, held, ...now.filter((one) => one.kind === 'tile' && stays(one)).map(before)].flatMap((one) => one?.box ?? []);
    const drawn = new Set<Was>();
    /** The tiles that aren't there any more, or that come up in another place: what comes where one of them stood takes its ground. */
    const gone = [...was.items.values()].filter((old) => old.kind === 'tile' && old !== comes && !now.some((one) => one.id === old.id && stays(one)));
    /** What goes by on its way. What leaves where it stood has gone before that. */
    const goes = now.flatMap((one): Goes[] => (one === hand ? (comes ? [[comes.box, one.box]] : []) : one.kind === 'tile' && stays(one) ? [ways.get(one)!] : one === back && one.kind === 'tile' ? [[held!.box, one.box]] : []));
    for (const one of now) {
      const old = before(one);
      if (one === hand) this.takes(one, old, held, comes);
      else if (old?.kind === 'hand') {
        if (comes || !hand) drawn.add(this.comesUp(one, over, gone, goes) ?? old);
        else this.lets(one, old);
      } else if (old && stays(one)) {
        this.travels(one, old, ways.get(one)?.[2], now.some((other) => other !== hand && other.kind === 'tile' && !stays(other) && meets(old.box, other.box)));
        drawn.add(old);
      } else {
        const instead = this.comesUp(one, over, gone, goes);
        if (instead) drawn.add(instead);
      }
    }
    for (const old of was.items.values()) if (old !== held && old !== comes && !drawn.has(old) && old.kind !== 'plain') this.goesOut(old, goes);
    if (held && !hand) this.goesOut(held, goes);
    const said = this.root.ownerDocument.querySelector<HTMLElement>('[data-said]');
    for (const one of said?.children ?? []) this.plays(one, [{ opacity: 0.2, transform: 'translateY(5px)' }, { opacity: 1, transform: 'none' }], [0, 150], 'cubic-bezier(.2,.7,.2,1)');
  }

  /* ---- what each of them does ---- */

  /** What is in hand now. It comes from a tile or a line, is the same with its next part, lies where it was answered, or takes the place of what isn't there any more. */
  private takes(one: Item, old: Was | null, held: Was | null, comes: Was | null): void {
    if (!held) return void this.comesUp(one, []);
    if (comes) {
      this.answered(held, one.box, [comes.box, one.box]);
      this.raise(one.outer, 4);
      this.turns(one, [comes.box, one.box], comes, twinsOf(one, comes, this.rtl, true));
      return this.standsOff(one);
    }
    if (old?.kind === one.kind) {
      // The thing in hand has several parts, and the next of them comes into its place: the heading and the rest stay.
      const rest = <T extends Item>(of: T): T => ({ ...of, leaves: of.leaves.filter((leaf) => !leaf.scope) });
      return this.turns(one, [old.box, one.box], old, twinsOf(rest(old), rest(one), this.rtl), SWAPS);
    }
    if (this.root.querySelector(`[data-kept="${CSS.escape(held.id)}"]`)) return void this.comesUp(one, [held.box]);
    // The last thing is answered and the calm day comes, or that is undone: it is the same box.
    this.raise(one.outer, 4);
    this.turns(one, [held.box, one.box], held, new Map(), SWAPS);
  }

  /** What was answered lies under the next thing. It leaves as that comes over it, and what the place has no more room for leaves first. */
  private answered(held: Was, to: Box, next: Goes): void {
    const page = this.root.parentElement!;
    const under = this.flight(this.root, null);
    Object.assign(under.style, { inset: '0 auto auto 0', width: `${page.offsetWidth}px`, height: `${page.offsetHeight}px`, zIndex: '2' });
    const origin = boxOf(page);
    this.shade(under, null, held.box, to, held.look, { origin });
    this.lay(held.copy, held.box, under, origin);
    this.flight(under, null, held.copy);
    this.unground(held.copy);
    for (const leaf of held.leaves) {
      if (held.leaves.some((box) => box.kind === 'box' && isIn(leaf, box))) continue;
      const covered = this.first((ms) => {
        const on = common(goneBy(next, ms), leaf.box);
        return wide(on) > -4 && high(on) > 0;
      });
      const until = Math.min(this.within(() => leaf.box, [held.box, to]).until, Math.min(ANSWERED[1], Math.max(ANSWERED[0], covered - BEFORE)));
      this.plays(this.behind(held.copy, leaf.path), [{ opacity: 1 }, { opacity: 0 }], [0, Math.max(until, 24)], 'cubic-bezier(.4,0,.8,.6)');
    }
  }

  /** What was in hand goes back to a tile or a line of its own, from over what lies in its place again. */
  private lets(one: Item, old: Was): void {
    if (one.kind !== 'line') {
      this.raise(one.outer, 4);
      this.turns(one, [old.box, one.box], old, twinsOf(old, one, this.rtl, true));
      return this.standsOff(one);
    }
    // Until it lies in its list it is a card of its own.
    const page = this.root.parentElement!;
    const outer = this.flight(this.root, null);
    Object.assign(outer.style, { inset: '0 auto auto 0', width: `${page.offsetWidth}px`, height: `${page.offsetHeight}px`, zIndex: '4' });
    const ground = this.lay(asItLooked(one.ground), one.box, page);
    asPaper(ground);
    Object.assign(ground.style, { position: 'absolute', margin: '0', borderRadius: '20px', backgroundColor: getComputedStyle(this.seen(one.outer.closest(GROUND)!)).backgroundColor });
    outer.append(ground);
    const card = { ...one, outer, ground, leaves: leavesOf(ground, true) };
    this.turns(card, [old.box, card.box], old, twinsOf(old, card, this.rtl, true));
    this.standsOff(card);
    this.plays(one.outer, [{ opacity: 0 }, { opacity: 0 }]);
  }

  /** It stays: as it is where only its place is another, and part by part where its shape is. What goes from `over` another has an edge to be told by. */
  private travels(one: Item, old: Was, bend: Bend | null = null, over = false): void {
    const [dx, dy] = [this.start(old.box) - this.start(one.box), old.box.t - one.box.t];
    const same = Math.abs(wide(one.box) - wide(old.box)) < 1 && Math.abs(high(one.box) - high(old.box)) < 1;
    this.raise(one.outer, 1);
    if (one.kind === 'tile' && !same) this.turns(one, [old.box, one.box, bend], old, twinsOf(old, one, this.rtl));
    else if (Math.hypot(dx, dy) > 0.5) this.plays(one.outer, this.slide(dx, dy, bend));
    if (one.kind === 'tile' && (over || Math.abs(dx) > 40)) this.standsOff(one, OFF);
  }

  /**
   * It comes in its own place, whole. Under what goes from `over` it, it lies there from the first moment and is uncovered.
   * Where one of the `gone` stood it is that one's tile with other words on it, and gives that one back, for the two are drawn as
   * one. Where nothing was it comes up.
   */
  private comesUp(one: Item, over: readonly Box[], gone: readonly Was[] = [], by: readonly Goes[] = []): Was | null {
    if (one.kind === 'line' || one.kind === 'plain') {
      this.plays(one.outer, [{ opacity: 0 }, { opacity: 1 }], COMES);
      return null;
    }
    const [under] = over
      .map((box) => common(one.box, box))
      .filter((part) => wide(part) >= wide(one.box) / 2 && high(part) >= high(one.box) / 2)
      .sort((a, b) => wide(b) * high(b) - wide(a) * high(a));
    if (under) {
      if (wide(under) < wide(one.box) - 1 || high(under) < high(one.box) - 1) this.turns(one, [under, one.box], null, new Map(), [0, 0]);
      return null;
    }
    const size = (box: Box) => Math.max(0, wide(box)) * Math.max(0, high(box));
    const stood = gone.find(({ box }) => size(common(one.box, box)) >= Math.max(size(one.box), size(box)) / 2) ?? null;
    if (stood) this.turns(one, [stood.box, one.box], stood, new Map(), SWAPS, by);
    else this.plays(one.outer, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], COMES, 'cubic-bezier(.2,.7,.2,1)');
    return stood;
  }

  /**
   * One that isn't there any more goes where it stood, whole, and so does the old place of one that comes up in another. Where
   * another tile comes to lie over all of it, its ground is there until then, and each of its words until that one reaches it. No
   * word of it is half under what goes by.
   */
  private goesOut(old: Was, by: readonly Goes[]): void {
    this.lay(old.copy, old.box, this.root.parentElement!);
    this.flight(this.root, null, old.copy);
    const waits = old.kind !== 'line' && by.some(([, to]) => wide(common(to, old.box)) > wide(old.box) - 2 && high(common(to, old.box)) > high(old.box) - 2);
    if (!waits) this.plays(old.copy, [{ opacity: 1 }, { opacity: 0 }], LEAVES);
    for (const leaf of old.leaves) {
      if (waits && old.leaves.some((box) => box.kind === 'box' && isIn(leaf, box))) continue;
      const until = this.first((ms) => by.some((goes) => meets(goneBy(goes, ms), leaf.box))) - BEFORE;
      if (waits || until < LEAVES[1] - BEFORE) this.plays(this.behind(old.copy, leaf.path), [{ opacity: 1 }, { opacity: 0 }], [0, Math.max(until, 24)]);
    }
  }

  private standsOff({ ground }: Item, lifted = LIFTED): void {
    const seen = this.seen(ground);
    const { boxShadow } = getComputedStyle(seen);
    this.plays(seen, [{ boxShadow }, { boxShadow: lifted, offset: 0.2 }, { boxShadow: lifted, offset: 0.7 }, { boxShadow }]);
  }

  /* ---- one box, from its one look to its other ---- */

  /**
   * It goes from where it was seen to where it stands, as one box: one ground that fills it at every size, and on it
   * the words that both looks have, those of the old look as long as they are said, and those of the new one as soon as they lie
   * in the box. `joins`: when these come. `past`: what goes over it on its own way, before which its old words have gone. From the
   * first moment on nothing of its ground fades.
   */
  private turns(one: Item, goes: Goes, old: Was | null, pairs: Map<Leaf, At>, joins: Span = JOINS, past: readonly Goes[] = []): void {
    const { ground, outer } = one;
    const [from, to, bend] = goes;
    const look = lookOf(ground);
    const now = this.shade(outer, ground, from, to, look, { of: ground, bend });
    const turned = !!old && (old.look.backgroundColor !== look.backgroundColor || old.look.backgroundImage !== look.backgroundImage);
    // While the old ground is whole the new one isn't there yet, or its edge would be seen round the old one's corners.
    if (turned) this.plays(now, [{ opacity: 0 }, { opacity: 1 }], [0, 1]);
    if (turned) this.plays(this.shade(outer, ground, from, to, { ...old.look, boxShadow: 'none', borderColor: 'transparent' }, { bend }), [{ opacity: 1 }, { opacity: 0 }], TURNS);
    this.bare(ground);
    this.clips(ground, to, goes);
    const by = { x: this.start(from) - this.start(to), y: from.t - to.t };
    const ink = turned ? INK[one.kind === 'hand' ? 'dark' : 'light'] : null;

    // What both looks have goes from the one place to the other. Where it wouldn't lie in the box all the way, each look has its own.
    const drawn = this.parts(one, pairs);
    const since = new Map<Leaf, number>();
    for (const leaf of drawn) {
      const at = pairs.get(leaf);
      if (!at) continue;
      const turn = at.twin ? this.turn(at.twin.box, leaf.box, from, to) : null;
      const lies = this.within((way) => this.on(leaf, at, null, way, turn), goes).since;
      since.set(leaf, lies);
      // Words that are as wide as the new box wait for it, and are read as they stood until then.
      if (!lies || (at.twin && leaf.kind === 'text')) continue;
      // A button goes with the words on it, or neither does.
      for (const part of [leaf, ...drawn.filter((other) => isIn(other, leaf))]) {
        const twin = pairs.get(part)?.twin;
        pairs.delete(part);
        if (twin) pairs.delete(twin);
      }
    }
    const said = [...pairs].filter(([leaf, { says }]) => says === 'more' && one.leaves.includes(leaf)).map(([leaf]) => leaf);
    // Until when each part is seen that only the old look has. Two are never read through each other: what comes to its place waits until then.
    const there = (leaf: Leaf) => shifted(leaf.box, by.x, by.y);
    const heads = drawn.filter((leaf) => leaf.heading && !pairs.has(leaf));
    const until = new Map(
      (old?.leaves ?? [])
        .filter((leaf) => !pairs.has(leaf))
        .map((leaf) => {
          const { box } = old!.leaves.find((other) => other.kind === 'box' && isIn(leaf, other)) ?? leaf;
          const covered = this.first((ms) => past.some((goes) => meets(goneBy(goes, ms), box))) - BEFORE;
          return [leaf, Math.min(covered, joins !== SWAPS ? (ink ? UNSAID : LEAVES[1]) : heads.some((head) => meets(there(head), leaf.box)) ? UNSAID : STILL)];
        }),
    );

    const boxes = new Map<Leaf, number>();
    for (const leaf of drawn) {
      const at = pairs.get(leaf) ?? null;
      const turn = at?.twin ? this.turn(at.twin.box, leaf.box, from, to) : null;
      const { node } = leaf;
      if (at) {
        if (leaf.kind === 'box') {
          this.shade(node, node.firstElementChild, this.boxAt(leaf, at), leaf.box, lookOf(node), { of: node, turn, bend });
          this.bare(node);
          continue;
        }
        this.path(leaf, at, null, turn, bend);
        if (ink) this.inks(node, at.twin?.ink ?? old!.leaves.find((other) => pairs.get(other)?.says === 'less')?.ink ?? null, null, ink);
        // The number of a line that had none comes with it.
        if (!at.twin && !at.says) this.plays(node, [{ opacity: 0 }, { opacity: 1 }], [70, 160]);
        else this.shows(node, since.get(leaf)!);
        continue;
      }
      const first: At = { x: this.start(leaf.box) + by.x, y: leaf.box.t + by.y, kx: 1, ky: 1 };
      const when = !joins[1] ? joins : leaf.act === 'go' ? GO : leaf.act ? ACTS : joins;
      const held = [...boxes].filter(([box]) => isIn(leaf, box)).map(([, ms]) => ms);
      const lies = this.within((way) => this.on(leaf, first, null, way), goes).since;
      const free = [...until].filter(([other]) => meets(there(leaf), other.box)).map(([, ms]) => ms);
      const starts = Math.min(LAST - 60, Math.max(when[0], lies, ...held, ...free, joins[1] ? this.passes(leaf, one, goes, pairs) : 0));
      const span: Span = [starts, Math.min(LAST, Math.max(when[1], starts + 90))];
      const seen = leaf.kind === 'box' ? this.shade(node, node.firstElementChild, this.boxAt(leaf, first), leaf.box, lookOf(node), { of: node, bend }) : node;
      if (leaf.kind === 'box') {
        boxes.set(leaf, starts);
        this.bare(node);
      } else if (Math.hypot(by.x, by.y) > 0.5) this.plays(node, this.slide(by.x, by.y, bend));
      if (starts) this.plays(seen, [{ opacity: 0 }, { opacity: 1 }], span);
    }
    if (old) this.stood(old, one, bend, pairs, since, said, ink, until);
  }

  /** As it stood, on its way to where it stands: the words that the new look has no room for yet, and those that aren't said any more. */
  private stood(old: Was, { box: to, ground, outer, leaves }: Item, bend: Bend | null | undefined, pairs: Map<Leaf, At>, since: Map<Leaf, number>, said: Leaf[], ink: number | null, until: Map<Leaf, number>): void {
    const { copy, box: from } = old;
    this.lay(copy, from, outer);
    this.flight(outer, ground, copy);
    this.unground(copy);
    const by = { x: this.start(to) - this.start(from), y: to.t - from.t };
    const turned = leaves.find((leaf) => leaf.kind === 'text')?.ink ?? null;
    /** Where the new look's words are read from the first moment. */
    const news = [...pairs].flatMap(([leaf, at]) => (since.get(leaf) === 0 && leaf.kind === 'text' ? [this.placed(leaf, at)] : []));
    /** The buttons of the old look that have no room any more. */
    const none: Leaf[] = [];
    for (const { leaf, node } of old.leaves.map((leaf) => ({ leaf, node: this.behind(copy, leaf.path) }))) {
      const at = pairs.get(leaf);
      // A number that a line has nothing of goes like the rest.
      if (at?.twin || at?.says) {
        const turn = at.twin ? this.turn(leaf.box, at.twin.box, from, to) : null;
        const comes = at.says === 'less' ? Math.max(0, ...said.map((other) => since.get(other) ?? 0)) : at.twin && leaf.kind !== 'box' ? (since.get(at.twin) ?? 0) : 0;
        // It is read until then as long as it lies in the box.
        const seen = comes && Math.min(comes, Math.max(8, this.within((way) => this.on(leaf, null, at, way, turn), [from, to, bend]).until));
        if (leaf.kind === 'box') this.bare(node);
        else if (!seen) node.style.visibility = 'hidden';
        else {
          this.path({ ...leaf, node }, null, at, turn, bend);
          if (ink && ink < seen) this.inks(node, null, at.twin?.ink ?? said[0]!.ink, ink);
          this.shows(node, 0, seen);
        }
        continue;
      }
      // Beside words that are longer now, or that break into more lines, it has no room.
      if (none.some((box) => isIn(leaf, box)) || ((leaf.kind !== 'box' || leaf.act) && (said.some((other) => near(leaf.box, this.placed(other, pairs.get(other)!))) || news.some((other) => meets(leaf.box, other))))) {
        if (leaf.kind === 'box') none.push(leaf);
        node.style.visibility = 'hidden';
        continue;
      }
      const there: At = { x: this.start(leaf.box) + by.x, y: leaf.box.t + by.y, kx: 1, ky: 1 };
      const gone = Math.max(24, Math.min(until.get(leaf) ?? UNSAID, this.within((way) => this.on(leaf, null, there, way), [from, to, bend]).until));
      if (ink && ink < gone && leaf.kind === 'text') this.inks(node, null, turned, ink);
      const seen = leaf.kind === 'box' ? this.shade(node, node.firstElementChild, leaf.box, this.boxAt(leaf, there), lookOf(node), { bend }) : node;
      if (leaf.kind === 'box') this.bare(node);
      else this.plays(node, this.slide(by.x, by.y, bend, true));
      this.plays(seen, [{ opacity: 1 }, { opacity: 0 }], [0, gone]);
    }
  }

  /** What of a look goes by itself. A button that the other look didn't have goes whole: under a pointer it has a ground that nobody knew of. */
  private parts({ leaves }: Item, pairs: Map<Leaf, At>): Leaf[] {
    const whole = new Set<Element>();
    return leaves.flatMap((leaf) => {
      const button = leaf.act && leaf.node.closest<HTMLElement>(BUTTON);
      if (!button || leaves.some((other) => pairs.has(other) && button.contains(other.node))) return [leaf];
      if (whole.has(button)) return [];
      whole.add(button);
      const box = boxOf(button);
      return [{ ...leaf, node: button, kind: 'whole' as const, box, held: box }];
    });
  }

  /** From when on a part lies in the box it goes with until both have arrived, and until when it does as they set out. */
  private within(part: (way: Way) => Box, [from, to, bend]: Goes): { since: number; until: number } {
    const room = (ms: number) => {
      const way = wayOn(ms, bend);
      const [it, box] = [part(way), between(from, to, way)];
      return [it.l - box.l, it.t - box.t, box.r - it.r, box.b - it.b];
    };
    const [starts, ends] = [room(0), room(GOES)];
    // It keeps off the edge, though no further than it does at rest.
    const least = (rest: number[], other: number[]) => rest.map((side, i) => Math.min(8, side, other[i]! >= 0 ? other[i]! : 8) - 0.5);
    const lies = (ms: number, sides: number[]) => room(ms).every((side, i) => side >= sides[i]!);
    let [since, until] = [GOES, 0];
    for (const sides = least(ends, starts); since > 0 && lies(since - 8 < 4 ? 0 : since - 8, sides); ) since = since - 8 < 4 ? 0 : since - 8;
    for (const sides = least(starts, ends); until < GOES && lies(until + 8, sides); ) until += 8;
    return { since, until: Math.min(until, GOES) };
  }
  /** The first moment that something is so on the way. */
  private first(so: (ms: number) => boolean): number {
    for (let ms = 0; ms < GOES; ms += 8) if (so(ms)) return ms;
    return GOES;
  }

  /** Until when words on their way to their own place go through the place of this one, which wasn't there before. */
  private passes(leaf: Leaf, { leaves, box }: Item, [from, , bend]: Goes, pairs: Map<Leaf, At>): number {
    let last = 0;
    for (const other of leaves) {
      const at = pairs.get(other);
      if (!at || other.kind === 'box' || other.box.l > leaf.box.r || leaf.box.l > other.box.r) continue;
      for (let ms = last; ms < GOES; ms += 8) {
        const way = wayOn(ms, bend).y;
        const [here, there] = [leaf.box.t + (from.t - box.t) * (1 - way), at.y + (other.box.t - at.y) * way];
        if (there < here + high(leaf.box) - 3 && here < there + high(other.box) * (at.ky + (1 - at.ky) * way) - 3) last = ms + 8;
      }
    }
    return last;
  }

  /** The copy's own part at a way through it. A ground that was laid in it isn't counted. */
  private behind(copy: HTMLElement, path: string): HTMLElement {
    let node = copy;
    for (const i of path.split('/').slice(1)) node = ([...node.children] as HTMLElement[]).filter((one) => one.dataset.flight === undefined)[Number(i)]!;
    return node;
  }

  /* ---- the hand's own tools ---- */

  private unground = (copy: HTMLElement) => Object.assign(copy.style, { background: 'none', boxShadow: 'none', borderColor: 'transparent', overflow: 'visible' });

  /** Seen from one moment to another, and not before or after. */
  private shows(node: Element, from: number, to = GOES): void {
    if (from) this.plays(node, [{ opacity: 0 }, { opacity: 0, offset: from / GOES }, { opacity: 1, offset: from / GOES }, { opacity: 1 }]);
    if (to < GOES) this.plays(node, [{ opacity: 1 }, { opacity: 1, offset: to / GOES }, { opacity: 0, offset: to / GOES }, { opacity: 0 }]);
  }

  /** Words turn from one ink to the other with the ground under them. Where one of the two isn't given, it is their own. */
  private inks(node: HTMLElement, before: string | null, after: string | null, at: number): void {
    for (const part of [node, ...node.querySelectorAll<HTMLElement>('*')]) {
      const own = getComputedStyle(part).color;
      const [a, b] = [{ color: before ?? own }, { color: after ?? own }];
      this.plays(part, [a, { ...a, offset: at / GOES }, { ...b, offset: at / GOES }, b]);
    }
  }

  /** The corner a line begins at. */
  private start = (box: Box) => startOf(box, this.rtl);
  private boxAt(leaf: Leaf, at: At): Box {
    return at.twin ? at.twin.box : shifted(leaf.box, at.x - this.start(leaf.box), at.y - leaf.box.t);
  }

  /** What it takes of the other look. */
  private placed = (leaf: Leaf, at: At): Box => this.on(leaf, at, at, wayOn(0));

  /** Where a part is on its way from its place in the other look, or to it. */
  private on({ box, kind }: Leaf, from: At | null, to: At | null, way: Way, turn: Turn | null = null): Box {
    const its: At = { x: this.start(box), y: box.t, kx: 1, ky: 1 };
    const [a, b] = [from ?? its, to ?? its];
    const [x, y] = [mid(a.x, b.x, 'x', way, turn), mid(a.y, b.y, 'y', way, turn)];
    const across = wide(box) * (a.kx + (b.kx - a.kx) * way.x);
    // Letters are as wide as they are high at every size.
    const down = kind === 'text' ? way.x : way.y;
    return { l: this.rtl ? x - across : x, r: this.rtl ? x : x + across, t: y, b: y + high(box) * (a.ky + (b.ky - a.ky) * down) };
  }

  private slide = (dx: number, dy: number, bend: Bend | null = null, away = false): Keyframe[] =>
    framed(({ x, y }) => ({ transform: `translate(${(dx * (away ? x : 1 - x)).toFixed(2)}px, ${(dy * (away ? y : 1 - y)).toFixed(2)}px)` }), bend);

  private turn(from: Box, to: Box, tileFrom: Box, tileTo: Box): Turn | null {
    const by = { x: this.start(tileFrom) - this.start(tileTo), y: tileFrom.t - tileTo.t };
    const [x, y] = [this.start(from) - this.start(to) - by.x, from.t - to.t - by.y];
    if (Math.abs(x) < 60 || Math.abs(y) < 24) return null;
    const [soon, late]: [Span, Span] = [[0, 165], [105, GOES]];
    return { by, ...(y < 0 ? { x: late, y: soon } : { x: soon, y: late }) };
  }

  /** A part on its way from its place in the other look, or to it. */
  private path(leaf: Leaf, from: At | null, to: At | null, turn: Turn | null, bend: Bend | null = null): void {
    const { node, box, held } = leaf;
    this.keeps(node, 'transformOrigin', `${(this.start(box) - held.l).toFixed(2)}px ${(box.t - held.t).toFixed(2)}px`);
    this.plays(
      node,
      framed((way) => {
        const at = this.on(leaf, from, to, way, turn);
        return { transform: `translate(${(this.start(at) - this.start(box)).toFixed(2)}px, ${(at.t - box.t).toFixed(2)}px) scale(${(wide(at) / wide(box)).toFixed(4)}, ${(high(at) / high(box)).toFixed(4)})` };
      }, bend),
    );
  }
}
