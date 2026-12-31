import { useContext, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { isWeb, web } from '../../ui/web';
import { useGround } from '../Ground';
import { useLook } from '../look';
import { useInTile } from '../tiles/look';
import { useTileRoom } from '../tiles/Tile';
import { PageInFrameContext } from './room';

/** Over it and under it, so what passes behind is cut clear of it. */
const OVER = 8;
const UNDER = 6;
/** What it takes of a page, once it stays there. */
export const STUCK = 44 + OVER + UNDER;

/**
 * One thing that stays under a phone's bar while the page goes on behind it, and goes up to the window's head when the bar
 * does. Until the page has brought it there it keeps its own place: moved up with the bar from where it stands, it would
 * cover what is over it and leave a hole under it. It stands straight in whatever scrolls the page.
 */
export function Stuck({ children }: { children: ReactNode }) {
  const { columns } = useLook();
  const tile = useInTile();
  const { pad } = useTileRoom();
  // As wide as what it stands in: its tile, or the window.
  const [start, end] = tile ? [pad, pad] : [columns.start, columns.end];
  const ground = useGround();
  const { covered, inset, away } = useContext(PageInFrameContext);
  const up = Math.max(0, covered - inset);
  // Where it stops goes up, and not the thing itself: until it has come that far it goes with the page, under what stands before it.
  const stops = useAnimatedStyle(() => (isWeb ? { top: covered - Math.min(away?.get() ?? 0, up) } : {}));
  return (
    <Animated.View style={[styles.over, { paddingTop: OVER, paddingBottom: UNDER, marginStart: -start, marginEnd: -end, paddingStart: start, paddingEnd: end, backgroundColor: ground }, web({ position: 'sticky' }), stops]}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({ over: { zIndex: 5 } });
