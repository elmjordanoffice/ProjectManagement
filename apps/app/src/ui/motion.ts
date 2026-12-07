import { useLayoutEffect, useRef } from 'react';
import { ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { motion } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { ringStart, share, shiftAlong, type Span } from './moves';

export type { Rect, Span } from './moves';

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

/**
 * A marker that slides along its track to the current place, such as the fill under the chosen
 * segment. Place the marker absolutely at the track's start edge and give it the returned style.
 * `place` names the current place: when it changes the marker slides, and when the same place is
 * only laid out again (a longer label, a resized window) the marker follows at once. Its first place
 * is drawn without movement. Under reduced motion it fades out and back in at the new place.
 */
export function useMarkerSlide(place: string | null, span: Span | null, axis: 'x' | 'y' = 'x') {
  const t = useTheme();
  const still = t.prefs.reduceMotion;
  const rtl = t.isRTL;
  const offset = useSharedValue(0);
  const length = useSharedValue(0);
  const opacity = useSharedValue(1);
  const last = useRef<string | null>(null);
  const at = span?.offset;
  const size = span?.length;
  useLayoutEffect(() => {
    if (place === null || at === undefined || size === undefined) return;
    const moving = last.current !== null && last.current !== place;
    last.current = place;
    if (!moving) {
      offset.set(at);
      length.set(size);
    } else if (still) {
      fadeThrough(opacity, [
        [offset, at],
        [length, size],
      ]);
    } else {
      offset.set(withSpring(at, spring(motion.moves.markerSlide)));
      length.set(withSpring(size, spring(motion.moves.markerSlide)));
    }
  }, [place, at, size, still, offset, length, opacity]);
  return useAnimatedStyle(() => {
    const shift = shiftAlong(offset.get(), axis, rtl);
    return axis === 'x'
      ? { opacity: opacity.get(), width: length.get(), transform: [{ translateX: shift }] }
      : { opacity: opacity.get(), height: length.get(), transform: [{ translateY: shift }] };
  });
}
