/**
 * The project's confidence trend (docs/design-system.md section 14.4; docs/reports-and-sponsor.md
 * section 5.5), for the project manager and the co-manager: one point a week, how many commitments'
 * latest check-in is at risk or will miss, on a count axis from 0 with gridlines at whole numbers,
 * today marked at its end. Counts only, never by person. The line is ink; the weeks run in the
 * reading direction. Full width of its card: 96 high on a phone, 120 on a tablet, 140 on desktop.
 */
import { View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { formatDate, formatNumber } from '@almodeer/i18n';
import { layoutTrend, MARK, STROKE, type Dir, type Drawing } from '@almodeer/charts';
import { useTheme } from '../theme/ThemeProvider';
import { Text } from '../ui';
import { Frame, LTR, ltrStyle, Place, useLabelWidth } from './Frame';

const HEIGHT: Record<Drawing, number> = { phone: 96, tablet: 120, desktop: 140 };

function Drawn({ points, width, drawing, dir }: { points: readonly { weekOf: string; count: number }[]; width: number; drawing: Drawing; dir: Dir }) {
  const t = useTheme();
  const labelWidth = useLabelWidth();
  const caption = t.text('caption').lineHeight;
  // Room for the counts on the start side, so the line never runs under them.
  const counts = Math.max(...points.map((p) => p.count), 1);
  const axis = labelWidth(formatNumber(t.locale, counts), 'caption') + MARK.labelLine;
  const plotWidth = Math.max(MARK.minTarget, width - axis);
  const plotHeight = HEIGHT[drawing];
  const layout = layoutTrend({ counts: points.map((p) => p.count), width: plotWidth, height: plotHeight, dir });
  const offset = dir === 'rtl' ? 0 : axis;
  const first = formatDate(t.locale, points[0]!.weekOf, 'medium');
  const last = t.m.sponsor.visuals.today;
  const height = plotHeight + MARK.labelGap + caption;
  const end = layout.points.at(-1)!;
  return (
    <View {...LTR} style={[ltrStyle, { width, height }]}>
      <Svg width={width} height={height} style={{ position: 'absolute', top: 0, start: 0 }}>
        {layout.grid.map((g) => (
          <Line key={g.value} x1={offset} x2={offset + plotWidth} y1={g.y} y2={g.y} stroke={t.c.line} strokeWidth={g.value === 0 ? STROKE.baseline : STROKE.grid} />
        ))}
        <Line x1={offset + end.x} x2={offset + end.x} y1={0} y2={plotHeight} stroke={t.c.link} strokeWidth={STROKE.today} />
        <Path d={layout.path} transform={`translate(${offset} 0)`} fill="none" stroke={t.c.ink} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {layout.points.map((p, i) => (
          <Circle key={points[i]!.weekOf} cx={offset + p.x} cy={p.y} r={4} fill={t.c.ink} />
        ))}
      </Svg>
      {layout.grid.map((g) => (
        <Place key={`count-${g.value}`} style={{ start: dir === 'rtl' ? plotWidth + MARK.labelGap : 0, top: g.y - caption / 2, width: axis - MARK.labelGap }}>
          <Text variant="caption" weight="500" tone="muted" tabular style={{ textAlign: dir === 'rtl' ? 'left' : 'right' }}>
            {formatNumber(t.locale, g.value)}
          </Text>
        </Place>
      ))}
      <Place style={{ start: offset + Math.min(layout.points[0]!.x, end.x), top: plotHeight + MARK.labelGap, width: Math.abs(end.x - layout.points[0]!.x) }}>
        <View style={{ flexDirection: dir === 'rtl' ? 'row-reverse' : 'row', justifyContent: 'space-between', gap: MARK.labelLine }}>
          <Text variant="caption" weight="500" tone="muted" tabular numberOfLines={1}>
            {first}
          </Text>
          <Text variant="caption" weight="500" tone="link" numberOfLines={1}>
            {last}
          </Text>
        </View>
      </Place>
    </View>
  );
}

/** The trend drawn for the width it is given; `title` says which way it moves, and the weeks are its text equivalent. */
export function TrendLine({ points, title, summary }: { points: readonly { weekOf: string; count: number }[]; title: string; summary: string }) {
  return <Frame name={`${title} ${summary}`}>{(f) => <Drawn points={points} width={f.width} drawing={f.drawing} dir={f.dir} />}</Frame>;
}
