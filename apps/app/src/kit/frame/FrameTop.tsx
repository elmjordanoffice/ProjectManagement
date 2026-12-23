import { createContext, useCallback, useContext, useLayoutEffect, type ComponentRef, type ReactNode, type Ref, type RefCallback } from 'react';
import { View, type ScrollView, type ViewStyle } from 'react-native';
import { web } from '../../ui/web';
import type { InFrame, Scroller } from './contract';

/** What the page tells the frame, and what the frame leaves to the page. */
export interface PageInFrame {
  /** What the page said of itself; null for one that said nothing. */
  page: InFrame | null;
  tell: (page: InFrame | null) => void;
  /** The line a phone's bar has no room for: it stands at the head of the page and goes with it. */
  line: ReactNode;
  scroller: Scroller;
}

export const PageInFrameContext = createContext<PageInFrame>({ page: null, tell: () => undefined, line: null, scroller: { current: null } });

/** A page of the new look says its name, the space above it on a phone, and whether it is read beside someone else. */
export function useInFrame({ name, back, shared, quiet, alone }: InFrame): void {
  const { tell } = useContext(PageInFrameContext);
  const above = back?.href;
  const words = back?.words;
  useLayoutEffect(() => {
    tell({ name, back: above !== undefined && words !== undefined ? { href: above, words } : null, shared, quiet, alone });
    return () => tell(null);
  }, [tell, name, above, words, shared, quiet, alone]);
}

/** What the page that is open said of itself, for whoever puts pages in the frame. */
export function usePageInFrame(): InFrame | null {
  return useContext(PageInFrameContext).page;
}

/** The `ref` of whatever scrolls the page, so that a press on its tab goes back to its top. */
export function useScroller(own?: Ref<ComponentRef<typeof ScrollView>>): RefCallback<ComponentRef<typeof ScrollView>> {
  const { scroller } = useContext(PageInFrameContext);
  return useCallback(
    (node: ComponentRef<typeof ScrollView> | null) => {
      const give = (to: ComponentRef<typeof ScrollView> | null) => {
        if (typeof own === 'function') own(to);
        else if (own) own.current = to;
      };
      scroller.current = node;
      give(node);
      return () => {
        if (scroller.current === node) scroller.current = null;
        give(null);
      };
    },
    [scroller, own],
  );
}

/** At the head of whatever scrolls on a phone: go-live's line, where the bar over it has room for the project's name alone. */
export function FrameTop({ inset = 20 }: { inset?: number }) {
  const { line } = useContext(PageInFrameContext);
  return line ? <View style={{ paddingHorizontal: inset, paddingBottom: 8 }}>{line}</View> : null;
}

/** What the keyboard is on is never left under a phone's tab bar: the web scrolls it clear, and the apps do it themselves. */
export const CLEAR_OF_BAR = web({ scrollPaddingTop: 16, scrollPaddingBottom: 102 }) as ViewStyle;
