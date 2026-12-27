import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { movement } from '@almodeer/tokens';
import type { DealsProps, FrontPlaceProps } from './contract';

/** A stack of cards. In the apps for phones only the card that comes to the front moves (`FrontPlace`). */
export const Deals = ({ children, style }: DealsProps) => <View style={style}>{children}</View>;

/** The place of a card in its stack, for what moves it there. */
export const placed = (_place: 'waits' | 'under' | 'said' | 'none', _id: string): object => ({});
export const answers = (_id: string): object => ({});

/** Where the front card stands. One that comes there comes from where it waited. With less motion asked for it is simply there. */
export function FrontPlace({ id, still, children }: FrontPlaceProps) {
  const opened = useRef(true);
  useEffect(() => {
    opened.current = false;
  }, []);
  return (
    <Comes key={id} still={still || opened.current}>
      {children}
    </Comes>
  );
}

function Comes({ still, children }: Pick<FrontPlaceProps, 'still' | 'children'>) {
  const [moves] = useState(!still);
  const at = useSharedValue(moves ? 0 : 1);
  useEffect(() => {
    if (moves) at.set(withTiming(1, { duration: movement.standard, easing: Easing.bezier(...movement.curve), reduceMotion: ReduceMotion.Never }));
  }, [at, moves]);
  const coming = useAnimatedStyle(() => {
    const t = at.get();
    return { opacity: 0.4 + 0.6 * t, transform: [{ translateY: (t - 1) * 26 }, { scale: 0.96 + 0.04 * t }] };
  });
  return <Animated.View style={[{ flexGrow: 1 }, moves ? coming : null]}>{children}</Animated.View>;
}
