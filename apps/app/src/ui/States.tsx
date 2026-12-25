import { createContext, useEffect, useState } from 'react';
import { Animated, Platform, View, type DimensionValue } from 'react-native';
import { radius, space } from '@almodeer/tokens';
import { useLongWait } from '../kit/longWait';
import { useTheme } from '../theme/ThemeProvider';

/** A grey block shaped like the content it stands in for, which has its room from the start and is drawn only once the wait is long. Pulses gently unless motion is reduced. */
export function Skeleton({ width = '100%', height = 16, round = radius.xs }: { width?: DimensionValue; height?: number; round?: number }) {
  const t = useTheme();
  const long = useLongWait();
  const [opacity] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (t.prefs.reduceMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.6,
          duration: 600,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 600,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity, t.prefs.reduceMotion]);
  return (
    <Animated.View
      aria-hidden
      style={{
        width,
        height,
        borderRadius: round,
        backgroundColor: t.c.fill,
        opacity: long ? opacity : 0,
      }}
    />
  );
}

/** Loading placeholder for a page: a title line and a few rows. Announced once as "Loading". */
export function PageSkeleton({ rows = 4 }: { rows?: number }) {
  const t = useTheme();
  return (
    <View aria-busy aria-label={t.m.common.loading} role="progressbar" style={{ gap: space[4] }}>
      <Skeleton width={120} height={12} />
      <Skeleton width={280} height={40} round={radius.s} />
      <View style={{ height: space[4] }} />
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} height={88} round={radius.l} />
      ))}
    </View>
  );
}

/**
 * Whether the open project is archived, and so read-only (docs/knowledge-and-archive.md section 10.2):
 * the shell says so, and a page's main action, which always writes, is not offered.
 */
export const ReadOnlyContext = createContext(false);
