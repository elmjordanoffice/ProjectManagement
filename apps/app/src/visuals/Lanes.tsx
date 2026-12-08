/**
 * Lanes (docs/design-system.md section 14.4, register visuals): the next eight weeks, one lane per
 * audience named on the start side, each dated message a dot on its date, named beside it on its end
 * side as far as the next dot of its lane, today marked. Neutral. On a phone, one vertical timeline
 * down the start side, each message a row with its date, what it is and its audience. Each mark opens
 * its message.
 */
import { View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { DOT, layoutLanes, rowHeight, STROKE, type Dir, type Drawing } from '@almodeer/charts';
import { formatDate } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Press, Text } from '../ui';
import { Frame, LTR, ltrStyle, Place, useLabelWidth } from './Frame';
import { MarkTargets, useRoving } from './Marks';

export interface LaneMark {
  id: string;
  on: string;
  /** "Send the Client a written progress report, Qamar Health Cluster, 11 March 2027". */
  name: string;
  what: string;
}

export interface Lane {
  key: string;
  label: string;
  marks: LaneMark[];
}

/** The phone's drawing: a spine on the start side with a row per message, soonest first. */
function Column({ lanes, onMarkPress }: { lanes: readonly Lane[]; onMarkPress?: (id: string) => void }) {
  const t = useTheme();
  const rows = lanes.flatMap((l) => l.marks.map((m) => ({ ...m, audience: l.label }))).sort((a, b) => a.on.localeCompare(b.on));
  const roving = useRoving(rows.length);
  return (
    <View role="list" style={{ gap: 0 }}>
      {rows.map((r, i) => (
        <Press
          key={r.id}
          {...roving(i)}
          role="button"
          aria-label={r.name}
          disabled={!onMarkPress}
          onPress={() => onMarkPress?.(r.id)}
          style={({ hovered }) => ({ flexDirection: 'row', alignItems: 'center', gap: space[3], minHeight: rowHeight(t.touch), borderRadius: radius.xs, backgroundColor: hovered ? t.c.glassHover : 'transparent' })}
        >
          <View aria-hidden style={{ width: DOT + 4, alignItems: 'center', alignSelf: 'stretch', justifyContent: 'center' }}>
            <View style={{ position: 'absolute', top: i === 0 ? '50%' : 0, bottom: i === rows.length - 1 ? '50%' : 0, width: 1, backgroundColor: t.c.line }} />
            <View style={{ width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: t.c.ink }} />
          </View>
          <Text variant="footnote" weight="600" tabular style={{ minWidth: 56 }}>
            {formatDate(t.locale, r.on, 'short')}
          </Text>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text variant="footnote" numberOfLines={1} autoDirection>
              {r.what}
            </Text>
            <Text variant="caption" tone="muted" numberOfLines={1} autoDirection>
              {r.audience}
            </Text>
          </View>
        </Press>
      ))}
    </View>
  );
}

function Drawn({ lanes, today, width, drawing, dir, onMarkPress }: { lanes: readonly Lane[]; today: string; width: number; drawing: Drawing; dir: Dir; onMarkPress?: (id: string) => void }) {
  const t = useTheme();
  const labelWidth = useLabelWidth();
  if (drawing === 'phone') return <Column lanes={lanes} onMarkPress={onMarkPress} />;
  const row = rowHeight(t.touch);
  const caption = t.text('caption').lineHeight;
  const nameWidth = Math.min(width / 3, Math.max(80, ...lanes.map((l) => labelWidth(l.label) + space[3])));
  const layout = layoutLanes({ lanes, today, width, row, nameWidth, dir });
  const top = caption + 4;
  const height = top + layout.height + 4 + caption;
  const names = new Map(lanes.flatMap((l) => l.marks.map((m) => [m.id, m.name] as const)));
  const whats = new Map(lanes.flatMap((l) => l.marks.map((m) => [m.id, m.what] as const)));
  // Each dot is named with what it is, on its end side, cut at its own end where the next dot of its lane begins.
  const plotEnd = dir === 'rtl' ? layout.plotX : layout.plotX + layout.plotWidth;
  const labels = layout.lanes.flatMap((lane) => {
    const ordered = [...lane.marks].sort((a, b) => (dir === 'rtl' ? b.cx - a.cx : a.cx - b.cx));
    return ordered.flatMap((m, i) => {
      const next = ordered[i + 1];
      const room = Math.abs((next ? next.cx : plotEnd) - m.cx) - DOT * 2;
      if (room < 32) return [];
      return [{ id: m.id, top: top + m.cy - caption / 2, start: dir === 'rtl' ? m.cx - DOT - room : m.cx + DOT, width: room }];
    });
  });
  return (
    <View {...LTR} style={[ltrStyle, { width, height }]}>
      <Svg width={width} height={height} style={{ position: 'absolute' }}>
        {layout.lanes.map((lane) => (
          <Line key={lane.key} x1={layout.plotX} x2={layout.plotX + layout.plotWidth} y1={top + lane.y + row} y2={top + lane.y + row} stroke={t.c.line} strokeWidth={STROKE.grid} />
        ))}
        {layout.weeks.map((w) => (
          <Line key={w.day} x1={w.x} x2={w.x} y1={top} y2={top + layout.height} stroke={t.c.line} strokeWidth={STROKE.grid} />
        ))}
        <Line x1={layout.today} x2={layout.today} y1={caption} y2={top + layout.height} stroke={t.c.link} strokeWidth={STROKE.today} />
        {layout.lanes.flatMap((lane) => lane.marks.map((m) => <Circle key={m.id} cx={m.cx} cy={top + m.cy} r={DOT / 2} fill={t.c.ink} />))}
      </Svg>
      <Place style={{ top: 0, start: layout.today - 40, width: 80 }}>
        <Text variant="caption" weight="500" tone="link" align="center">
          {t.m.visuals.today}
        </Text>
      </Place>
      {layout.lanes.map((lane, i) => (
        <Place key={lane.key} style={{ top: top + lane.y + (row - t.text('footnote').lineHeight) / 2, start: dir === 'rtl' ? width - nameWidth + space[2] : 0, width: nameWidth - space[2] }}>
          <Text variant="footnote" weight="500" numberOfLines={1} autoDirection style={{ textAlign: dir === 'rtl' ? 'right' : 'left' }}>
            {lanes[i]!.label}
          </Text>
        </Place>
      ))}
      {labels.map((l) => (
        <Place key={`n${l.id}`} style={{ top: l.top, start: l.start, width: l.width }}>
          <Text variant="caption" weight="500" tone="muted" numberOfLines={1} autoDirection style={{ textAlign: dir === 'rtl' ? 'right' : 'left' }}>
            {whats.get(l.id) ?? ''}
          </Text>
        </Place>
      ))}
      {layout.weeks
        .filter((_, i) => i % 2 === 0)
        .map((w) => (
          <Place key={w.day} style={{ top: top + layout.height + 4, start: w.x - 36, width: 72 }}>
            <Text variant="caption" weight="500" tone="muted" align="center">
              {formatDate(t.locale, new Date(w.day * 86_400_000), 'short')}
            </Text>
          </Place>
        ))}
      {onMarkPress ? (
        <MarkTargets marks={layout.lanes.flatMap((lane) => lane.marks.map((m) => ({ key: m.id, label: names.get(m.id) ?? '', x: m.cx - DOT / 2, y: top + m.cy - DOT / 2, width: DOT, height: DOT, onPress: () => onMarkPress(m.id) })))} />
      ) : null}
    </View>
  );
}

export function Lanes({ lanes, today, title, summary, onMarkPress }: { lanes: readonly Lane[]; today: string; title: string; summary: string; onMarkPress?: (id: string) => void }) {
  return <Frame name={`${title} ${summary}`} group={!!onMarkPress}>{(f) => <Drawn lanes={lanes} today={today} width={f.width} drawing={f.drawing} dir={f.dir} onMarkPress={onMarkPress} />}</Frame>;
}
