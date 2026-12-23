import { useContext, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, type GestureResponderHandlers } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { movement } from '@almodeer/tokens';
import { useLook } from '../look';
import { letGo, type Rest } from './pull';

/** A finger that stood still this long before it let go threw nothing. */
const STOOD = 80;
/** A browser sends a click after a pull that ends on the handle. Within this long of letting go, it isn't a press. */
const CLICK = 300;
const curve = Easing.bezier(...movement.curve);

export interface Pull {
  /** The sheet's height, and how far down it is pulled. */
  style: { height: Animated.AnimatedInterpolation<number>; transform: { translateY: Animated.AnimatedInterpolation<number> }[] };
  /** For the part of it a finger pulls. */
  handlers: GestureResponderHandlers;
  whole: boolean;
  /** To the whole screen and back, without a pull. */
  turn: () => void;
}

/** A phone's sheet under a finger: down closes it, up takes it to the whole screen. `share` is how much of the screen it opens on. */
export function usePull(share: number, onClose: () => void): Pull {
  const { window, still } = useLook();
  const top = useContext(SafeAreaInsetsContext)?.top ?? 0;
  const whole = window.height - top;
  const part = Math.min(window.height * share, whole);
  const [rest, setRest] = useState<Exclude<Rest, 'closed'>>('part');
  // How much of it stands on the screen. Under `part` it slides down as it is; over it, it grows.
  const [at] = useState(() => new Animated.Value(part));

  const goTo = useEffectEvent((next: Rest) => {
    if (next !== 'closed') setRest(next);
    Animated.timing(at, { toValue: { part, whole, closed: 0 }[next], duration: still ? 0 : movement.standard, easing: curve, useNativeDriver: false }).start(({ finished }) => {
      if (finished && next === 'closed') onClose();
    });
  });
  const stands = rest === 'whole' ? whole : part;
  const movedAt = useRef(0);
  const moved = useEffectEvent((dy: number) => {
    movedAt.current = performance.now();
    at.setValue(Math.min(stands - dy, whole));
  });
  const leftAt = useRef(-CLICK);
  const left = useEffectEvent((dy: number, speed: number) => {
    leftAt.current = performance.now();
    goTo(letGo({ part, whole, from: rest, at: stands - dy, speed: leftAt.current - movedAt.current > STOOD ? 0 : speed }));
  });

  // The window turned, or its height changed under a keyboard.
  const settle = useEffectEvent(() => at.setValue(stands));
  useEffect(() => settle(), [part, whole]);

  const pan = useMemo(
    () =>
      PanResponder.create({
        // A press on what stands in the head stays a press: only a pull up or down is taken.
        onMoveShouldSetPanResponderCapture: (_, { dx, dy }) => Math.abs(dy) > 4 && Math.abs(dy) > Math.abs(dx),
        onPanResponderMove: (_, { dy }) => moved(dy),
        onPanResponderRelease: (_, { dy, vy }) => left(dy, vy),
        onPanResponderTerminate: () => left(0, 0),
      }),
    [],
  );

  return {
    style: {
      height: at.interpolate({ inputRange: [0, part, whole], outputRange: [part, part, whole] }),
      transform: [{ translateY: at.interpolate({ inputRange: [0, part, whole], outputRange: [part, 0, 0] }) }],
    },
    handlers: pan.panHandlers,
    whole: rest === 'whole',
    turn: () => {
      if (performance.now() - leftAt.current > CLICK) goTo(rest === 'whole' ? 'part' : 'whole');
    },
  };
}
