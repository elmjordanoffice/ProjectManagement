/**
 * A milestone is met while its panel is open, in a browser: the line runs to its stone, the stone fills, and one thin line goes
 * out over the page. The marks that are ink because of it are so as that line passes, and never before the stone is full. The
 * server has said so by then, so the panel says all of it from the first frame: everything can be read and pressed, and any
 * press brings the end at once.
 */
import { movement } from '@almodeer/tokens';
import { lasts, LEAVING } from '../kit/frame/smooth';
import { FILLS, FULL, passes, rings, RUNS, WIDTH } from './reaching';

/** What a part of the panel is to the moment: the line that runs, or a mark that is ink because of it (`data-reach`). */
const inIt = (panel: Element, what: 'line' | 'mark') => [...panel.querySelectorAll<HTMLElement>(`[data-reach="${what}"]`)];
/** A mark is ink in this time. */
const INK = 220;
const PRESSES = ['pointerdown', 'wheel', 'keydown'] as const;

const middle = (node: Element) => {
  const { x, y, width, height } = node.getBoundingClientRect();
  return { x: x + width / 2, y: y + height / 2 };
};

/** Starts it from the stone, and gives back what ends it. `over` is told once, when nothing moves any more. */
export function reaches(stone: HTMLElement, { still, colour }: { still: boolean; colour: string }, over: () => void): () => void {
  const panel = stone.closest('[role="dialog"], [role="complementary"]') ?? document.body;
  const marks = inIt(panel, 'mark');
  const runs: Animation[] = [];
  const waits = { easing: 'linear', fill: 'backwards' } as const;
  const box = document.createElement('div');
  let ended = false;
  const ends = () => {
    if (ended) return;
    ended = true;
    for (const what of PRESSES) window.removeEventListener(what, ends, true);
    for (const run of runs) {
      run.onfinish = null;
      run.cancel();
    }
    box.remove();
    over();
  };
  if (still) for (const node of [stone, ...marks]) runs.push(node.animate([{ opacity: 0 }, { opacity: 1 }], { duration: movement.reducedFade, ...waits }));
  else {
    const lines = inIt(panel, 'line');
    for (const line of lines) runs.push(line.animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { duration: RUNS, easing: 'ease-in-out', fill: 'backwards' }));
    const full = lines.length ? RUNS : 0;
    runs.push(stone.animate(FILLS.map((size) => ({ transform: `scale(${size.toFixed(4)})` })), { delay: full, duration: lasts(FILLS.length), ...waits }));

    const from = middle(stone);
    const far = (node: Element) => Math.hypot(middle(node).x - from.x, middle(node).y - from.y);
    const reach = Math.max(from.x, window.innerWidth - from.x, from.y, window.innerHeight - from.y);
    for (const node of marks) runs.push(node.animate([{ opacity: 0 }, { opacity: 1 }], { delay: full + Math.max(FULL, passes(far(node), reach)), duration: INK, easing: 'ease-out', fill: 'backwards' }));

    box.setAttribute(LEAVING, '');
    box.setAttribute('aria-hidden', 'true');
    Object.assign(box.style, { position: 'fixed', inset: '0', overflow: 'hidden', pointerEvents: 'none', zIndex: '60' });
    for (const { radius, after, takes, at } of rings(reach)) {
      const ring = document.createElement('div');
      Object.assign(ring.style, { position: 'absolute', inset: '0 auto auto 0', width: `${radius * 2}px`, height: `${radius * 2}px`, margin: `${from.y - radius}px 0 0 ${from.x - radius}px`, boxSizing: 'border-box', border: `${WIDTH}px solid ${colour}`, borderRadius: '50%', opacity: '0' });
      box.append(ring);
      runs.push(ring.animate(at.map(({ scale, opacity }) => ({ transform: `scale(${scale})`, opacity })), { delay: full + after, duration: takes, easing: 'linear' }));
    }
    document.body.append(box);
  }
  let left = runs.length;
  for (const run of runs) run.onfinish = () => --left || ends();
  for (const what of PRESSES) window.addEventListener(what, ends, { capture: true, passive: true });
  return ends;
}
