/**
 * Today and the Schedule are two sides of the same work, so in a browser something goes from one to the other as the page
 * changes (`schedule/way.ts`). Each page says here when it comes and when the router lets go of it; what is seen between the
 * two comes with the Schedule's own code, and until that is here the page simply changes.
 */
import { useLayoutEffect, useRef, type ComponentRef, type ReactNode } from 'react';
import { View } from 'react-native';
import { useLook } from '../kit/look';
import { isWeb, web } from '../ui/web';

export type Side = 'today' | 'schedule';

/** How far each part of a page was scrolled: the browser forgets it with the page. */
export type Scrolled = ReadonlyMap<Element, { x: number; y: number }>;

export interface Way {
  /** The page still stands there, and is gone in a moment. */
  leaves: (side: Side, page: HTMLElement, scrolled: Scrolled) => void;
  comes: (side: Side, still: boolean) => void;
}

export const between: { way: Way | null } = { way: null };

export function Between({ side, children }: { side: Side; children: ReactNode }) {
  const { still } = useLook();
  const box = useRef<ComponentRef<typeof View>>(null);
  const calm = useRef(still);
  useLayoutEffect(() => {
    calm.current = still;
  });
  useLayoutEffect(() => {
    if (!isWeb) return;
    const page = box.current as unknown as HTMLElement;
    const scrolled = new Map<Element, { x: number; y: number }>();
    const scrolls = ({ target }: Event) => {
      if (target instanceof Element) scrolled.set(target, { x: target.scrollLeft, y: target.scrollTop });
    };
    page.addEventListener('scroll', scrolls, { capture: true, passive: true });
    between.way?.comes(side, calm.current);
    return () => {
      page.removeEventListener('scroll', scrolls, true);
      between.way?.leaves(side, page, scrolled);
    };
  }, [side]);
  if (!isWeb) return children;
  // It has no box of its own: the page lies as if it weren't there.
  return (
    <View ref={box} style={web({ display: 'contents' })}>
      {children}
    </View>
  );
}
