import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { Pressable, type GestureResponderEvent, type ViewProps, type ViewStyle } from 'react-native';
import Animated, { FadeOutDown, interpolate, ReduceMotion, useAnimatedStyle, useDerivedValue, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { movement } from '@almodeer/tokens';
import { useLook } from '../look';
import { pressed } from '../pressed';
import type { TargetNode } from '../Target';
import { StrengthContext } from './growth';
import type { Thrown } from './moving';
import { answers, isMeant, moves, towards, type Growth } from './smooth';

export interface GrownProps extends Omit<ViewProps, 'style' | 'ref'> {
  how: Growth;
  /** Of two that open in one place, the second takes over from the first. */
  place: string;
  /** The corner a menu comes from. */
  corner?: string;
  /** The middle of a panel in the window: it comes from what was pressed, towards here. */
  middle?: { x: number; y: number };
  /** Dims what is behind it, as far as it is there itself. A press on it closes. */
  dims?: { colour: string; onPress: () => void };
  /** It knows where it stands. Until then it isn't seen. */
  ready?: boolean;
  /** How much of the window a sheet stands on. Left out, it is as much as it takes. */
  tall?: number;
  /** There is no pane of glass in it: it is one layer, and is as strong as it is on its way. */
  solid?: boolean;
  /** How a finger left it, as it goes. */
  thrown?: () => Thrown | null;
  style?: ViewStyle;
  children: ReactNode;
  ref?: Ref<TargetNode>;
}

/**
 * What opens, in the apps: a spring takes it to its place, and what it was opened from stays lit meanwhile. It goes with the
 * window it stands in, which the system fades with everything in it (`Layer`). A message has no window and fades by itself.
 */
export function Grown({ how, place: _place, corner, middle, dims, ready = true, tall = 0, solid = false, thrown: _thrown, style, children, ref, ...rest }: GrownProps) {
  const { still, rtl, window } = useLook();
  const way = useSharedValue(0);
  const far = (tall || window.height) + 24;
  const { opens } = moves[how];
  const soon = useRef(how === 'sheet' ? answers(opens, far) : opens);
  // The system sends a press to what is on the screen, so before it is there, nothing in it is pressed.
  const drawn = useRef<number | null>(null);
  useEffect(() => {
    if (!ready) return;
    drawn.current = performance.now();
    way.set(still ? withTiming(1, { duration: movement.reducedFade, reduceMotion: ReduceMotion.Never }) : withSpring(1, { duration: soon.current * 1000, dampingRatio: 1, reduceMotion: ReduceMotion.Never }));
    return how === 'message' ? undefined : pressed.hold(() => drawn.current);
  }, [way, ready, still, how]);
  const [asked] = useState(() => pressed.asked());
  const second = ({ nativeEvent: at }: GestureResponderEvent) => !isMeant(asked, drawn.current, { x: at.pageX, y: at.pageY, time: performance.now() }, null);
  const [from] = useState(() => towards(how, middle ? pressed.at() : null, middle ?? { x: 0, y: 0 }, rtl));
  const { full, scale } = moves[how];
  const goes = how === 'message' ? FadeOutDown.duration(moves.message.closes * 1000) : undefined;
  const strength = useDerivedValue(() => (still ? way.get() : full ? Math.min(1, way.get() / full) : 1));
  const stands = useAnimatedStyle(() => {
    if (still) return {};
    const at = way.get();
    if (how === 'sheet') return { transform: [{ translateY: (1 - at) * far }] };
    return { transform: [{ translateX: from.x * (1 - at) }, { translateY: from.y * (1 - at) }, { scale: interpolate(at, [0, 1], [scale, 1]) }] };
  });
  const dimmed = useAnimatedStyle(() => ({ opacity: how === 'sheet' ? way.get() : strength.get() }));
  return (
    <StrengthContext.Provider value={how === 'sheet' && !still ? null : strength}>
      {dims ? (
        <Animated.View style={[{ position: 'absolute', inset: 0, backgroundColor: dims.colour }, dimmed]}>
          <Pressable aria-hidden accessible={false} onPress={(e) => second(e) || dims.onPress()} style={{ flex: 1 }} />
        </Animated.View>
      ) : null}
      <Animated.View {...rest} ref={ref} onStartShouldSetResponderCapture={second} exiting={goes} style={[style, corner ? { transformOrigin: corner } : null, stands, solid && how !== 'sheet' ? dimmed : null]}>
        {children}
      </Animated.View>
    </StrengthContext.Provider>
  );
}
