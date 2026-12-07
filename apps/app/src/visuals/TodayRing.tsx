/**
 * The Today ring (docs/design-system.md section 14.4): one segment per item on Today, each filling in
 * ink as its item is handled; past twelve items one continuous arc. It fills from the value the
 * person last saw, the ring fill the owner named (useRingFill), and under reduced motion fades to
 * its new value instead. Neutral only: overdue items are marked in the list beneath, where their
 * word can be read. With no item all day no ring is drawn, and the page's sentence says so.
 */
import { View } from 'react-native';
import Animated, { useAnimatedProps, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { layoutRing, MARK, SIZES, type Drawing, type RingSegment } from '@almodeer/charts';
import { space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Press, Text, useRingFill } from '../ui';
import { LTR, ltrStyle, useLabelWidth } from './Frame';
import { todayRingWords } from './names';

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** The filled part of one segment, dashed along it so it grows from the segment's start. `fill` is the handled share of the whole ring. */
function Fill({ segment, total, arc, fill, stroke, colour }: { segment: RingSegment; total: number; arc: boolean; fill: SharedValue<number>; stroke: number; colour: string }) {
  const props = useAnimatedProps(() => {
    const filled = fill.get() * total;
    const share = arc ? filled / total : filled - segment.index;
    const f = Math.min(1, Math.max(0, share));
    return { strokeDashoffset: segment.length * (1 - f), opacity: f > 0.001 ? 1 : 0 };
  });
  return (
    <AnimatedPath
      d={segment.path}
      stroke={colour}
      strokeWidth={stroke}
      strokeLinecap="round"
      fill="none"
      strokeDasharray={[segment.length, segment.length]}
      animatedProps={props}
    />
  );
}

export function TodayRing({
  handled,
  total,
  lastSeen,
  drawing,
  size: ownSize,
  onPress,
}: {
  handled: number;
  total: number;
  /** How many were handled when the person last looked; the ring fills from there. */
  lastSeen?: number | null;
  /** Phone 64 beside the sentence, tablet 80, desktop 96; by default the screen's. */
  drawing?: Drawing;
  /** A size of its own, where the ring is the screen's main visual rather than a mark beside a sentence. */
  size?: number;
  /** Opens Today's list. */
  onPress?: () => void;
}) {
  const t = useTheme();
  const labelWidth = useLabelWidth();
  const size = ownSize ?? SIZES.todayRing[drawing ?? t.layout];
  const ring = layoutRing({ total, filled: handled, size, dir: t.dir });
  const whole = Math.max(total, 1);
  const fill = useRingFill(Math.min(handled, total) / whole, lastSeen == null ? null : Math.min(lastSeen, total) / whole);
  if (ring.kind === 'none') return null;
  const words = todayRingWords({ m: t.m, locale: t.locale }, handled, total);
  // A ring that leads its screen carries its count at the size of a title.
  const style = size >= 128 ? 'title2' : size >= 96 ? 'headline' : 'footnote';
  // The value moves beside the ring, on the end side, when it no longer fits inside at the person's text size.
  const inside = labelWidth(words.value, style) <= size - 2 * ring.stroke - MARK.labelLine;
  const value = (
    <Text variant={style} weight={style === 'footnote' ? '500' : undefined} tabular align={inside ? 'center' : 'auto'}>
      {words.value}
    </Text>
  );
  const drawn = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
      <Animated.View {...LTR} style={[ltrStyle, { width: size, height: size, alignItems: 'center', justifyContent: 'center' }, fill.style]}>
        <Svg width={size} height={size}>
          {ring.segments.map((s) => (
            <Path key={`t${s.index}`} d={s.path} stroke={t.c.fill} strokeWidth={ring.stroke} strokeLinecap="round" fill="none" />
          ))}
          {ring.segments.map((s) => (
            <Fill key={`f${s.index}`} segment={s} total={total} arc={ring.kind === 'arc'} fill={fill.fill} stroke={ring.stroke} colour={t.c.ink} />
          ))}
        </Svg>
        {inside ? <View style={{ position: 'absolute' }}>{value}</View> : null}
      </Animated.View>
      {inside ? null : value}
    </View>
  );
  if (!onPress) {
    return (
      <View role="img" aria-label={words.name} accessible style={{ alignSelf: 'flex-start' }}>
        {drawn}
      </View>
    );
  }
  return (
    <Press role="button" aria-label={words.name} onPress={onPress} style={{ alignSelf: 'flex-start', borderRadius: size / 2, minWidth: 44, minHeight: 44 }}>
      {drawn}
    </Press>
  );
}
