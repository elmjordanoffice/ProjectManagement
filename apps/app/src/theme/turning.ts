/**
 * A page turns from light to dark, or from one language to the other, in a browser. The page itself has changed by the first
 * frame, and can be pressed and read out from then on. Over it, out of reach, lies the page as it was, and gives way: night
 * goes out in a ring from what was pressed, and a page that is written the other way comes behind its sidebar as that crosses
 * to its new side. The first press, key or turn of the wheel ends it, and still does what it was for.
 *
 * A window over the page can only be moved and scaled without drawing the page again (`spread.ts`), and a ring has no inside
 * that way. So the ring holds the new page a second time, and stands over the old one.
 */
import { movement } from '@almodeer/tokens';
import { LEAVING } from '../kit/frame/smooth';
import { asItLooked, NAMES } from '../kit/parts/looked';
import { CROSSES, crossing, FADES, LEAVES, reachOf, RETURNS, ringOf, SPREADS } from './spread';

/** What a turn is drawn by: with less motion or on a phone it only fades. */
export interface Turn {
  still: boolean;
  phone: boolean;
  /** Where in the window the press was. */
  from: { x: number; y: number } | null;
}

/** A page of more parts than this isn't copied a second time: it would keep the press waiting on a slow computer. */
const MOST = 5000;
const PRESSES = ['pointerdown', 'wheel', 'keydown'] as const;
/** By these a part of a drawing is drawn with another of the same drawing. */
const DRAWN_BY = ['fill', 'stroke', 'mask', 'filter', 'clip-path'];

const all = (of: Element): Element[] => [of, ...of.querySelectorAll('*')];
/** What stands in the window: the page, and every box that is open over it. */
const standing = () => [...document.body.children].filter((node): node is HTMLElement => node instanceof HTMLElement && !/^(SCRIPT|STYLE|LINK)$/.test(node.tagName) && !node.hasAttribute(LEAVING));
const sidebarOf = (of: ParentNode) => of.querySelector<HTMLElement>('[role="navigation"] > [data-glass="side"], [role="navigation"] > [data-glass="plain"]')?.parentElement ?? null;
/** What of a box fades. Glass takes in what is behind it only as long as nothing round it is less than whole, so it fades by itself, and so do the words on it. */
const layers = (boxes: readonly HTMLElement[]) =>
  boxes.flatMap((one) => {
    const panes = [...one.querySelectorAll('[data-glass]')].flatMap((glass) => [...glass.parentElement!.children]);
    return panes.length ? panes : [one];
  });

function box(style: Partial<CSSStyleDeclaration>, ...inside: Node[]): HTMLElement {
  const node = document.createElement('div');
  Object.assign(node.style, style);
  node.append(...inside);
  return node;
}
const WHOLE = { position: 'absolute', inset: '0' } as const;
/** Where it stands in the window, whichever way the page's lines run. */
const at = (x: number, y: number, width: number, height: number) => ({ position: 'absolute', inset: `${y}px auto auto ${x}px`, width: `${width}px`, height: `${height}px` });
/** What is written as a page was then: in its language, with its lines running its way. */
const asWritten = (page: { dir: string; lang: string }, style: Partial<CSSStyleDeclaration>, ...inside: Node[]) => Object.assign(box(style, ...inside), page);

/**
 * The letters of the other language come once a mouse, a finger or the keyboard is on the words that offer it: without them the
 * page would show nothing for its words as it is first seen in it. Nobody who only passes by fetches them.
 */
const HOW = ['pointerover', 'pointerdown', 'focusin'] as const;
const nears = ({ target }: Event) => {
  const offered = target instanceof Element ? target.closest<HTMLElement>('[lang]') : null;
  if (!offered || offered.lang === document.documentElement.lang) return;
  for (const how of HOW) window.removeEventListener(how, nears, true);
  for (const face of document.fonts) if (face.status === 'unloaded') face.load().catch(() => undefined);
};
for (const how of HOW) window.addEventListener(how, nears, { capture: true, passive: true });

let copies = 0;

/** The window as it looks now, with everything open in it. `scrolls` puts what is scrolled where it was, once the copy is on the page. */
function copied(): { copy: HTMLElement; scrolls: () => void } {
  const own = `was-${(copies += 1)}-`;
  const { dir, lang, style } = document.documentElement;
  const copy = asWritten({ dir, lang }, { ...WHOLE, overflow: 'hidden', contain: 'strict', colorScheme: style.colorScheme, backgroundColor: getComputedStyle(document.body).backgroundColor });
  const scrolled: [node: Element, down: number, across: number][] = [];
  for (const live of standing()) {
    const twin = live.cloneNode(true) as HTMLElement;
    const { display, position, flexDirection } = getComputedStyle(live);
    if (position === 'static') {
      // The page's own rules know it by its name, which the copy doesn't have.
      const { x, y, width, height } = live.getBoundingClientRect();
      Object.assign(twin.style, at(x, y, width, height), { display, flexDirection });
    }
    const twins = all(twin);
    all(live).forEach((node, i) => {
      const { scrollTop: down, scrollLeft: across } = node;
      if (down || across) scrolled.push([twins[i]!, down, across]);
    });
    for (const node of twins) {
      const { id } = node;
      for (const name of NAMES) node.removeAttribute(name);
      if (node instanceof SVGElement) {
        // Its colours are the copy's own, and not those the page has by now.
        if (id) node.id = own + id;
        for (const by of DRAWN_BY) if (node.getAttribute(by)?.startsWith('url(#')) node.setAttribute(by, node.getAttribute(by)!.replace('url(#', `url(#${own}`));
      }
      if (node instanceof HTMLImageElement) node.decoding = 'sync';
    }
    copy.append(twin);
  }
  return { copy, scrolls: () => scrolled.forEach(([node, down, across]) => Object.assign(node, { scrollTop: down, scrollLeft: across })) };
}

/** What turns now, and what ends it. */
let turning: (() => void) | null = null;

/** Changes the page, and shows how. */
export function turns(change: () => void, { still, phone, from }: Turn): void {
  turning?.();
  const looked = () => `${document.documentElement.style.colorScheme} ${document.documentElement.dir}`;
  const before = looked();
  const { dir, lang } = document.documentElement;
  const was = copied();
  const side = sidebarOf(document)?.getBoundingClientRect();
  change();
  // React has drawn it by then, and nothing has been seen of it yet.
  queueMicrotask(() => {
    if (looked() === before) return;
    const layer = box({ position: 'fixed', inset: '0', overflow: 'hidden', pointerEvents: 'none', zIndex: '2147483000' });
    layer.setAttribute(LEAVING, '');
    layer.setAttribute('aria-hidden', 'true');
    layer.inert = true;
    const runs: Animation[] = [];
    let ended = false;
    const ends = () => {
      if (ended) return;
      ended = true;
      turning = null;
      for (const what of PRESSES) window.removeEventListener(what, ends, true);
      window.removeEventListener('resize', ends);
      layer.remove();
      for (const run of runs) run.cancel();
    };
    const run = (node: Element, frames: Keyframe[], options: KeyframeAnimationOptions) => {
      const one = node.animate(frames, { easing: 'linear', fill: 'both', ...options });
      runs.push(one);
      return one;
    };
    const last = calm() ?? (dir === document.documentElement.dir ? rings() : crosses()) ?? fades();
    last.onfinish = ends;
    for (const what of PRESSES) window.addEventListener(what, ends, { capture: true, passive: true });
    window.addEventListener('resize', ends);
    turning = ends;

    function fades(takes: number = FADES): Animation {
      layer.append(was.copy);
      document.body.append(layer);
      was.scrolls();
      return run(layer, [{ opacity: 1 }, { opacity: 0 }], { duration: takes });
    }
    function calm(): Animation | null {
      if (still) return fades(movement.reducedFade);
      return phone || document.body.getElementsByTagName('*').length > MOST ? fades() : null;
    }

    function rings(): Animation {
      const { innerWidth: width, innerHeight: height } = window;
      const { x, y } = from ?? { x: width / 2, y: height / 2 };
      const reach = reachOf({ x, y }, { width, height });
      const now = copied();
      const held = box({ ...at(reach - x, reach - y, width, height), transformOrigin: `${x}px ${y}px` }, now.copy);
      const ring = box({ ...at(x - reach, y - reach, 2 * reach, 2 * reach), borderRadius: '50%', overflow: 'hidden' }, held);
      layer.append(was.copy, ring);
      document.body.append(layer);
      was.scrolls();
      now.scrolls();
      const ways = ringOf(reach);
      run(held, ways.map((way) => ({ transform: `scale(${1 / way})` })), { duration: SPREADS });
      return run(ring, ways.map((way) => ({ transform: `scale(${way})` })), { duration: SPREADS });
    }

    function crosses(): Animation | null {
      const live = sidebarOf(document);
      const gone = sidebarOf(was.copy);
      if (!side || !live || !gone) return null;
      const width = window.innerWidth;
      const to = live.getBoundingClientRect();
      const ways = crossing();
      // The old page goes with the edge that crosses the window, and is held back by as much. That edge is behind the sidebar nearly all the way.
      const edge = (way: number) => (to.x > side.x ? way : -way) * width;
      const held = box(WHOLE, was.copy);
      const old = box({ ...WHOLE, overflow: 'hidden' }, held);
      // The sidebar that crosses is the new one, with the old one's words on it until they have gone.
      const crosser = asItLooked(live);
      const spoken = gone.cloneNode(true) as HTMLElement;
      gone.style.visibility = 'hidden';
      for (const one of [crosser, spoken]) Object.assign(one.style, { inset: '0', width: 'auto', maxHeight: 'none', zIndex: 'auto' });
      const wordsOn = (one: HTMLElement) => [...one.children].find((part) => !part.hasAttribute('aria-hidden'))!;
      for (const part of [...spoken.children]) if (part !== wordsOn(spoken)) part.remove();
      const pane = box(at(to.x, to.y, to.width, to.height), crosser, asWritten({ dir, lang }, WHOLE, spoken));
      // What was open over the page goes from where it stood, and what is open now comes to where it stands.
      const open = [...was.copy.children].filter((one): one is HTMLElement => one instanceof HTMLElement && !one.contains(gone));
      const opens = standing().filter((one) => !one.contains(live));
      const over = box(WHOLE);
      layer.append(old, pane, asWritten({ dir, lang }, WHOLE, ...open), over);
      document.body.append(layer);
      was.scrolls();
      for (const part of [wordsOn(spoken), ...layers(open)]) run(part, [{ opacity: 1 }, { opacity: 0 }], { duration: LEAVES });
      run(wordsOn(crosser), [{ opacity: 0 }, { opacity: 1 }], { delay: RETURNS.after, duration: RETURNS.takes }).onfinish = () => {
        // By now a box has found its new place, too.
        const now = opens.map(asItLooked);
        over.append(...now);
        for (const part of layers(now)) run(part, [{ opacity: 0 }, { opacity: 1 }], { duration: CROSSES - RETURNS.after - RETURNS.takes });
      };
      // Those of the page itself are pressed and read out where they are, and seen once theirs are there.
      for (const one of [live, ...opens]) run(one, [{ opacity: 0 }, { opacity: 0 }], { duration: CROSSES });
      run(old, ways.map((way) => ({ transform: `translateX(${edge(way)}px)` })), { duration: CROSSES });
      run(held, ways.map((way) => ({ transform: `translateX(${-edge(way)}px)` })), { duration: CROSSES });
      return run(pane, ways.map((way) => ({ transform: `translateX(${(side.x - to.x) * (1 - way)}px)` })), { duration: CROSSES });
    }
  });
}
