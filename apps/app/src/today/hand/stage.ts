/**
 * What the morning's movement works with (`passing.ts`): the browser's own movements, and what is laid over the page and taken
 * off again. The page itself is what it is from the first frame, so when all of it `ends` nothing is left but the page.
 */
import { LEAVING } from '../../kit/frame/smooth';
import { ALL, between, boxOf, framed, high, wide, type Box, type Span, type Turn } from './ways';

/** How a ground is painted. */
export type Look = Pick<CSSStyleDeclaration, 'backgroundColor' | 'backgroundImage' | 'borderRadius' | 'boxShadow' | 'borderStyle' | 'borderWidth' | 'borderColor'>;
export const lookOf = (node: Element): Look => {
  const { backgroundColor, backgroundImage, borderRadius, boxShadow, borderStyle, borderWidth, borderColor } = getComputedStyle(node);
  return { backgroundColor, backgroundImage, borderRadius, boxShadow, borderStyle, borderWidth, borderColor };
};

interface Shade {
  /** The ground it is in the place of. */
  of?: Element;
  turn?: Turn | null;
  /** The corner that `into` lies at, where it isn't its own. */
  origin?: Box;
}

export class Stage {
  private playing: Animation[] = [];
  private undo: (() => void)[] = [];
  /** The ground that is seen in the place of one that is already where it goes. */
  protected shades = new Map<Element, HTMLElement>();

  constructor(protected readonly root: HTMLElement) {}

  /** A ground that goes from one size and place to another, with nothing on it that could be stretched. */
  protected shade(into: HTMLElement, before: Element | null, from: Box, to: Box, look: Look, { of, turn = null, origin }: Shade = {}): HTMLElement {
    const shade = this.flight(into, before);
    const at = origin ?? boxOf(into);
    const [x, y] = origin ? [at.l, at.t] : [at.l + into.clientLeft, at.t + into.clientTop];
    const frame = (b: Box) => ({ inset: `${(b.t - y).toFixed(2)}px auto auto ${(b.l - x).toFixed(2)}px`, width: `${Math.max(0, wide(b)).toFixed(2)}px`, height: `${Math.max(0, high(b)).toFixed(2)}px` });
    Object.assign(shade.style, { boxSizing: 'border-box', ...look, ...frame(to) });
    this.plays(shade, framed((way, ms) => frame(between(from, to, way, ms, turn))));
    if (of) this.shades.set(of, shade);
    return shade;
  }

  /** Its own ground isn't seen while another is in its place, though it is drawn anew under a pointer that lies on it. */
  protected bare(node: HTMLElement): void {
    const none: Keyframe = { backgroundColor: 'transparent', backgroundImage: 'none', boxShadow: 'none', borderColor: 'transparent' };
    this.plays(node, [none, none]);
  }

  /** Nothing of a drawing is seen outside its tile. */
  protected clips(node: HTMLElement, held: Box, from: Box, to: Box): void {
    this.plays(
      node,
      framed((way) => {
        const b = between(from, to, way);
        return { clipPath: `inset(${[b.t - held.t, held.r - b.r, held.b - b.b, b.l - held.l].map((side) => `${side.toFixed(2)}px`).join(' ')} round 28px)` };
      }),
    );
  }

  protected raise(outer: HTMLElement, z: number): void {
    for (let node: HTMLElement | null = outer; node && node !== this.root; node = node.parentElement) {
      const { display, zIndex } = getComputedStyle(node);
      if (display !== 'contents' && z > (Number(zIndex) || 0)) this.keeps(node, 'zIndex', String(z));
    }
  }

  protected keeps(node: HTMLElement, what: 'zIndex' | 'transform' | 'transformOrigin' | 'opacity', value: string): void {
    const was = node.style[what];
    node.style[what] = value;
    this.undo.push(() => (node.style[what] = was));
  }

  /** Something that is only seen on the way. */
  protected flight(into: HTMLElement, before: Element | null, node: HTMLElement = document.createElement('div')): HTMLElement {
    node.dataset.flight = '';
    node.setAttribute(LEAVING, '');
    node.setAttribute('aria-hidden', 'true');
    node.inert = true;
    Object.assign(node.style, { position: 'absolute', margin: '0', pointerEvents: 'none' });
    into.insertBefore(node, before);
    this.undo.push(() => node.remove());
    return node;
  }

  protected lay(node: HTMLElement, box: Box, into: HTMLElement, origin?: Box): HTMLElement {
    const at = origin ?? boxOf(into);
    Object.assign(node.style, { inset: `${box.t - at.t}px auto auto ${box.l - at.l}px`, width: `${wide(box)}px`, height: `${high(box)}px`, maxWidth: 'none', flex: 'none' });
    return node;
  }

  protected plays(node: Element, frames: Keyframe[], [from, to]: Span = ALL, easing = from ? 'ease-out' : 'linear'): void {
    const one = node.animate(frames, { duration: to - from, delay: from, easing, fill: 'both' });
    this.playing.push(one);
    if (this.playing.length === 1) queueMicrotask(() => void Promise.all(this.playing.map(({ finished }) => finished)).then(() => this.ends(one), () => undefined));
  }

  /** What is only seen on the way is taken off, and everything is as it is. `first`: only where these are still the ones it began with. */
  ends(first?: Animation): void {
    if (first && first !== this.playing[0]) return;
    for (const one of this.playing) one.cancel();
    for (const back of this.undo.reverse()) back();
    [this.playing, this.undo] = [[], []];
    this.shades.clear();
  }
}
