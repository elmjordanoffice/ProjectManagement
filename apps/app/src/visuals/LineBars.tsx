/**
 * The budget lines (docs/design-system.md section 14.4, register visuals): one bar per line on one
 * money scale, spent in ink up to the line's budget and red beyond it with "over by {amount}", the
 * budget as a 1.5 muted mark, as capacity is on workload bars, and the work done as a 2 px muted tick
 * across the bar, each labelled "{spent} spent of {budget}". 8 thick on a phone and 12 elsewhere; each
 * row is a full target that opens the line and its costs, named by what it shows.
 */
import { View } from 'react-native';
import Svg, { Line, Rect } from 'react-native-svg';
import { layoutLineBars, MARK, rowHeight, STROKE, type Dir, type Drawing } from '@almodeer/charts';
import { space } from '@almodeer/tokens';
import { useId } from 'react';
import { useTheme } from '../theme/ThemeProvider';
import { Press, Text } from '../ui';
import { Description } from '../ui/Bits';
import { domProps } from '../ui/web';
import { Frame, LTR, ltrStyle } from './Frame';
import { useRoving } from './Marks';

export interface LineBarRow {
  id: string;
  name: string;
  planned: bigint;
  spent: bigint;
  earned: bigint;
  /** "{spent} spent of {budget}". */
  value: string;
  /** "over by {amount}", when the line has spent beyond its budget. */
  over: string | null;
  /**
   * Read out after the row's name, which is what it shows (its name, spent and budget, and how far
   * over), so voice control finds the row by its words (WCAG 2.5.3): the work done.
   */
  more: string;
}

function Rows({ rows, width, drawing, dir, onOpen }: { rows: readonly LineBarRow[]; width: number; drawing: Drawing; dir: Dir; onOpen?: (id: string) => void }) {
  const t = useTheme();
  const thickness = drawing === 'phone' ? 8 : 12;
  const layout = layoutLineBars({ lines: rows.map((r) => ({ id: r.id, plannedMinor: r.planned, spentMinor: r.spent, earnedMinor: r.earned })), width, thickness, dir });
  const roving = useRoving(rows.length);
  const minHeight = rowHeight(t.touch);
  const describedBy = useId();
  return (
    <View role="list" style={{ gap: space[2] }}>
      {rows.map((row, i) => {
        const bar = layout.bars[i]!;
        const said = `${describedBy}-${i}`;
        const content = (
          <View style={{ gap: MARK.labelGap, paddingVertical: space[1] }}>
            {/* On a phone the figures go under the name, so neither is cut short. */}
            <View style={drawing === 'phone' ? { gap: 2 } : { flexDirection: 'row', alignItems: 'baseline', gap: space[2] }}>
              <Text variant="footnote" weight="600" style={drawing === 'phone' ? undefined : { flex: 1, minWidth: 0 }} numberOfLines={drawing === 'phone' ? 2 : 1} autoDirection>
                {row.name}
              </Text>
              <Text variant="footnote" tone={row.over ? 'danger' : 'muted'} tabular>
                {row.over ? `${row.value} · ${row.over}` : row.value}
              </Text>
            </View>
            <View {...LTR} style={[ltrStyle, { width, height: thickness + 6 }]}>
              <Svg width={width} height={thickness + 6}>
                <Rect x={bar.track.x} y={3} width={bar.track.width} height={thickness} rx={layout.radius} fill={t.c.fill} />
                <Rect x={bar.spent.x} y={3} width={bar.spent.width} height={thickness} rx={layout.radius} fill={t.c.ink} />
                {bar.over.width > 0 ? <Rect x={bar.over.x} y={3} width={bar.over.width} height={thickness} fill={t.c.red} /> : null}
                <Line x1={bar.budgetX} x2={bar.budgetX} y1={0} y2={thickness + 6} stroke={t.c.inkMuted} strokeWidth={STROKE.reference} />
                <Line x1={bar.earnedX} x2={bar.earnedX} y1={1} y2={thickness + 5} stroke={t.c.inkMuted} strokeWidth={2} />
              </Svg>
            </View>
            <Description id={said}>{row.more}</Description>
          </View>
        );
        return (
          <View key={row.id} role="listitem">
            {onOpen ? (
              <Press
                {...roving(i)}
                role="button"
                {...domProps({ 'aria-describedby': said })}
                onPress={() => onOpen(row.id)}
                style={({ hovered }) => ({ minHeight, borderRadius: 6, backgroundColor: hovered ? t.c.glassHover : 'transparent' })}
              >
                {content}
              </Press>
            ) : (
              <View {...domProps({ 'aria-describedby': said })}>{content}</View>
            )}
          </View>
        );
      })}
    </View>
  );
}

export function LineBars({ rows, title, onOpen }: { rows: readonly LineBarRow[]; title: string; onOpen?: (id: string) => void }) {
  return <Frame name={title} group>{(f) => <Rows rows={rows} width={f.width} drawing={f.drawing} dir={f.dir} onOpen={onOpen} />}</Frame>;
}
