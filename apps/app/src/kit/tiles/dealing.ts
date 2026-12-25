/**
 * A stack of questions on its way from one order to the next, in a browser. The stack is what it is from the first frame, and
 * all of it can be pressed: only how it is seen comes after. The answered card leaves whole, over the next one, which comes to
 * the front from where it waited. A finger can take the front card along instead: the next one comes up as far as it has gone,
 * and let go past the middle it goes to the end, as a press on the next one does.
 */
import { movement } from '@almodeer/tokens';
import { framesOf, lasts, LEAVING, springAt, strengthAt, type Going } from '../frame/smooth';
import { asItLooked } from '../parts/looked';
import { Unfolding } from '../parts/unfolding';
import type { DealsProps } from './contract';
import { backAt, cameUp, DEALS, goesOver, leavingAt, placedAt, pulledAt, SAYS, showsAt } from './dealt';
import { part, type Box } from './parting';

type Place = 'front' | 'waits' | 'said' | 'none';
interface Card {
  node: HTMLElement;
  place: Place;
  /** Where it is seen, and how large it is by itself. */
  box: Box;
  size: { w: number; h: number };
}
/** How a card was seen before the stack was drawn otherwise. */
interface Seen extends Card {
  look: HTMLElement;
  /** How fast its top went, in points a second. */
  speed: number;
  /** How far it had come up under a thumb. */
  up: number;
}
export interface Stood {
  cards: Map<string, Seen>;
  thrown: { card: string; x: number; speed: number } | null;
}
/** A spring: where it sets off and ends, how soon it answers, and after how long. */
interface Way {
  from: Going;
  to: number;
  soon: number;
  after: number;
}
/** Something on its way, with all that was made for it. */
interface Run extends Way {
  playing: Animation[];
  made: HTMLElement[];
  /** How far its top goes. */
  far: number;
}
/** What moves in it, how in every frame, for how long, and after how long. */
type Play = readonly [Element, Keyframe[], number, number];
interface Hand {
  id: number;
  front: HTMLElement;
  at: { x: number; y: number };
  /** Whether it has taken the card yet. Until then it may still be a press, or scroll the page. */
  took: boolean;
  x: number;
  /** Where the card was as it was taken. */
  had: number;
  speed: number;
  when: number;
}

/** A finger that goes this far to the side takes the card, unless it has gone further up or down before. */
const TAKEN = 8;
const SCROLLS = 10;
/** A finger that has rested this long before it lets go doesn't throw. */
const RESTS = 80;
/** What a browser makes of the same touch comes this soon after, in milliseconds. */
const SAME = 80;
/** What the stack no longer says goes in this time. A card that was thrown is seen behind the others this long after. */
const GOES = 90;
const FILLED = 170;
const HERE: Going = { way: 0, speed: 0 };
const HAND = 'hand';

const CARDS = '[data-deals]:not([data-deals="under"])';

/** As it is seen at this moment, however far the parts of it have come. */
function seenAs(node: HTMLElement): HTMLElement {
  const look = asItLooked(node);
  const copies = [...look.querySelectorAll<HTMLElement>('*')];
  for (const [i, one] of [...node.querySelectorAll('*')].entries()) {
    if (!one.getAnimations().length) continue;
    const { opacity, transform } = getComputedStyle(one);
    Object.assign(copies[i]!.style, { opacity, transform });
  }
  return look;
}
/** Laid over or under something: out of reach, and gone with the movement it was made for. */
function laid(node: HTMLElement, style: Partial<CSSStyleDeclaration>): HTMLElement {
  node.setAttribute(LEAVING, '');
  node.setAttribute('aria-hidden', 'true');
  node.inert = true;
  Object.assign(node.style, { position: 'absolute', margin: '0', maxWidth: 'none', opacity: '', pointerEvents: 'none', transform: 'none', transition: 'none' }, style);
  return node;
}
/** Exactly where it was seen, as large as it was seen there. */
const at = ({ box: { x, y, w, h }, size }: Pick<Card, 'box' | 'size'>): Partial<CSSStyleDeclaration> => ({
  inset: `${y + (h - size.h) / 2}px auto auto ${x + (w - size.w) / 2}px`,
  width: `${size.w}px`,
  height: `${size.h}px`,
  scale: String(w / size.w),
});
const wordsOf = (front: HTMLElement) => [...front.firstElementChild!.children] as HTMLElement[];
const down = (points: number) => `translateY(${points.toFixed(2)}px)`;

/** How strong a box is on its way out, by how much of it is there. */
const goneAt = (way: number) => strengthAt('panel', 0, { way: 1, strength: 1 }, way);

export class Dealing {
  private readonly page = new Unfolding();
  private readonly runs = new Map<string, Run>();
  private hand: Hand | null = null;
  private thrown: Stood['thrown'] = null;
  private letGo = -Infinity;

  constructor(
    private readonly deck: HTMLElement,
    private readonly props: () => DealsProps,
  ) {
    deck.addEventListener('pointerdown', this.lays);
    deck.addEventListener('pointermove', this.pulls);
    for (const what of ['pointerup', 'pointercancel'] as const) deck.addEventListener(what, this.lets);
    deck.addEventListener('click', this.clicks, true);
  }

  leaves(): void {
    this.deck.removeEventListener('pointerdown', this.lays);
    this.deck.removeEventListener('pointermove', this.pulls);
    for (const what of ['pointerup', 'pointercancel'] as const) this.deck.removeEventListener(what, this.lets);
    this.deck.removeEventListener('click', this.clicks, true);
    for (const id of [...this.runs.keys()]) this.stop(id);
    this.page.clear();
  }

  /** How every card is seen now, before the stack is drawn otherwise. */
  stands(): Stood {
    if (!this.props().still) this.page.changes(this.deck);
    const { thrown } = this;
    this.thrown = null;
    const { front, next } = this.around();
    const up = thrown ? cameUp(thrown.x, this.deck.offsetWidth) : this.up();
    // It is thrown from where it stands: how far it was pulled is said apart.
    if (thrown && front) front.style.transform = '';
    const cards = [...this.read()].map(([id, card]): [string, Seen] => {
      const run = this.runs.get(id);
      return [id, { ...card, look: seenAs(card.node), speed: run ? this.going(run).speed * run.far : 0, up: card.node === next ? up : 0 }];
    });
    return { cards: new Map(cards), thrown };
  }

  /** It has been drawn otherwise. */
  goes({ cards: was, thrown }: Stood): void {
    const { still, cards, pressed } = this.props();
    this.stop(HAND);
    this.clears();
    const changed = [...this.read()].filter(([id, { place, node }]) => was.get(id)?.place !== place || (place === 'waits' && was.get(id)!.node !== node)).map(([id]) => id);
    const gone = [...was].filter(([id]) => !this.deck.querySelector(`${CARDS}[data-dealt="${CSS.escape(id)}"]`));
    // What is on its way out and asked for again turns round where it is.
    const left = new Map(changed.flatMap((id) => (this.runs.has(`out ${id}`) ? [[id, this.going(this.runs.get(`out ${id}`)!)] as const] : [])));
    for (const id of [...changed, ...gone.map(([one]) => one)]) for (const one of [id, `out ${id}`]) this.stop(one);
    if (still) {
      for (const id of changed) this.comes(id, this.read().get(id)!.node, 0, movement.reducedFade);
      return;
    }
    this.page.changed(this.deck);
    const now = this.read();
    const answered = gone.some(([id, { place }]) => place === 'front' && !cards.includes(id));
    for (const [id, seen] of gone) {
      if (seen.place !== 'front') this.fades(id, seen);
      else if (thrown?.card === id) this.flies(id, seen, thrown);
      else if (answered) this.answers(id, seen, pressed?.card === id ? pressed : null);
      else this.behind(id, seen);
    }
    const again = changed.some((id) => now.get(id)!.place === 'front' && !was.has(id));
    const how = answered ? DEALS.follows : thrown || again ? DEALS.settles : DEALS.brought;
    for (const id of changed) {
      const card = now.get(id)!;
      const seen = was.get(id);
      if (card.place === 'said') this.says(id, card);
      else if (thrown?.card === id) {
        this.flies(`${id} `, seen!, thrown);
        this.comes(id, card.node, FILLED);
      } else if (seen) this.moved(id, seen, card, how);
      else if (card.place === 'front') this.back(id, card, left.get(id) ?? HERE);
      else this.comes(id, card.node, how.after);
    }
  }

  private read(): Map<string, Card> {
    const corner = this.deck.getBoundingClientRect();
    return new Map(
      [...this.deck.querySelectorAll<HTMLElement>(CARDS)].map((node) => {
        const { x, y, width: w, height: h } = node.getBoundingClientRect();
        return [node.dataset.dealt!, { node, place: node.dataset.deals as Place, box: { x: x - corner.x, y: y - corner.y, w, h }, size: { w: node.offsetWidth, h: node.offsetHeight } }];
      }),
    );
  }
  /** The front card, the next one where it waits, and the one behind that; and the next one's own face under the front card, while a thumb has that. */
  private around() {
    const all = [...this.deck.querySelectorAll<HTMLElement>('[data-deals="waits"]')];
    const [front, under] = (['front', 'under'] as const).map((place) => this.deck.querySelector<HTMLElement>(`[data-deals="${place}"]`));
    return { front, under, next: all.at(-1), last: all.at(-2) };
  }

  /** From where it was seen to where it stands. What it showed there lies over it until what it shows now can be read. */
  private moved(id: string, { look, place: had, box: from, speed, up }: Seen, { node, place, box }: Card, { soon, after }: { soon: number; after: number }): void {
    const far = box.y - from.y;
    const way = { from: { way: up, speed: Math.abs(far) > 1 ? Math.min(12, Math.max(-12, speed / far)) : 0 }, to: 1, soon, after };
    const ways = framesOf(way.from, 1, soon);
    const face = laid(look, { inset: '0 auto auto 0', width: '100%', height: had === 'front' ? `${(from.h * box.w) / from.w}px` : '100%' });
    // The same words in the same place go nowhere.
    const line = had === 'front' || place === 'waits' ? null : face.lastElementChild;
    node.append(face);
    const shows = ways.map(showsAt);
    const play = (one: Element, frames: Keyframe[]): Play => [one, frames, lasts(ways.length), after];
    this.starts(id, way, [
      play(node, ways.map((p) => ({ transform: placedAt(p, from, box) }))),
      play(face, shows.map(({ was }) => ({ opacity: was }))),
      ...(line ? [play(line, shows.map(({ wasBy }) => ({ transform: down(wasBy) })))] : []),
      ...(place === 'front' ? wordsOf(node).map((words) => play(words, shows.map(({ now, nowBy }) => ({ opacity: now, transform: down(nowBy) })))) : []),
    ], [face], far);
  }

  /** The answered card leaves, with the answer lit in it. */
  private answers(id: string, { look, ...card }: Seen, lit: DealsProps['pressed']): void {
    this.deck.append(laid(look, { ...at(card), zIndex: '3' }));
    const pill = lit && [...look.querySelectorAll<HTMLElement>('[data-answer]')].find((one) => one.dataset.answer === lit.answer);
    if (pill) {
      pill.style.backgroundColor = lit.ground;
      for (const words of [pill, ...pill.querySelectorAll<HTMLElement>('*')]) words.style.color = lit.ink;
    }
    const { soon, after } = DEALS.leaves;
    const ways = framesOf({ way: 1, speed: 0 }, 0, soon);
    this.starts(`out ${id}`, { from: { way: 1, speed: 0 }, to: 0, soon, after }, [[look, ways.map((way) => ({ opacity: goneAt(way), transform: leavingAt(way) })), lasts(ways.length), after]], [look]);
  }

  /** The same card again: taken back, or refused. */
  private back(id: string, { node }: Card, from: Going): void {
    const { soon } = DEALS.returns;
    const after = from.way > 0 ? 0 : DEALS.returns.after;
    const ways = framesOf(from, 1, soon);
    const strength = { way: from.way, strength: goneAt(from.way) };
    this.starts(id, { from, to: 1, soon, after }, [[node, ways.map((way) => ({ opacity: strengthAt('panel', 1, strength, way), transform: leavingAt(way) })), lasts(ways.length), after]], []);
  }

  /** The front card goes back into the stack: over the one that comes from there, so that this one is seen as it is let go. */
  private behind(id: string, { look, ...card }: Seen): void {
    this.deck.append(laid(look, { ...at(card), zIndex: '3' }));
    const { soon, after } = DEALS.brought;
    const ways = framesOf(HERE, 1, soon);
    this.starts(`out ${id}`, { from: HERE, to: 1, soon, after }, [[look, ways.map((p) => backAt(p)), lasts(ways.length), after]], [look]);
  }

  /** Over the side it was pulled to. */
  private flies(id: string, { look, ...card }: Seen, { x, speed }: NonNullable<Stood['thrown']>): void {
    this.deck.append(laid(look, { ...at(card), zIndex: '3' }));
    const { soon, after } = DEALS.thrown;
    const to = Math.sign(x) * card.size.w * 0.9;
    const ways = framesOf({ way: x, speed }, to, soon);
    this.starts(`out ${id}`, { from: { way: x, speed }, to, soon, after }, [[look, ways.map((way) => ({ opacity: 1 - part((way - x) / (to - x), 0.2, 0.8), transform: pulledAt(way) })), lasts(ways.length), after]], [look]);
  }

  private comes(id: string, node: HTMLElement, after: number, takes = 200): void {
    this.starts(id, { from: HERE, to: 1, soon: takes / 1000, after }, [[node, [{ opacity: 0 }, { opacity: 1 }], takes, after]], []);
  }
  private fades(id: string, { look, ...card }: Seen): void {
    this.deck.prepend(laid(look, at(card)));
    this.starts(`out ${id}`, { from: { way: 1, speed: 0 }, to: 0, soon: GOES / 1000, after: 0 }, [[look, [{ opacity: 1 }, { opacity: 0 }], GOES, 0]], [look]);
  }
  private says(id: string, { node }: Card): void {
    const { after, takes, from } = SAYS;
    const ways = framesOf(HERE, 1, takes / 1000);
    this.starts(id, { from: HERE, to: 1, soon: takes / 1000, after }, [[node, ways.map((way) => ({ opacity: way, transform: down(from * (1 - way)) })), lasts(ways.length), after]], []);
  }

  private starts(id: string, way: Way, plays: readonly Play[], made: HTMLElement[], far = 0, then?: () => void): void {
    this.stop(id);
    const playing = plays.map(([node, frames, duration, delay]) => node.animate(frames, { duration, delay, easing: 'linear', fill: 'both' }));
    this.runs.set(id, { ...way, playing, made, far });
    playing[0]!.onfinish = () => {
      this.stop(id);
      then?.();
    };
  }
  private stop(id: string): void {
    const run = this.runs.get(id);
    this.runs.delete(id);
    for (const one of run?.playing ?? []) {
      one.onfinish = null;
      one.cancel();
    }
    for (const node of run?.made ?? []) node.remove();
  }
  private going({ playing, from, to, soon, after }: Run): Going {
    return springAt(from, to, soon, Math.max(0, Number(playing[0]!.currentTime ?? 0) - after) / 1000);
  }

  private lays = (e: PointerEvent) => {
    const { still, onNext } = this.props();
    const { front } = this.around();
    if (still || !onNext || !e.isPrimary || e.pointerType === 'mouse' || !front?.contains(e.target as Node)) return;
    this.hand = { id: e.pointerId, front, at: { x: e.clientX, y: e.clientY }, took: false, x: 0, had: 0, speed: 0, when: e.timeStamp };
  };

  private pulls = (e: PointerEvent) => {
    const { hand } = this;
    if (!hand || hand.id !== e.pointerId) return;
    const [x, y] = [e.clientX - hand.at.x, e.clientY - hand.at.y];
    if (!hand.took && Math.abs(y) > SCROLLS && Math.abs(y) > Math.abs(x)) this.hand = null;
    else if (!hand.took && Math.abs(x) >= TAKEN) this.takes(hand, e);
    else if (hand.took && !hand.front.isConnected) this.drops();
    else if (hand.took) {
      const speed = ((hand.had + x - hand.x) / Math.max(4, e.timeStamp - hand.when)) * 1000;
      Object.assign(hand, { x: hand.had + x, speed: hand.speed + (speed - hand.speed) * 0.45, when: e.timeStamp });
      this.draws(hand.x);
    }
  };

  private takes(hand: Hand, e: PointerEvent): void {
    const back = this.runs.get(HAND);
    const had = back ? this.going(back).way : 0;
    for (const id of [...this.runs.keys()]) this.stop(id);
    Object.assign(hand, { took: true, at: { x: e.clientX, y: e.clientY }, x: had, had, when: e.timeStamp });
    this.deck.setPointerCapture(e.pointerId);
    this.props().onLift(true);
  }

  private lets = (e: PointerEvent) => {
    const { hand } = this;
    if (!hand || hand.id !== e.pointerId) return;
    this.hand = null;
    if (!hand.took) return;
    this.letGo = performance.now();
    const { onLift, onNext } = this.props();
    const speed = e.timeStamp - hand.when > RESTS ? 0 : hand.speed;
    if (e.type === 'pointerup' && onNext && hand.front.isConnected && goesOver(hand.x, speed, this.deck.offsetWidth)) {
      this.thrown = { card: hand.front.dataset.dealt!, x: hand.x, speed };
      onLift(false);
      onNext();
      return;
    }
    // Back to where it was, and what had come up under it as well.
    const { soon, after } = DEALS.settles;
    const ways = framesOf({ way: hand.x, speed }, 0, soon);
    const plays = this.pulled(ways).map(([node, frames]): Play => [node, frames, lasts(ways.length), after]);
    this.starts(HAND, { from: { way: hand.x, speed }, to: 0, soon, after }, plays, [], 0, () => this.drops());
  };

  /** Nothing is in anybody's hand any more. */
  private drops(): void {
    this.hand = null;
    this.clears();
    this.props().onLift(false);
  }
  private clears(): void {
    for (const node of this.deck.querySelectorAll<HTMLElement>('[data-deals]')) Object.assign(node.style, { opacity: '', transform: '' });
  }
  /** How far the next card has come up under a thumb by now. */
  private up(): number {
    const run = this.runs.get(HAND);
    return this.hand?.took || run ? cameUp(run ? this.going(run).way : this.hand!.x, this.deck.offsetWidth) : 0;
  }

  private draws(x: number): void {
    for (const [node, [frame]] of this.pulled([x])) Object.assign(node.style, frame);
  }
  /** The front card pulled this far, and the others by as much on their way up. */
  private pulled(ways: number[]): [HTMLElement, Keyframe[]][] {
    const { front, under, next, last } = this.around();
    if (!front) return [];
    const all: [HTMLElement, Keyframe[]][] = [[front, ways.map((x) => ({ transform: pulledAt(x) }))]];
    if (!under || !next) return all;
    const [stands, waits] = [this.rests(front), this.rests(next)];
    const ups = ways.map((x) => cameUp(x, this.deck.offsetWidth));
    const shows = ups.map(showsAt);
    const face = under.querySelector<HTMLElement>(`:scope > [${LEAVING}]`) ?? under.appendChild(laid(seenAs(next), { inset: '0 auto auto 0', width: '100%', height: '100%' }));
    all.push(
      [next, ups.map(() => ({ opacity: 0 }))],
      [under, ups.map((p) => ({ transform: placedAt(p, waits, stands) }))],
      [face, shows.map(({ was }) => ({ opacity: was }))],
      ...wordsOf(under).map((words): [HTMLElement, Keyframe[]] => [words, shows.map(({ now, nowBy }) => ({ opacity: now, transform: down(nowBy) }))]),
    );
    if (last) {
      const own = this.rests(last);
      all.push([last, ups.map((p) => ({ transform: placedAt(1 - p, waits, own) }))]);
    }
    return all;
  }
  /** Where something stands in the stack, wherever it is seen now. */
  private rests(node: HTMLElement): Box {
    let [x, y] = [0, 0];
    for (let one: HTMLElement | null = node; one && one !== this.deck; one = one.offsetParent as HTMLElement | null) [x, y] = [x + one.offsetLeft, y + one.offsetTop];
    return { x, y, w: node.offsetWidth, h: node.offsetHeight };
  }

  private clicks = (e: MouseEvent) => {
    if (!e.isTrusted || performance.now() - this.letGo > SAME) return;
    e.stopPropagation();
    e.preventDefault();
  };
}
