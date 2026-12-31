/**
 * The day in a bubble over the hand, in a browser. It comes from the bar that is taken up, on a neck that keeps hold of it,
 * and follows the hand a little behind: the edge that leads sooner than the one that follows. Only where it stands, how it
 * leans and how large it is change, a frame at a time, and at rest nothing runs.
 */
import { LEAVING, springAt, type Going } from '../kit/frame/smooth';
import { bubbleAt, neckAt, type Held } from './carry';

/** How soon its edges answer, in seconds: as it comes, and once it follows the hand. */
const COMES = [0.26, 0.3] as const;
const RISES = [0.22, 0.3] as const;
const FOLLOWS = [0.18, 0.24] as const;
/** The drop on the bar that it comes from is this large, in points. */
const DROP = 22;
const SAID = { waits: 130, comes: 110 } as const;
const GOES = 130;
const FALLS = 10;
const NEAR = 0.1;

const EDGES = ['from', 'to', 'top', 'bottom'] as const;
type Edge = (typeof EDGES)[number];
const rest = (way: number): Going => ({ way, speed: 0 });

/** The bubble's own parts, how large it is, and what it stands in. */
interface Drawn {
  node: HTMLElement;
  ground: HTMLElement;
  neck: HTMLElement;
  words: HTMLElement;
  size: { width: number; height: number };
  host: DOMRect;
}

function drawnIn(node: HTMLElement): Drawn {
  const [ground, neck, words] = (['ground', 'neck', 'words'] as const).map((what) => node.querySelector<HTMLElement>(`[data-bubble="${what}"]`)!);
  return { node, ground: ground!, neck: neck!, words: words!, size: { width: ground!.offsetWidth, height: ground!.offsetHeight }, host: node.parentElement!.getBoundingClientRect() };
}

export class Bubble {
  private drawn: Drawn | null = null;
  private grip: Held = { x: 0, y: 0 };
  private edges: Record<Edge, Going> | null = null;
  private leads: 1 | -1 = 1;
  private frame = 0;
  private last = 0;
  private came = false;
  private still = false;

  /** Where in the window the hand has the bar: along it, and its middle. */
  readonly aims = (grip: Held): void => {
    if (grip.x !== this.grip.x) this.leads = grip.x > this.grip.x ? 1 : -1;
    this.grip = grip;
    if (this.drawn) this.runs();
  };

  /** The page has drawn it, or drawn it again with another day. */
  readonly stands = (node: HTMLElement, still: boolean): void => {
    const fresh = node !== this.drawn?.node;
    this.drawn = drawnIn(node);
    this.still = still;
    if (fresh) {
      const [{ x, y }, half] = [this.at(this.drawn), DROP / 2];
      const goal = this.goal(this.drawn);
      this.came = still;
      this.edges = still ? { from: rest(goal.from), to: rest(goal.to), top: rest(goal.top), bottom: rest(goal.bottom) } : { from: rest(x - half), to: rest(x + half), top: rest(y - half), bottom: rest(y + half) };
      if (!still) this.drawn.words.animate([{ opacity: 0 }, { opacity: 1 }], { delay: SAID.waits, duration: SAID.comes, easing: 'linear', fill: 'backwards' });
      this.put(this.drawn, this.edges);
    }
    this.runs();
  };

  /** The hand lets go: it goes whole, with its day in it, down towards the bar. */
  readonly goes = (): void => {
    const { drawn, still } = this;
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.drawn = null;
    this.edges = null;
    if (!drawn || still) return;
    const left = drawn.node.cloneNode(true) as HTMLElement;
    left.setAttribute(LEAVING, '');
    drawn.node.parentElement?.append(left);
    left.animate([{ opacity: 1, translate: '0px 0px' }, { opacity: 0, translate: `0px ${FALLS}px` }], { duration: GOES, easing: 'linear', fill: 'forwards' }).onfinish = () => left.remove();
  };

  /** The hand's place in what the bubble stands in. */
  private readonly at = ({ host }: Drawn) => ({ x: this.grip.x - host.x, y: this.grip.y - host.y });

  private goal(drawn: Drawn): Record<Edge, number> & { under: boolean } {
    const { size, host } = drawn;
    const { x, y } = this.at(drawn);
    const { from, top, under } = bubbleAt({ ...this.grip, x, y }, size, { from: 0, to: host.width, top: -host.y });
    return { from, to: from + size.width, top, bottom: top + size.height, under };
  }

  private runs(): void {
    if (this.frame) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.next);
  }

  private readonly next = (now: number): void => {
    this.frame = 0;
    const { drawn, edges } = this;
    if (!drawn || !edges) return;
    const t = Math.min(0.05, Math.max(0, now - this.last) / 1000);
    this.last = now;
    const goal = this.goal(drawn);
    const [ahead, behind] = this.came ? FOLLOWS : COMES;
    const soon: Record<Edge, number> = {
      from: this.leads > 0 ? behind : ahead,
      to: this.leads > 0 ? ahead : behind,
      top: RISES[goal.under ? 1 : 0],
      bottom: RISES[goal.under ? 0 : 1],
    };
    let rests = true;
    for (const edge of EDGES) {
      const at = this.still ? rest(goal[edge]) : springAt(edges[edge], goal[edge], soon[edge], t);
      const there = Math.abs(at.way - goal[edge]) < NEAR && Math.abs(at.speed) < 1;
      edges[edge] = there ? rest(goal[edge]) : at;
      rests &&= there;
    }
    this.put(drawn, edges);
    if (rests) this.came = true;
    else this.frame = requestAnimationFrame(this.next);
  };

  private put(drawn: Drawn, edges: Record<Edge, Going>): void {
    const { ground, neck, words, size } = drawn;
    const [from, to, top, bottom] = EDGES.map((edge) => edges[edge].way) as [number, number, number, number];
    const px = (n: number) => `${n.toFixed(2)}px`;
    Object.assign(ground.style, { translate: `${px(from)} ${px(top)}`, scale: `${((to - from) / size.width).toFixed(4)} ${((bottom - top) / size.height).toFixed(4)}` });
    words.style.translate = `${px((from + to - size.width) / 2)} ${px((top + bottom - size.height) / 2)}`;
    const held = neckAt({ from, to, top, bottom }, this.at(drawn)).map((n) => n.toFixed(4));
    Object.assign(neck.style, { transform: `matrix(${held.join(', ')})` });
  }
}
