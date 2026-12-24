import { createContext, useContext, useLayoutEffect, type ComponentRef, type ReactNode } from 'react';
import type { ScrollView, ViewStyle } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { web } from '../../ui/web';
import { useLook } from '../look';
import type { InFrame, Scroller } from './contract';

export type Follow = (node: ComponentRef<typeof ScrollView> | null) => void;

/** What the page tells the frame, and what the frame leaves to the page. */
export interface PageInFrame {
  /** What the page said of itself; null for one that said nothing. */
  page: InFrame | null;
  tell: (page: InFrame | null) => void;
  /** The line a phone's bar has no room for: it stands at the head of the page and goes with it. */
  line: ReactNode;
  scroller: Scroller;
  /** How far down from its top a phone's page passes under the bar at its head. */
  covered: number;
  /** What the bar at the head keeps clear of at the window's top: a camera, the time. */
  inset: number;
  /** Deputy's button for a page with a foot of its own in the tab bar's place; null for whoever has no Deputy. */
  dock: ReactNode;
  /** The page starts clear of the bar by itself. For one that doesn't, the frame does it. */
  clears: () => () => void;
  /** How much of a phone's bar at the head is out of the window: what stands under the bar goes up with it. */
  away: SharedValue<number> | null;
  /** Told whatever scrolls the page, as it comes and as it goes: the bars make room by it. */
  follow: Follow;
  /** Something on this page needs the bars whole: a row of cards whose feet stand over them. */
  stays: () => () => void;
}

const nothing = () => undefined;
/** Where no frame stands round the page: signing in, an invitation. */
const OUTSIDE: PageInFrame = { page: null, tell: nothing, line: null, scroller: { current: null }, covered: 0, inset: 0, dock: null, clears: () => nothing, away: null, follow: nothing, stays: () => nothing };
export const PageInFrameContext = createContext<PageInFrame>(OUTSIDE);

/** For a page with a head of its own: whether the frame stands round it, and what its head keeps clear of at the window's top. */
export function useOwnHead(): { framed: boolean; inset: number } {
  const frame = useContext(PageInFrameContext);
  const { top } = useSafeAreaInsets();
  return frame === OUTSIDE ? { framed: false, inset: top } : { framed: true, inset: frame.inset };
}

/** For whatever lays the head of a phone's page: the room it leaves there, which passes under the bar once it scrolls. */
export function useClearOfHead(mine = true): number {
  const { covered, clears } = useContext(PageInFrameContext);
  useLayoutEffect(() => (mine ? clears() : undefined), [mine, clears]);
  return covered;
}

/** How far from the top of a phone's page something that stays there while the page scrolls has to stand, to be under the bar and not behind it. */
export function useUnderBar(): number {
  return useContext(PageInFrameContext).covered;
}

/** For a page that is read between a phone's bars, and measured for them: they never fold over it. */
export function useWholeBars(on: boolean): void {
  const { stays } = useContext(PageInFrameContext);
  useLayoutEffect(() => (on ? stays() : undefined), [on, stays]);
}

/** The tab bar's height, and how far up from the window's foot it stands. */
export const TAB_BAR = { height: 64, up: 18 } as const;

/** How far up a phone's page the tab bar reaches: what stands at the foot of a page stands over it. */
export function useTabBarTop(): number {
  return Math.max(TAB_BAR.up, useSafeAreaInsets().bottom) + TAB_BAR.height;
}

/** For whatever scrolls a phone's page: what the keyboard is on is never left under a bar, or under `more` that stays below it. The web scrolls it clear, and the apps do it themselves. */
export function useKeptClear(more = 0): ViewStyle | null {
  const { layout } = useLook();
  const [head, foot] = [useUnderBar(), useTabBarTop()];
  return layout === 'phone' ? (web({ scrollPaddingTop: head + more + 16, scrollPaddingBottom: foot + 20 }) as ViewStyle) : null;
}
