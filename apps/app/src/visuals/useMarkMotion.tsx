/**
 * How a visual's marks move (docs/design-system.md sections 7 and 14.5; docs/redesign.md section 1):
 * a ring fills from its last value and a marker slides along its track, with the `standard` spring.
 * Where no earlier value is known, marks are drawn in place. Under reduced motion nothing moves:
 * the old drawing cross-fades to the new one in 150 ms.
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { motion } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';

const SPRING = { duration: motion.standard.duration, dampingRatio: motion.standard.dampingRatio };

/**
 * The values a visual's marks are drawn at. They start at `lastSeen` when it is known (the value the
 * person last saw), else in place, and spring to `target` whenever it changes, from wherever they
 * are, so a change mid-flight is picked up smoothly.
 */
export function useMarkValues(target: readonly number[], lastSeen?: readonly number[] | null): SharedValue<number[]> {
  const t = useTheme();
  const still = t.prefs.reduceMotion;
  const values = useSharedValue<number[]>(lastSeen && lastSeen.length === target.length && !still ? [...lastSeen] : [...target]);
  const key = target.join(',');
  useEffect(() => {
    const next = key === '' ? [] : key.split(',').map(Number);
    values.value = still || values.value.length !== next.length ? next : withSpring(next, SPRING);
  }, [key, still, values]);
  return values;
}

/**
 * Under reduced motion, a drawing that changes cross-fades from its old state to its new one, named
 * by `id`. Otherwise its marks move and this draws its children as they are.
 */
export function CrossFade({ id, children }: { id: string; children: ReactNode }) {
  const t = useTheme();
  const still = t.prefs.reduceMotion;
  const last = useRef<{ id: string; node: ReactNode } | null>(null);
  const [outgoing, setOutgoing] = useState<{ id: string; node: ReactNode } | null>(null);
  const fade = useSharedValue(1);
  useLayoutEffect(() => {
    if (still && last.current && last.current.id !== id) {
      setOutgoing(last.current);
      fade.value = 0;
      fade.value = withTiming(1, { duration: motion.reducedFade.duration });
    }
    last.current = { id, node: children };
  });
  const incomingStyle = useAnimatedStyle(() => ({ opacity: fade.value }));
  const outgoingStyle = useAnimatedStyle(() => ({ opacity: 1 - fade.value }));
  if (!still) return children;
  return (
    <View>
      <Animated.View style={incomingStyle}>{children}</Animated.View>
      {outgoing && outgoing.id !== id ? (
        <Animated.View aria-hidden pointerEvents="none" style={[{ position: 'absolute', top: 0, start: 0, end: 0, bottom: 0 }, outgoingStyle]}>
          {outgoing.node}
        </Animated.View>
      ) : null}
    </View>
  );
}
