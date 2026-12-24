import { useCallback, useContext, useLayoutEffect, useMemo, type ComponentRef, type ReactNode, type Ref, type RefCallback } from 'react';
import { View, type ScrollView } from 'react-native';
import { Ground } from '../Ground';
import type { InFrame } from './contract';
import { PageInFrameContext, ToFrameContext, useClearOfHead, useWholeBars, type PageInFrame } from './room';

/** A page of the new look says its name, the space above it on a phone, and whether it is read beside someone else. */
export function useInFrame({ name, back, shared, wide, quiet, lit, alone }: InFrame): void {
  const { tell } = useContext(ToFrameContext);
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
  const { scroller, follow } = useContext(ToFrameContext);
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

/**
 * Something stands over a page and doesn't scroll with it: the two start under a phone's bar, and `add` more of the page passes
 * under what floats there. `still` is a line said of the whole page, on a ground of its own from the window's edge down.
 */
export function UnderTheBar({ held, still, add = 0, children }: { /** It stands there now. */ held: boolean; still?: ReactNode; add?: number; children: ReactNode }) {
  const frame = useContext(PageInFrameContext);
  const { covered, inset } = frame;
  useClearOfHead(held);
  useWholeBars(held);
  const top = held ? Math.max(covered, inset) : 0;
  // Under a phone's bar the page starts a step below the line.
  const step = still && top ? 8 : 0;
  const under = useMemo<PageInFrame>(() => (held ? { ...frame, covered: add + step, inset: 0 } : add ? { ...frame, covered: covered + add } : frame), [held, add, step, frame, covered]);
  const room = { paddingTop: top };
  return (
    <PageInFrameContext.Provider value={under}>
      <View style={[{ flex: 1, minHeight: 0 }, still ? null : room]}>
        {still ? (
          <Ground of="quiet" style={room}>
            {still}
          </Ground>
        ) : null}
        {children}
      </View>
    </PageInFrameContext.Provider>
  );
}
