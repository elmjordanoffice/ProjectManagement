import { useLayoutEffect, useRef, type RefObject } from 'react';
import { isWeb } from '../../ui/web';
import { useLook } from '../look';
import type { TargetNode } from '../Target';
import { framesOf, lasts, LEAVING, moves } from './smooth';

/**
 * Messages that stand on one another. One that comes or goes changes the place of the others, and they go there as it comes,
 * in a browser. `end` is the side that they are held at.
 */
export function useStack(stack: RefObject<TargetNode | null>, end: 'top' | 'bottom', of: readonly unknown[]): void {
  const { still } = useLook();
  const places = useRef(new Map<HTMLElement, number>());
  useLayoutEffect(() => {
    if (!isWeb) return;
    const node = stack.current as unknown as HTMLElement | null;
    const [before, now] = [places.current, new Map<HTMLElement, number>()];
    for (const one of (node?.children ?? []) as Iterable<HTMLElement>) {
      if (one.hasAttribute(LEAVING)) continue;
      const at = end === 'top' ? one.offsetTop : one.offsetTop + one.offsetHeight - node!.offsetHeight;
      now.set(one, at);
      const by = (before.get(one) ?? at) - at;
      if (!by || still) continue;
      const ways = framesOf({ way: 0, speed: 0 }, 1, moves.message.opens);
      // Added to where it is by then, so one that is still on its way goes on from there.
      one.animate(ways.map((way) => ({ transform: `translateY(${(by * (1 - way)).toFixed(2)}px)` })), { duration: lasts(ways.length), easing: 'linear', composite: 'add' });
    }
    places.current = now;
  }, [stack, end, of, still]);
}
