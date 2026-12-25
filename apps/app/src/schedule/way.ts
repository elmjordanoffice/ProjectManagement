/**
 * What is seen between Today and the Schedule, in a browser. A page is one thing: the one that goes fades before the one that
 * comes is read. What travels is how late the work is: the ticks of a late task leave its row on Today, close up, and lie down
 * as the red end of its bar, on their true days; and on the way back they stand up again in their row.
 *
 * The router lets go of a page at once. What it let go of is shown again, out of reach, until it has gone, as with a box
 * (`kit/frame/moving.ts`), so everything on the page that comes can be pressed from the first moment. The browser moves all of
 * it by itself once it is told the whole way.
 */
import { movement } from '@almodeer/tokens';
import { framesOf, lasts, LEAVING, springAt, type Going } from '../kit/frame/smooth';
import { between, type Scrolled, type Side, type Way } from '../shell/between';
import { CROSSES, laidDown, landing, strengths, tickAt, type Place, type Tick, type Turn } from './crossing';

/** The Schedule knows its scale a moment after it is drawn, and Today how wide its tiles are. A page that hasn't said so by then is come to without anything travelling. */
const WAITS = 8;
/** For this many frames more what travels goes on being aimed at where it lands: a page settles as its answers come. */
const AIMS = 6;

const placeOf = (node: Element): Place => {
  const { x, y, width, height } = node.getBoundingClientRect();
  // A line that lies has no height of its own.
  const thick = height || Number(node.getAttribute('stroke-width') ?? 0);
  return { x, y: y - (thick - height) / 2, width, height: thick };
};
const inside = ({ x, y, width, height }: Place, box: Place) => width > 0 && height > 0 && x >= box.x - 1 && y >= box.y - 1 && x + width <= box.x + box.width + 1 && y + height <= box.y + box.height + 1;

/** A bar is filled, and a line drawn. */
const colourOf = (node: Element) => [node.getAttribute('fill'), node.getAttribute('stroke')].find((one) => one && one !== 'none') ?? '';

/** What is late on a page and can be seen there: each task's marks by its id, and what draws them. */
type Marks = Map<string, { by: HTMLElement | SVGElement | null; at: Tick[]; colour: string }>;

/** On Today a tick for each late day, or one bar where they are too many to tell apart. */
function ticksOf(page: ParentNode, seen: Place): Marks {
  const all: Marks = new Map();
  for (const by of page.querySelectorAll<HTMLElement>('[data-late-days]')) {
    const at = [...by.querySelectorAll('rect')].map((tick) => ({ ...placeOf(tick), strength: Number(tick.getAttribute('opacity') ?? 1) }));
    if (at.length && at.every((tick) => inside(tick, seen))) all.set(by.getAttribute('data-late-days')!, { by, at, colour: colourOf(by.querySelector('rect')!) });
  }
  return all;
}

/** On the Schedule the red end of a bar, where the days it stands on are in sight. */
function endsOf(page: ParentNode): Marks {
  const all: Marks = new Map();
  const surface = page.querySelector('[role="region"]');
  if (!surface) return all;
  const seen = placeOf(surface);
  const [head, pane] = [surface.querySelector('[data-days-head]'), surface.querySelector('[data-names]')].map((node) => node && placeOf(node));
  for (const row of surface.querySelectorAll('[data-line]')) {
    const { y, height } = row.getBoundingClientRect();
    if (y + height < seen.y || y > seen.y + seen.height) continue;
    const by = row.querySelector<SVGElement>('[data-late-end]');
    if (!by) continue;
    const at = placeOf(by);
    const rtl = pane ? pane.x > seen.x + seen.width / 2 : false;
    const from = pane && !rtl ? pane.x + pane.width : seen.x;
    const to = pane && rtl ? pane.x : seen.x + seen.width;
    const top = head ? head.y + head.height : seen.y;
    if (inside(at, { x: from, y: top, width: to - from, height: seen.y + seen.height - top })) all.set(row.getAttribute('data-line')!, { by, at: [{ ...at, strength: 1 }], colour: colourOf(by) });
  }
  return all;
}

const marksOf = (side: Side, page: ParentNode, window: Place) => (side === 'today' ? ticksOf(page, window) : endsOf(page));
const same = (a: Marks | null, b: Marks) => a !== null && a.size === b.size && [...a].every(([id, { at }]) => b.get(id)?.at.length === at.length && at.every((one, i) => Math.abs(one.x - b.get(id)!.at[i]!.x) < 0.5 && Math.abs(one.y - b.get(id)!.at[i]!.y) < 0.5));

interface Left {
  side: Side;
  page: HTMLElement;
  /** Where in the window the page stood. */
  at: Place;
  /** The light behind the sidebar, which goes with a page that hasn't one of its own. */
  light: Node | null;
  scrolled: Scrolled;
  marks: Marks;
  going: Going;
  strength: number;
}

const HAND = ['pointerdown', 'wheel', 'touchmove', 'keydown'] as const;

class Crossing implements Way {
  private was: Left | null = null;
  private turn: Turn | null = null;
  /** The page that was let go of, while it is still seen. */
  private gone: HTMLElement | null = null;
  private clock: Animation | null = null;
  private fades: Animation[] = [];
  /** What travels, and the page's own marks where it lands, which are hidden meanwhile. */
  private flight: { box: HTMLElement; runs: Animation[]; to: Marks; own: Map<string, Element> } | null = null;
  private frame = 0;
  private stands = false;
  /** Where the ticks of Today stood when it was left: it comes back as it was. */
  private home: { marks: Marks; window: string } | null = null;

  private readonly main = () => document.getElementById('main');
  private readonly window = (): Place => ({ x: 0, y: 0, width: window.innerWidth, height: window.innerHeight });
  private readonly like = () => `${window.innerWidth} ${window.innerHeight} ${document.documentElement.dir}`;

  /** Whether one page is still coming in the place of the other. */
  get goes(): boolean {
    return this.turn !== null;
  }

  /** The Schedule's days are on their scale. */
  readonly there = (): void => {
    this.stands = true;
  };

  leaves(side: Side, page: HTMLElement, scrolled: Scrolled): void {
    const host = page.parentElement;
    if (!host) return;
    const { going, comes } = this.now(side);
    this.was = { side, page, at: placeOf(host), light: document.querySelector('[data-side-light]')?.cloneNode(true) ?? null, scrolled, marks: marksOf(side, page, this.window()), going, strength: comes };
    this.stands = false;
    // Whoever comes in its place has said so by then, and nothing has been drawn without it.
    queueMicrotask(() => {
      if (!this.was) return;
      this.was = null;
      this.ends();
    });
  }

  comes(side: Side, still: boolean): void {
    const { was } = this;
    const main = this.main();
    if (!was || was.side === side || !main) return;
    this.was = null;
    const to = side === 'schedule' ? 1 : 0;
    const before = this.turn ? this.now(was.side).goes : 0;
    this.ends();
    if (still) {
      const fade = main.animate([{ opacity: 0 }, { opacity: 1 }], { duration: movement.reducedFade, easing: 'linear' });
      this.fades = [fade];
      return;
    }
    if (side === 'schedule' && was.going.way === 0) this.home = { marks: new Map([...was.marks].map(([id, mark]) => [id, { ...mark, by: null }])), window: this.like() };
    // The page that was still seen is the one that comes, so it goes on from how strong it was.
    this.turn = { from: was.going, to, goes: was.strength, comes: before };
    this.shows(was, main);
    this.fade(main);
    for (const what of HAND) window.addEventListener(what, this.inHand, { capture: true, passive: true });
    window.addEventListener('resize', this.ends);
    const known = side === 'today' && this.home?.window === this.like() ? this.home.marks : null;
    this.waits(side, main, was.marks, known);
  }

  /** How far it is, and how strong the page is that leaves now: the one that has come, or is still coming. */
  private now(side: Side): { going: Going; goes: number; comes: number } {
    const { turn, clock } = this;
    if (!turn || !clock || clock.playState === 'finished') return { going: { way: side === 'schedule' ? 1 : 0, speed: 0 }, goes: 0, comes: 1 };
    const going = springAt(turn.from, turn.to, this.soon(turn), Number(clock.currentTime ?? 0) / 1000);
    return { going, ...strengths(turn, going.way) };
  }

  private readonly soon = ({ to }: Turn) => (to ? CROSSES.there : CROSSES.back);
  private readonly ways = (turn: Turn) => framesOf(turn.from, turn.to, this.soon(turn)).map((way) => Math.min(1, Math.max(0, way)));

  /** What was let go of is seen again where it stood, and can't be pressed, read out or found. */
  private shows({ page, at, light, scrolled }: Left, main: HTMLElement): void {
    const over = document.createElement('div');
    const beside = main.parentElement!;
    const from = beside.getBoundingClientRect();
    Object.assign(over.style, { position: 'absolute', display: 'flex', flexDirection: 'column', overflow: 'hidden', pointerEvents: 'none', contain: 'strict', inset: '0 auto auto 0', transform: `translate(${at.x - from.x}px, ${at.y - from.y}px)`, width: `${at.width}px`, height: `${at.height}px` });
    over.setAttribute(LEAVING, '');
    over.setAttribute('aria-hidden', 'true');
    over.inert = true;
    for (const node of page.querySelectorAll('[id], [role], [data-testid]')) {
      // A drawing's own colours are found by their ids.
      if (node instanceof HTMLElement) for (const name of ['id', 'role', 'data-testid']) node.removeAttribute(name);
    }
    if (light) over.append(light);
    over.append(page);
    beside.append(over);
    for (const [node, { x, y }] of scrolled) [node.scrollLeft, node.scrollTop] = [x, y];
    this.gone = over;
  }

  private fade(main: HTMLElement): void {
    const turn = this.turn!;
    const ways = this.ways(turn);
    const timing = { duration: lasts(ways.length), easing: 'linear', fill: 'both' } as const;
    const each = ways.map((way) => strengths(turn, way));
    this.fades = [main.animate(each.map(({ comes }) => ({ opacity: comes })), timing), this.gone!.animate(each.map(({ goes }) => ({ opacity: goes })), timing)];
    this.clock = this.fades[0]!;
    this.clock.onfinish = () => this.ends();
  }

  /** Both pages stand as they are until what comes is in its place, a frame or two; then all of it goes at once. */
  private waits(side: Side, main: HTMLElement, from: Marks, known: Marks | null): void {
    if (known) this.flies(from, known);
    if (known || !from.size || (side === 'schedule' && !main.querySelector('[data-line]'))) return this.aims(side, main, from, AIMS);
    for (const one of this.fades) one.pause();
    let left = WAITS;
    let last: Marks | null = null;
    const look = () => {
      const now = marksOf(side, main, this.window());
      const settled = side === 'schedule' ? this.stands : now.size > 0 && same(last, now);
      last = now;
      if (!settled && --left > 0) {
        this.frame = requestAnimationFrame(look);
        return;
      }
      if (settled) this.flies(from, now);
      for (const one of this.fades) one.play();
      this.aims(side, main, from, AIMS);
    };
    this.frame = requestAnimationFrame(look);
  }

  private aims(side: Side, main: HTMLElement, from: Marks, left: number): void {
    if (!from.size || left === 0) return;
    this.frame = requestAnimationFrame(() => {
      const now = marksOf(side, main, this.window());
      // What was late may be done by now, and its row gone: nothing goes on to where it stood.
      if ((now.size || left === 1) && !same(this.flight?.to ?? null, now)) this.flies(from, now);
      this.hides(now);
      this.aims(side, main, from, left - 1);
    });
  }

  /** The browser moves something in step with the pages, from where they are by now. Until `from` it only stands at its first frame, and costs nothing. */
  private plays(node: Element, frames: (way: number) => Keyframe, from = 0): Animation {
    const ways = this.ways(this.turn!).slice(from);
    const run = node.animate(ways.map(frames), { delay: from ? lasts(from + 1) : 0, duration: lasts(ways.length), easing: 'linear', fill: 'both' });
    run.currentTime = this.clock?.currentTime ?? 0;
    return run;
  }

  /** What only changes as something lands is moved from the last frame on in which it doesn't yet. */
  private landing(node: Element, frame: (there: ReturnType<typeof landing>) => Keyframe): Animation {
    const there = (way: number) => landing(this.turn!.to ? way : 1 - way);
    const first = this.ways(this.turn!).findIndex((way) => there(way).own > 0);
    return this.plays(node, (way) => frame(there(way)), Math.max(0, first - 1));
  }

  /** The late days that both pages show, from where they are on the one to where they are on the other. */
  private flies(from: Marks, to: Marks): void {
    this.lands();
    const { turn } = this;
    if (!turn) return;
    const [ticks, bars] = turn.to ? [from, to] : [to, from];
    const box = document.createElement('div');
    box.setAttribute(LEAVING, '');
    box.setAttribute('aria-hidden', 'true');
    Object.assign(box.style, { position: 'fixed', inset: '0', overflow: 'hidden', pointerEvents: 'none', zIndex: '5' });
    const rtl = document.documentElement.dir === 'rtl';
    const [runs, own]: [Animation[], Map<string, Element>] = [[], new Map()];
    for (const [id, { at }] of ticks) {
      const bar = bars.get(id);
      if (!bar) continue;
      laidDown(at.length, bar.at[0]!, rtl).forEach((end, i) => {
        const tick = document.createElement('div');
        // A hair wider than its day, so that no line is seen between two.
        Object.assign(tick.style, { position: 'absolute', inset: '0 auto auto 0', width: `${end.width + (i < at.length - 1 ? 0.3 : 0)}px`, height: `${end.height}px`, transformOrigin: '0 0', backgroundColor: bar.colour });
        box.append(tick);
        runs.push(this.plays(tick, (way) => ({ ...tickAt(at[i]!, end, way) })));
      });
      from.get(id)!.by!.style.visibility = 'hidden';
      own.set(id, document.body);
    }
    if (!own.size) return;
    runs.push(this.landing(box, ({ travels }) => ({ opacity: travels })));
    this.main()?.parentElement?.append(box);
    this.flight = { box, runs, to, own };
    this.hides(to);
  }

  /** The page's own marks stay out of sight until what travels is there. */
  private hides(now: Marks): void {
    const { flight } = this;
    if (!flight) return;
    for (const [id, was] of flight.own) {
      const by = now.get(id)?.by;
      if (!by?.isConnected || by === was) continue;
      flight.own.set(id, by);
      flight.runs.push(this.landing(by, ({ own }) => ({ opacity: own })));
    }
  }

  /** Nothing travels any more: the page's own marks are what is seen. */
  private lands(): void {
    for (const run of this.flight?.runs ?? []) run.cancel();
    this.flight?.box.remove();
    this.flight = null;
  }

  /** The hand is on the page: what it moves must not have something flying over it. */
  private readonly inHand = ({ target }: Event): void => {
    if (!(target instanceof Node) || !this.main()?.contains(target)) return;
    cancelAnimationFrame(this.frame);
    this.lands();
    for (const one of this.fades) if (one.playState === 'paused') one.play();
  };

  private readonly ends = (): void => {
    cancelAnimationFrame(this.frame);
    this.lands();
    for (const one of this.fades) {
      one.onfinish = null;
      one.cancel();
    }
    this.fades = [];
    this.clock = null;
    this.turn = null;
    this.gone?.remove();
    this.gone = null;
    for (const what of HAND) window.removeEventListener(what, this.inHand, true);
    window.removeEventListener('resize', this.ends);
  };
}

export const crossing = new Crossing();
between.way = crossing;
