import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';

/** The current segment's outline (docs/design-system.md section 9): 2 wide, 2 clear of the segment. */
const OUTLINE = 2;
const OUTLINE_GAP = 2;

/**
 * A ring of equal segments (docs/design-system.md section 9, the stage ring): the done segments and
 * the current one in ink, the rest neutral, and a `link` outline round the current one, so it is told
 * from the done ones by shape as well as by the words in the middle. No green: section 14.2 keeps it
 * out of data marks. Decorative: the words beside it say the same. `surface` is the colour the ring
 * sits on, which keeps the gap between the current segment and its outline clear.
 */
export function SegmentRing({ total, current, size = 96, stroke = 8, surface }: { total: number; current: number; size?: number; stroke?: number; surface?: string }) {
  const t = useTheme();
  const reach = OUTLINE + OUTLINE_GAP;
  // Room inside the box for the outline, all the way round.
  const r = (size - stroke) / 2 - reach;
  const c = 2 * Math.PI * r;
  // Wide enough that the outline's rounded ends stay clear of the neighbouring segments' ends.
  const gap = total > 1 ? stroke + reach + 1 : 0;
  const seg = c / total - gap;
  const arc = (i: number, color: string, width: number) => (
    <Circle
      key={`${i}-${width}`}
      cx={size / 2}
      cy={size / 2}
      r={r}
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
      fill="none"
      strokeDasharray={`${seg} ${c - seg}`}
      strokeDashoffset={-(i * (seg + gap)) - gap / 2}
    />
  );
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
        {Array.from({ length: total }, (_, i) => (i === current ? null : arc(i, i < current ? t.c.ink : t.c.fill, stroke)))}
        {current >= 0 && current < total ? (
          <>
            {arc(current, t.c.link, stroke + reach * 2)}
            {arc(current, surface ?? t.c.card, stroke + OUTLINE_GAP * 2)}
            {arc(current, t.c.ink, stroke)}
          </>
        ) : null}
      </Svg>
    </View>
  );
}
