import { useCallback, useContext, useRef, type ComponentRef } from 'react';
import { ScrollView, type View } from 'react-native';
import { isWeb } from '../../ui/web';
import { PageInFrameContext } from '../frame/room';
import { useLook } from '../look';

type Node = ComponentRef<typeof View>;

/** Whatever scrolls the page, as the browser has it. */
const scrolled = (scroller: ComponentRef<typeof ScrollView> | null) => (isWeb && scroller ? (scroller.getScrollableNode() as unknown as HTMLElement) : null);

export interface Spots {
  /** The `ref` of what can be gone to. */
  spot: (key: string) => (node: Node | null) => void;
  /** Brings it a third of the way down the window. `now` is for a page that opens there. */
  goTo: (key: string, now?: boolean) => void;
  /** The last of these that has come to where the reader is. Null before the first, and in the apps, which show no outline. */
  reached: (keys: readonly string[]) => string | null;
}

/** The places of a long paper that a press leads to: its parts, its clauses. */
export function useSpots(): Spots {
  const nodes = useRef(new Map<string, Node>());
  const refs = useRef(new Map<string, (node: Node | null) => void>());
  const { scroller } = useContext(PageInFrameContext);
  const { still, window } = useLook();
  const spot = useCallback((key: string) => {
    const has = refs.current.get(key);
    if (has) return has;
    const set = (node: Node | null) => {
      if (node) nodes.current.set(key, node);
      else nodes.current.delete(key);
    };
    refs.current.set(key, set);
    return set;
  }, []);
  const goTo = useCallback(
    (key: string, now = false) => {
      const node = nodes.current.get(key);
      const page = scroller.current;
      if (!node || !page) return;
      const pane = scrolled(page);
      if (pane) {
        const top = (node as unknown as HTMLElement).getBoundingClientRect().top - pane.getBoundingClientRect().top;
        page.scrollTo({ y: Math.max(0, pane.scrollTop + top - pane.clientHeight / 3), animated: !now && !still });
        return;
      }
      const inside = page.getInnerViewRef() as Parameters<Node['measureLayout']>[0] | null;
      if (inside) node.measureLayout(inside, (_x, y) => page.scrollTo({ y: Math.max(0, y - window.height / 3), animated: !now && !still }));
    },
    [scroller, still, window.height],
  );
  const reached = useCallback(
    (keys: readonly string[]) => {
      const pane = scrolled(scroller.current);
      if (!pane) return null;
      const line = pane.getBoundingClientRect().top + pane.clientHeight / 3 + 8;
      let last: string | null = null;
      for (const key of keys) {
        const node = nodes.current.get(key) as unknown as HTMLElement | undefined;
        if (node && node.getBoundingClientRect().top <= line) last = key;
      }
      // At the foot of the page the last parts can't come that far up.
      return pane.scrollTop + pane.clientHeight >= pane.scrollHeight - 2 ? (keys.at(-1) ?? last) : last;
    },
    [scroller],
  );
  return { spot, goTo, reached };
}
