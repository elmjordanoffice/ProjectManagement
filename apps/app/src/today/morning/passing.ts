/**
 * The lens of the morning in a browser (`lens.ts`). Today is all there from the first moment, and is read and pressed under
 * it: nothing waits for it, and nothing is hidden but the place it gathers into. It is drawn once and then only moved and
 * scaled, in nine parts, so that its corners stay round and its rim as fine as it is while it changes its shape. The first
 * press, key, scroll or turn of the wheel ends it, and still does what it was for.
 */
import { LIGHT, liquidGlass, type Appearance } from '@almodeer/tokens';
import { LEAVING } from '../../kit/frame/smooth';
import { asItLooked } from '../../kit/parts/looked';
import type { Box } from '../../kit/tiles/parting';
import { acrossAt, ARRIVES, fallsAt, partedAt, ROUND, stoneAt, strongAt, TAKES, type Lens } from './lens';

const FRAMES = Math.round((TAKES / 1000) * 60);
const ENDS = ['pointerdown', 'keydown', 'wheel', 'touchmove'] as const;

/** Room round it for its shadow, how long the straight part between two corners is drawn, and how wide its rim is. */
const AROUND = 48;
const STRAIGHT = 8;
const RIM = 1.25;

const placed = (node: HTMLElement): HTMLElement => {
  Object.assign(node.style, { position: 'absolute', inset: '0 auto auto 0', transformOrigin: '0 0' });
  return node;
};

/** The whole lens as it is drawn once, with the light on it as on every pane of glass (`glassEdges`, `glassRim`). */
function drawing(round: number, look: Appearance, dense: number): HTMLCanvasElement {
  const { lit, rim, sheen } = liquidGlass[look];
  const long = 2 * round + STRAIGHT;
  const all = long + 2 * AROUND;
  const node = document.createElement('canvas');
  node.width = node.height = Math.ceil(all * dense);
  const ink = node.getContext('2d')!;
  ink.scale(dense, dense);
  const shape = (inset: number) => {
    const path = new Path2D();
    path.roundRect(AROUND + inset, AROUND + inset, long - 2 * inset, long - 2 * inset, round - inset);
    return path;
  };
  const lens = shape(0);
  const around = new Path2D();
  around.rect(-all, -all, 3 * all, 3 * all);
  around.addPath(lens);
  // Only the shadow of a shape: the shape itself is filled far beside the drawing. A shadow isn't scaled with the rest.
  const aside = 3 * all;
  const shaded = (path: Path2D, colour: string, blur: number, down: number, rule: CanvasFillRule) => {
    Object.assign(ink, { shadowColor: colour, shadowBlur: blur * dense, shadowOffsetX: aside * dense, shadowOffsetY: down * dense });
    const moved = new Path2D();
    moved.addPath(path, new DOMMatrix([1, 0, 0, 1, -aside, 0]));
    ink.fill(moved, rule);
  };
  ink.save();
  ink.clip(around, 'evenodd');
  shaded(shape(10), 'rgba(29, 29, 31, 0.3)', 26, 10, 'nonzero');
  shaded(shape(0), 'rgba(29, 29, 31, 0.2)', 1, 0, 'nonzero');
  ink.restore();
  ink.save();
  ink.clip(lens);
  shaded(around, lit.round, 20, 0, 'evenodd');
  shaded(around, lit.head, 1, 1, 'evenodd');
  ink.restore();
  const light = ink.createLinearGradient(0, AROUND, 0, AROUND + long);
  light.addColorStop(0, `rgba(255, 255, 255, ${sheen})`);
  light.addColorStop(0.34, 'rgba(255, 255, 255, 0)');
  ink.fillStyle = light;
  ink.fill(lens);
  const turns = ink.createConicGradient(((LIGHT - 90) * Math.PI) / 180, all / 2, all / 2);
  for (const [at, colour] of [[0, rim.bright], [62, rim.dim], [128, rim.dim], [180, rim.bright], [242, rim.dim], [304, rim.dim], [360, rim.bright]] as const) turns.addColorStop(at / 360, colour);
  ink.strokeStyle = turns;
  ink.lineWidth = RIM;
  ink.stroke(shape(RIM / 2));
  return node;
}

/** A lens in nine parts, three across and three down, each its own piece of the drawing. */
function inParts(round: number, look: Appearance): { parts: HTMLElement[]; at: (lens: Lens) => string[] } {
  const corner = AROUND + round;
  const dense = Math.min(2, window.devicePixelRatio);
  const from = drawing(round, look, dense);
  const cuts = [
    { from: 0, long: corner },
    { from: corner, long: STRAIGHT },
    { from: corner + STRAIGHT, long: corner },
  ];
  const parts = cuts.flatMap((down) =>
    cuts.map((across) => {
      const part = document.createElement('canvas');
      part.width = Math.round(across.long * dense);
      part.height = Math.round(down.long * dense);
      Object.assign(part.style, { width: `${across.long}px`, height: `${down.long}px` });
      part.getContext('2d')!.drawImage(from, -across.from * dense, -down.from * dense);
      return placed(part);
    }),
  );
  /** Where each of the three begins, and by how much it is scaled. */
  const along = (start: number, long: number, r: number) => {
    const scale = r / round;
    return [
      { at: start - AROUND * scale, by: scale },
      { at: start + r, by: Math.max(0, long - 2 * r) / STRAIGHT },
      { at: start + long - r, by: scale },
    ];
  };
  return {
    parts,
    at: ({ x, y, w, h, round: r }) => {
      const across = along(x, w, r);
      return along(y, h, r).flatMap((down) => across.map((one) => `translate(${one.at.toFixed(2)}px, ${down.at.toFixed(2)}px) scale(${one.by.toFixed(4)}, ${down.by.toFixed(4)})`));
    },
  };
}

/** Passes over the page once. Gives back what ends it; does nothing where there is no place for it to gather into. */
export function passes({ look, phone, rtl }: { look: Appearance; phone: boolean; rtl: boolean }): () => void {
  const nothing = () => undefined;
  const main = document.getElementById('main');
  const bar = document.querySelector<HTMLElement>('[role="navigation"]');
  // Deputy is asked where its stone is at home (`stoneMark`): in the page's own head on a computer, beside the tab bar on a phone.
  const home = [...document.querySelectorAll('[data-stone="home"]')].find((node) => !!main?.contains(node) !== phone);
  const [field, stone] = [home?.closest<HTMLElement>('button, [role="button"]'), home?.querySelector('svg')];
  if (!main || !bar || !field || !stone) return nothing;
  // Something else is on its way already: one page in another's place, or a box that closes.
  if (document.querySelector(`[${LEAVING}]`)) return nothing;
  const corner = main.getBoundingClientRect();
  const boxOf = (node: Element): Box => {
    const { x, y, width: w, height: h } = node.getBoundingClientRect();
    return { x: x - corner.x, y: y - corner.y, w, h };
  };
  const [side, to, rests] = [boxOf(bar), boxOf(field), boxOf(stone)];
  const room = { width: corner.width, height: corner.height, rtl };
  const middle = { x: rests.x + rests.w / 2, y: rests.y + rests.h / 2 };
  const times = Array.from({ length: FRAMES + 1 }, (_, i) => i / FRAMES);
  const falls = phone ? times.map((p) => fallsAt(p, room, side, to)) : null;
  const first = falls?.map((one) => one.bar) ?? times.map((p) => acrossAt(p, room, rtl ? corner.width - side.x : side.x + side.w, to));

  const over = document.createElement('div');
  Object.assign(over.style, { position: 'absolute', inset: '0', overflow: 'hidden', pointerEvents: 'none', zIndex: '10' });
  over.setAttribute(LEAVING, '');
  over.setAttribute('aria-hidden', 'true');
  over.inert = true;
  const runs: Animation[] = [];
  const run = (node: Element, frames: Keyframe[]) => {
    const one = node.animate(frames, { duration: TAKES, easing: 'linear', fill: 'both' });
    runs.push(one);
    return one;
  };
  const shows = (ways: Lens[], strong: (p: number) => number) => {
    const { parts, at } = inParts(phone ? ROUND.falls : ROUND.across, look);
    const places = ways.map(at);
    over.append(...parts);
    parts.forEach((one, i) => run(one, places.map((place, frame) => ({ transform: place[i]!, opacity: strong(times[frame]!) }))));
  };
  const rides = placed(asItLooked(stone as unknown as HTMLElement));
  main.append(over);
  shows(first, strongAt);
  if (falls) shows(falls.map((one) => one.deputy), (p) => partedAt(p) * strongAt(p));
  over.append(rides);
  run(rides, times.map((p, i) => {
    const { x, y } = stoneAt(p, first[i]!, middle, phone);
    return { transform: `translate(${(x - rests.w / 2).toFixed(2)}px, ${(y - rests.h / 2).toFixed(2)}px)`, opacity: Math.min(1, p / 0.12) };
  }));
  // What it gathers into can be pressed and read out all the while. Glass fades in its layers: nothing round a pane may be half clear.
  const panes = phone ? [bar, field.parentElement!.parentElement!].flatMap((pane) => [...pane.children]) : [field];
  for (const pane of panes) run(pane, [{ opacity: 0 }, { opacity: 0, offset: ARRIVES.from }, { opacity: 1, offset: ARRIVES.to }, { opacity: 1 }]);
  // There is one stone: the one that rides, until it is there. A phone's bars lie over it, and it is there before they are.
  if (!phone) run(stone, [{ opacity: 0 }, { opacity: 0 }]);

  let ended = false;
  const ends = () => {
    if (ended) return;
    ended = true;
    for (const what of ENDS) window.removeEventListener(what, ends, true);
    window.removeEventListener('resize', ends);
    over.remove();
    for (const one of runs) one.cancel();
  };
  runs[0]!.onfinish = ends;
  for (const what of ENDS) window.addEventListener(what, ends, { capture: true, passive: true });
  window.addEventListener('resize', ends);
  return ends;
}
