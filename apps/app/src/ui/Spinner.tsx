import Animated from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';

const turn = { to: { transform: [{ rotate: '360deg' }] } };

/** Something is being done. It turns; where less motion is asked for it stands. Beside words that say so it needs no name of its own: `label={null}`. */
export function Spinner({ color, label, size = 20 }: { color?: string; label?: string | null; size?: number }) {
  const t = useTheme();
  const colour = color ?? t.c.inkMuted;
  const named = label === null ? { 'aria-hidden': true } : { role: 'progressbar' as const, 'aria-label': label ?? t.m.common.loading };
  // A small one keeps the weight of its line.
  const line = size < 20 ? 2.5 : 2;
  return (
    <Animated.View {...named} style={[{ width: size, height: size }, t.prefs.reduceMotion ? null : { animationName: turn, animationDuration: 800, animationIterationCount: 'infinite', animationTimingFunction: 'linear' }]}>
      <Svg aria-hidden width={size} height={size} viewBox="0 0 20 20">
        <Circle cx={10} cy={10} r={7.5} stroke={colour} strokeWidth={line} strokeOpacity={0.3} fill="none" />
        <Circle cx={10} cy={10} r={7.5} stroke={colour} strokeWidth={line} strokeLinecap="round" strokeDasharray="14 40" fill="none" />
      </Svg>
    </Animated.View>
  );
}
