/**
 * A date line (docs/design-system.md section 14.4, register visuals): the decision log's "decide by"
 * and look-back dates, Run → Decisions, the change log's requests still being assessed and the
 * assumption log's verify-by dates, on one time axis with today marked in the link colour. Decided
 * or verified items are filled ink dots, open ones ink rings; a date passed with the item still open
 * is red, with "Late" beside it. Each dot is named beside it, "A1 · 10 Jan · Late", so nothing rests
 * on its place alone. Dots that would touch stack into rows, so each stays a whole target that opens
 * its item. Time runs right to left in Arabic.
 */
import { View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { detailLine, formatDate } from '@almodeer/i18n';
import { DATE_DOT, isoOfDay, layoutDateLine, MARK, STROKE, type DateMarkInput, type Dir } from '@almodeer/charts';
import { useTheme } from '../theme/ThemeProvider';
import { Text } from '../ui';
import { Frame, LTR, ltrStyle, Place, useLabelWidth } from './Frame';
import { MarkTargets } from './Marks';

export interface DateLineMark extends DateMarkInput {
  /** Read out and shown on hover: what it is and its date. */
  label: string;
  /** Its number or a short name, written beside the dot before its date: "A1", "CR1". */
  short?: string;
}

const ROW = 20;
const MONTH_WIDTH = 44;

function Drawn({ marks, today, width, dir, onOpen }: { marks: readonly DateLineMark[]; today: string; width: number; dir: Dir; onOpen?: (id: string) => void }) {
  const t = useTheme();
  const labelWidth = useLabelWidth();
  const layout = layoutDateLine({ marks, today, width, dir, tickWidth: MONTH_WIDTH + MARK.labelLine });
  const caption = t.text('caption').lineHeight;
  const top = caption + MARK.labelGap;
  const axisY = top + layout.rows * ROW + ROW / 2;
  // The month names sit under the axis; a line within one month has none, and no empty band under it.
  const height = axisY + MARK.labelGap + (layout.ticks.length > 0 ? caption : 0);
  const lateWord = t.m.visuals.late;
  const shorts = new Map(marks.map((m) => [m.id, m.short]));
  const todayWidth = labelWidth(t.m.visuals.today, 'caption') + MARK.labelLine;
  const dotY = (row: number) => top + row * ROW + ROW / 2;
  // Each dot is named on its end side with its number or short name, its date, and "Late" when it is,
  // where that fits before the next dot of its row; then without its name; a dot without room for its
  // date keeps its words in its tooltip and in the list beneath.
  const labels: { id: string; x: number; top: number; width: number; text: string; late: boolean }[] = [];
  const byRow = new Map<number, typeof layout.marks>();
  for (const m of layout.marks) byRow.set(m.row, [...(byRow.get(m.row) ?? []), m]);
  for (const row of byRow.values()) {
    const ordered = [...row].sort((a, b) => (dir === 'rtl' ? b.x - a.x : a.x - b.x));
    ordered.forEach((m, i) => {
      const next = ordered[i + 1];
      const room = next ? Math.abs(next.x - m.x) - DATE_DOT * 2 : dir === 'rtl' ? m.x - DATE_DOT : width - m.x - DATE_DOT;
      const words = (named: boolean) => detailLine(t.locale, [named ? shorts.get(m.id) : null, formatDate(t.locale, m.on, 'short'), m.late ? lateWord : null]);
      const text = [words(true), words(false)].find((x) => labelWidth(x, 'caption') + MARK.labelGap <= room);
      if (!text) return;
      const w = labelWidth(text, 'caption') + MARK.labelGap;
      labels.push({ id: m.id, x: dir === 'rtl' ? m.x - DATE_DOT - w : m.x + DATE_DOT, top: dotY(m.row) - caption / 2, width: w, text, late: m.late });
    });
  }
  return (
    <View {...LTR} style={[ltrStyle, { width, height }]}>
      <Svg width={width} height={height}>
        {layout.ticks.map((tick) => (
          <Line key={tick.day} x1={tick.x} x2={tick.x} y1={top} y2={axisY} stroke={t.c.line} strokeWidth={STROKE.grid} />
        ))}
        <Line x1={0} x2={width} y1={axisY} y2={axisY} stroke={t.c.line} strokeWidth={STROKE.baseline} />
        <Line x1={layout.today.x} x2={layout.today.x} y1={top - MARK.labelGap} y2={axisY} stroke={t.c.link} strokeWidth={STROKE.today} />
        {layout.marks.map((m) =>
          m.filled ? (
            <Circle key={m.id} cx={m.x} cy={dotY(m.row)} r={DATE_DOT / 2} fill={m.late ? t.c.red : t.c.ink} />
          ) : (
            <Circle key={m.id} cx={m.x} cy={dotY(m.row)} r={DATE_DOT / 2 - 0.75} fill={t.c.card} stroke={m.late ? t.c.red : t.c.ink} strokeWidth={1.5} />
          ),
        )}
      </Svg>
      <Place style={{ start: Math.min(Math.max(0, layout.today.x - todayWidth / 2), width - todayWidth), top: 0, width: todayWidth }}>
        <Text variant="caption" weight="500" tone="link" align="center">
          {t.m.visuals.today}
        </Text>
      </Place>
      {labels.map((l) => (
        <Place key={`label-${l.id}`} style={{ start: l.x, top: l.top, width: l.width }}>
          {/* The card's colour behind a label, so one that crosses the today line stays whole (section 14.4). */}
          <Text variant="caption" weight="500" tone={l.late ? 'danger' : 'muted'} tabular numberOfLines={1} style={{ alignSelf: 'flex-start', backgroundColor: t.c.card }}>
            {l.text}
          </Text>
        </Place>
      ))}
      {layout.ticks.map((tick) => (
        <Place key={`month-${tick.day}`} style={{ start: dir === 'rtl' ? tick.x - MARK.labelGap - MONTH_WIDTH : tick.x + MARK.labelGap, width: MONTH_WIDTH, top: axisY + MARK.labelGap }}>
          <Text variant="caption" weight="500" tone="muted">
            {formatDate(t.locale, isoOfDay(tick.day), 'month')}
          </Text>
        </Place>
      ))}
      {onOpen ? <MarkTargets marks={layout.marks.map((m) => ({ key: m.id, label: marks.find((x) => x.id === m.id)!.label, x: m.x - DATE_DOT / 2, y: dotY(m.row) - DATE_DOT / 2, width: DATE_DOT, height: DATE_DOT, onPress: () => onOpen(m.id) }))} /> : null}
    </View>
  );
}

export function DateLine({ marks, today, title, summary, onOpen }: { marks: readonly DateLineMark[]; today: string; title: string; summary: string; onOpen?: (id: string) => void }) {
  return (
    <Frame name={[title, summary].filter(Boolean).join(' ')} group={!!onOpen && marks.length > 0}>
      {(f) => <Drawn marks={marks} today={today} width={f.width} dir={f.dir} onOpen={onOpen} />}
    </Frame>
  );
}
