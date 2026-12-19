/**
 * A date line (docs/design-system.md section 14.4): one time axis with a dot on each date, filled in
 * ink when settled (verified, applied), an ink ring while open, red with "Late" in its name when its
 * date has passed with the item still open; today marked in the blue of links and named. Time runs in
 * the reading direction. Each dot opens its item; the list below names them all.
 */
import { View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { DOT, layoutDateDots, STROKE, type DateMark, type Dir } from '@almodeer/charts';
import { formatDate, formatNumber } from '@almodeer/i18n';
import { useTheme } from '../theme/ThemeProvider';
import { Text } from '../ui';
import { Frame, LTR, ltrStyle, Place } from './Frame';
import { MarkTargets } from './Marks';

export interface DateDot extends DateMark {
  /** What the dot is and its date and state, read out and shown on hover. */
  name: string;
}

function Drawn({ dots, from, to, today, width, dir, onDotPress }: { dots: readonly DateDot[]; from: string; to: string; today: string; width: number; dir: Dir; onDotPress?: (id: string) => void }) {
  const t = useTheme();
  const label = t.text('caption').lineHeight;
  const layout = layoutDateDots({ marks: dots, from, to, today, width, label, dir });
  const names = new Map(dots.map((d) => [d.id, d.name]));
  // Month names are dropped where two would touch, so none overlaps another.
  const ticks = layout.ticks.filter((tick, i, all) => i === 0 || Math.abs(tick.x - all[i - 1]!.x) >= 44);
  // Dots stacked on one date say how many they are, beside the top one, so a stack is read as a count, not a shape.
  const byX = new Map<number, { x: number; top: number; count: number }>();
  for (const d of layout.dots) {
    const at = byX.get(Math.round(d.cx));
    if (at) byX.set(Math.round(d.cx), { ...at, top: Math.min(at.top, d.cy), count: at.count + 1 });
    else byX.set(Math.round(d.cx), { x: d.cx, top: d.cy, count: 1 });
  }
  const stacks = [...byX.values()].filter((s) => s.count > 1);
  return (
    <View {...LTR} style={[ltrStyle, { width, height: layout.height }]}>
      <Svg width={width} height={layout.height} style={{ position: 'absolute' }}>
        <Line x1={0} x2={width} y1={layout.axisY} y2={layout.axisY} stroke={t.c.line} strokeWidth={STROKE.baseline} />
        {layout.ticks.map((tick) => (
          <Line key={tick.day} x1={tick.x} x2={tick.x} y1={layout.axisY - 3} y2={layout.axisY + 3} stroke={t.c.line} strokeWidth={STROKE.grid} />
        ))}
        {layout.today !== null ? <Line x1={layout.today} x2={layout.today} y1={label} y2={layout.axisY + DOT} stroke={t.c.link} strokeWidth={STROKE.today} /> : null}
        {layout.dots.map((d) =>
          d.filled ? (
            <Circle key={d.id} cx={d.cx} cy={d.cy} r={DOT / 2} fill={d.late ? t.c.red : t.c.ink} />
          ) : (
            <Circle key={d.id} cx={d.cx} cy={d.cy} r={DOT / 2 - 0.75} fill={t.c.card} stroke={d.late ? t.c.red : t.c.ink} strokeWidth={1.5} />
          ),
        )}
      </Svg>
      {layout.today !== null ? (
        <Place style={{ top: 0, start: layout.today - 40, width: 80 }}>
          <Text variant="caption" weight="500" tone="link" align="center">
            {t.m.visuals.today}
          </Text>
        </Place>
      ) : null}
      {stacks.map((s) => (
        <Place key={s.x} style={{ top: s.top - label / 2, start: s.x + DOT / 2 + 4, width: 40 }}>
          <Text variant="caption" weight="600" tabular>
            {formatNumber(t.locale, s.count)}
          </Text>
        </Place>
      ))}
      {ticks.map((tick) => (
        <Place key={tick.day} style={{ top: layout.axisY + DOT / 2 + 4, start: tick.x - 30, width: 60 }}>
          <Text variant="caption" weight="500" tone="muted" align="center">
            {formatDate(t.locale, new Date(tick.day * 86_400_000), 'month')}
          </Text>
        </Place>
      ))}
      {onDotPress ? (
        <MarkTargets marks={layout.dots.map((d) => ({ key: d.id, label: names.get(d.id) ?? '', x: d.cx - DOT / 2, y: d.cy - DOT / 2, width: DOT, height: DOT, onPress: () => onDotPress(d.id) }))} />
      ) : null}
    </View>
  );
}

export function DateDots({
  dots,
  from,
  to,
  today,
  title,
  summary,
  onDotPress,
}: {
  dots: readonly DateDot[];
  from: string;
  to: string;
  today: string;
  /** The visual's title, which states its answer. */
  title: string;
  summary: string;
  onDotPress?: (id: string) => void;
}) {
  return <Frame name={`${title} ${summary}`} group={!!onDotPress}>{(f) => <Drawn dots={dots} from={from} to={to} today={today} width={f.width} dir={f.dir} onDotPress={onDotPress} />}</Frame>;
}
