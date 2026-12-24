import { useLayoutEffect, useRef } from 'react';
import { ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { motion } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { ringStart, share } from './moves';

// The app reads the person's reduced-motion setting itself and gives each move its designed
// stand-in, the short fade, so Reanimated's own reading of that setting is turned off here.
const never = ReduceMotion.Never;
const spring = (preset: { readonly duration: number; readonly dampingRatio: number }) => ({ ...preset, reduceMotion: never });
const halfFade = { duration: motion.reducedFade.duration / 2, reduceMotion: never };

/** Under reduced motion a move becomes a fade: out, the new values taken while unseen, back in, 150 ms in all. */
function fadeThrough(opacity: SharedValue<number>, changes: [SharedValue<number>, number][]): void {
  opacity.set(withSequence(never, withTiming(0, halfFade), withTiming(1, halfFade)));
  for (const [value, to] of changes) value.set(withDelay(halfFade.duration, withTiming(to, { duration: 0, reduceMotion: never }), never));
}

/**
 * A ring's fill, from none (0) to all (1), for an animated arc. It starts at the value the person
 * last saw and moves to `value`, or is drawn in place when no earlier value is known; afterwards it
 * moves to each new value. Under reduced motion it fades out and back in with its new value: put
 * `style` on the view that holds the ring.
 */
export function useRingFill(value: number, lastSeen?: number | null) {
  const t = useTheme();
  const still = t.prefs.reduceMotion;
  const target = share(value);
  const fill = useSharedValue(ringStart(value, lastSeen));
  const opacity = useSharedValue(1);
  const shown = useRef(ringStart(value, lastSeen));
  useLayoutEffect(() => {
    if (shown.current === target) return;
    shown.current = target;
    if (still) fadeThrough(opacity, [[fill, target]]);
    else fill.set(withSpring(target, spring(motion.moves.ringFill)));
  }, [target, still, fill, opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return { fill, style };
}
