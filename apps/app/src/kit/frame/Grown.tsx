import { useEffect, type ReactNode, type Ref } from 'react';
import type { ViewProps, ViewStyle } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { movement } from '@almodeer/tokens';
import { useLook } from '../look';
import type { TargetNode } from '../Target';

export type Growth =
  /** A menu: a little smaller, from its button's corner. */
  | 'menu'
  /** A panel: from its button itself. */
  | 'button'
  /** A sheet: up from the window's foot. */
  | 'foot';

const FROM = { menu: 0.96, button: 0.3 } as const;

/** Something that grows from what opened it. With less motion asked for it fades in at its place. */
export function Grown({ how, from, style, children, ref, ...rest }: Omit<ViewProps, 'style' | 'ref'> & { how: Growth; /** The corner it grows from. */ from: string; style?: ViewStyle; children: ReactNode; ref?: Ref<TargetNode> }) {
  const { still, window } = useLook();
  const at = useSharedValue(0);
  useEffect(() => {
    at.set(withTiming(1, { duration: still ? movement.reducedFade : movement.standard, easing: Easing.bezier(...movement.curve), reduceMotion: ReduceMotion.Never }));
  }, [at, still]);
  const { height } = window;
  const grown = useAnimatedStyle(() => {
    const t = at.get();
    if (still) return { opacity: t };
    if (how === 'foot') return { transform: [{ translateY: (1 - t) * height }] };
    return { opacity: Math.min(1, t * 1.6), transform: [{ scale: FROM[how] + (1 - FROM[how]) * t }] };
  });
  return (
    <Animated.View {...rest} ref={ref} style={[style, { transformOrigin: from }, grown]}>
      {children}
    </Animated.View>
  );
}
