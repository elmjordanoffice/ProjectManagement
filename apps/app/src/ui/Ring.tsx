import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';

/**
 * A ring of equal segments, the first `done` filled and the current one in ink. Decorative: the
 * words beside it say the same.
 */
export function SegmentRing({ total, current, size = 96, stroke = 8 }: { total: number; current: number; size?: number; stroke?: number }) {
  const t = useTheme();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const gap = total > 1 ? 10 : 0;
  const seg = c / total - gap;
  return (
    <View
      aria-hidden
      style={{
        width: size,
        height: size,
        transform: t.isRTL ? [{ scaleX: -1 }] : undefined,
      }}
    >
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
        {Array.from({ length: total }, (_, i) => {
          const color = i < current ? t.c.green : i === current ? t.c.ink : t.c.fill;
          return (
            <Circle
              key={i}
              cx={size / 2}
              cy={size / 2}
              r={r}
              stroke={color}
              strokeWidth={stroke}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={`${seg} ${c - seg}`}
              strokeDashoffset={-(i * (seg + gap)) - gap / 2}
            />
          );
        })}
      </Svg>
    </View>
  );
}
