/**
 * The line of time that has no dates yet is one thing on two pages. It stands at the foot of the tile a contract is chosen on, goes from
 * there to its place on the project's own page, and takes the contract's dates there. That page is what it is from its first frame: only
 * where the line is seen comes after, and what stands under it is seen once the line has passed. It has its own card's edges all the way,
 * so it only ever comes up.
 */
import { useLayoutEffect, useRef, type ComponentRef } from 'react';
import type { View } from 'react-native';
import { useLook } from '../kit';
import { framesOf, lasts } from '../kit/frame/smooth';
import { isWeb } from '../ui/web';
import { comesFrom } from './comesFrom';

const SOON = 0.42;
/** On a page that comes later than this, in milliseconds, nobody has the line in the eye any more: it simply stands in its place. */
const LATE = 1500;

let left: { top: number; when: number } | null = null;

const nodeOf = (view: ComponentRef<typeof View> | null) => (isWeb ? (view as unknown as HTMLElement | null) : null);

/** For the line on the tile. `leaves` is called as the person goes on with the file that was chosen. */
export function useLineLeaves() {
  const line = useRef<ComponentRef<typeof View>>(null);
  const leaves = () => {
    const at = nodeOf(line.current)?.getBoundingClientRect();
    left = at ? { top: at.top, when: performance.now() } : null;
  };
  return { line, leaves };
}

/** For its place on the project's own page. */
export function useLineComes() {
  const line = useRef<ComponentRef<typeof View>>(null);
  const { still } = useLook();
  useLayoutEffect(() => {
    const from = left;
    left = null;
    if (!from || still || performance.now() - from.when > LATE) return;
    // What stands over the line knows its size by then, and nothing has been painted yet.
    const frame = requestAnimationFrame(() => {
      const node = nodeOf(line.current);
      if (!node?.parentElement) return;
      const under = comesFrom(from.top, node.getBoundingClientRect(), node.parentElement.getBoundingClientRect().bottom);
      if (!under) return;
      const ways = framesOf({ way: 1, speed: 0 }, 0, SOON);
      const timing = { duration: lasts(ways.length), easing: 'linear' };
      node.animate(ways.map((way) => ({ translate: `0 ${(under * way).toFixed(2)}px` })), timing);
      for (let next = node.nextElementSibling; next; next = next.nextElementSibling) next.animate(ways.map((way) => ({ opacity: Math.max(0, 1 - way * 3) })), timing);
    });
    return () => cancelAnimationFrame(frame);
  }, [still]);
  return line;
}
