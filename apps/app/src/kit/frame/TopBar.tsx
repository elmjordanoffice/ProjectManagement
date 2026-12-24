import { useContext, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { movement } from '@almodeer/tokens';
import { web } from '../../ui/web';
import { useGround } from '../Ground';
import { useLook } from '../look';
import { Glass, GlassRow, Veil } from './Glass';
import { PageInFrameContext } from './room';

/** What a bar with one line of words takes, before anything in it has been measured. */
export const TOP_BAR = 64;
/** Under the bar, what its veil and the shadows of its glass still take. */
export const VEIL = 24;
/** Each piece is as round as it is tall while it holds two lines or fewer. */
export const PIECE = 52;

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
        <GlassRow apart={8} pointerEvents="box-none" style={{ flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'space-between' }}>
          <Glass kind="top" radius={PIECE / 2} style={{ flexShrink: 1, minWidth: 0, minHeight: PIECE }} inner={{ justifyContent: 'center' }}>
            {head}
          </Glass>
          {end ? (
            <Glass kind="top" radius={PIECE / 2} style={{ height: PIECE }} inner={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4 }}>
              {end}
            </Glass>
          ) : null}
        </GlassRow>
      </View>
    </Animated.View>
  );
}
