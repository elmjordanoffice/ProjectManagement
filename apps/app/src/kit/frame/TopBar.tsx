import { createContext, useContext, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { BAR_GROWS, movement } from '@almodeer/tokens';
import { web } from '../../ui/web';
import { useGround } from '../Ground';
import { useLook } from '../look';
import { useGrowth, type Said } from '../useGrowth';
import { Glass, GlassRow, Veil } from './Glass';
import { PageInFrameContext } from './room';

/** What a bar with one line of words takes, before anything in it has been measured. */
export const TOP_BAR = 64;
/** Under the bar, what its veil and the shadows of its glass still take. */
export const VEIL = 24;
/** Each piece is as round as it is tall while it holds two lines or fewer. */
export const PIECE = 52;
/** Between the two pieces. */
const APART = 8;

/** How wide the piece for what is open may be, beside the other. Null until the bar has been drawn. */
const HeadRoom = createContext<number | null>(null);

/** How much the words of a head grow with the reader's text size. `air` is what stands at both sides of them together. */
export function useHeadGrowth(said: readonly Said[], air: number): number {
  const { scale } = useLook();
  const room = useContext(HeadRoom);
  const grows = useGrowth((room ?? 0) - air, said);
  return room === null ? Math.min(scale, BAR_GROWS) : grows;
}

/**
 * The bar at the head of a phone: the way back, and two pieces of glass, one for what is open and one for what can be done.
 * The page passes under them and fades out behind. With larger text a piece grows with its words, and the page starts lower.
 */
export function TopBar({ back, head, end, height, onHeight, small = false, within = false }: { back?: ReactNode; head: ReactNode; end?: ReactNode; height: number; onHeight: (height: number) => void; /** The page has its room now. */ small?: boolean; /** It is drawn inside the page's own part, so it isn't the banner of the whole. */ within?: boolean }) {
  const ground = useGround();
  const { still } = useLook();
  const { inset, away } = useContext(PageInFrameContext);
  // It goes with the finger; with less motion asked for, it fades where it is.
  const gone = useAnimatedStyle(() => (still ? {} : { transform: [{ translateY: -(away?.get() ?? 0) }] }));
  const faded = still && small;
  const [row, setRow] = useState<number | null>(null);
  const [beside, setBeside] = useState<number | null>(null);
  const room = row === null || (end && beside === null) ? null : row - (end ? beside! + APART : 0);
  return (
    <Animated.View
      role={within ? undefined : 'banner'}
      pointerEvents={faded ? 'none' : 'box-none'}
      onLayout={(e) => onHeight(Math.ceil(e.nativeEvent.layout.height))}
      style={[{ position: 'absolute', zIndex: 15, top: 0, start: 0, end: 0, paddingTop: inset }, still ? [{ opacity: faded ? 0 : 1 }, web({ transition: `opacity ${movement.reducedFade}ms` })] : null, gone]}
    >
      <Veil ground={ground} height={height} />
      <View pointerEvents="box-none" style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: TOP_BAR, paddingVertical: 6, paddingHorizontal: 12 }}>
        {back}
        <GlassRow apart={APART} pointerEvents="box-none" onLayout={(e) => setRow(e.nativeEvent.layout.width)} style={{ flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'space-between' }}>
          <Glass kind="top" radius={PIECE / 2} style={{ flexShrink: 1, minWidth: 0, minHeight: PIECE }} inner={{ justifyContent: 'center' }}>
            <HeadRoom.Provider value={room}>{head}</HeadRoom.Provider>
          </Glass>
          {end ? (
            <Glass kind="top" radius={PIECE / 2} onLayout={(e) => setBeside(e.nativeEvent.layout.width)} style={{ height: PIECE }} inner={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4 }}>
              {end}
            </Glass>
          ) : null}
        </GlassRow>
      </View>
    </Animated.View>
  );
}
