import { useCallback, useContext, useLayoutEffect, useMemo, type ComponentRef, type ReactNode, type Ref, type RefCallback } from 'react';
import { View, type ScrollView } from 'react-native';
import type { InFrame } from './contract';
import { PageInFrameContext, useClearOfHead, useWholeBars, type PageInFrame } from './room';

/** A page of the new look says its name, the space above it on a phone, and whether it is read beside someone else. */
export function useInFrame({ name, back, shared, wide, quiet, lit, alone }: InFrame): void {
  const { tell } = useContext(PageInFrameContext);
  const above = back?.href;
  const words = back?.words;
  useLayoutEffect(() => {
    tell({ name, back: above !== undefined && words !== undefined ? { href: above, words } : null, shared, wide, quiet, lit, alone });
    return () => tell(null);
  }, [tell, name, above, words, shared, wide, quiet, lit, alone]);
}

/** What the page that is open said of itself, for whoever puts pages in the frame. */
export function usePageInFrame(): InFrame | null {
  return useContext(PageInFrameContext).page;
}

/** The `ref` of whatever scrolls the page, so that a press on its tab goes back to its top. */
export function useScroller(own?: Ref<ComponentRef<typeof ScrollView>>): RefCallback<ComponentRef<typeof ScrollView>> {
  const { scroller, follow } = useContext(PageInFrameContext);
  return useCallback(
    (node: ComponentRef<typeof ScrollView> | null) => {
      const give = (to: ComponentRef<typeof ScrollView> | null) => {
        if (typeof own === 'function') own(to);
        else if (own) own.current = to;
      };
      scroller.current = node;
      give(node);
      follow(node);
      return () => {
        if (scroller.current === node) {
          scroller.current = null;
          follow(null);
        }
        give(null);
      };
    },
    [scroller, own, follow],
  );
}

/** At the head of whatever scrolls on a phone: the room the page's bar stands over, and go-live's line where the bar has room for the project's name alone. */
export function FrameTop({ inset = 20 }: { inset?: number }) {
  const { line } = useContext(PageInFrameContext);
  const room = useClearOfHead();
  return line || room ? <View style={{ paddingTop: room, paddingHorizontal: inset, paddingBottom: line ? 8 : 0 }}>{line}</View> : null;
}

/** Something stands over a page and doesn't scroll with it: the two start under a phone's bar, and `add` more of the page passes under what floats there. */
export function UnderTheBar({ held, add = 0, children }: { /** It stands there now. */ held: boolean; add?: number; children: ReactNode }) {
  const frame = useContext(PageInFrameContext);
  const { covered, inset } = frame;
  useClearOfHead(held);
  useWholeBars(held);
  const under = useMemo<PageInFrame>(() => (held ? { ...frame, covered: add, inset: 0 } : add ? { ...frame, covered: covered + add } : frame), [held, add, frame, covered]);
  return (
    <PageInFrameContext.Provider value={under}>
      <View style={{ flex: 1, minHeight: 0, paddingTop: held ? Math.max(covered, inset) : 0 }}>{children}</View>
    </PageInFrameContext.Provider>
  );
}
