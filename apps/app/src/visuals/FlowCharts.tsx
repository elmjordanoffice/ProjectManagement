/**
 * The charts of continuous flow (docs/delivery-and-agile.md sections 14.2 and 14.3; docs/design-system.md
 * section 14.5), drawn from the one layout each that a report's files draw them from (layoutFlowOverTime
 * and layoutItemAge, as flowOverTimeSvg and itemAgeSvg use them), in the theme's colours. Flow over
 * time is stacked bars, never filled areas: done at the base, the column the title names in ink and the
 * others in ink-muted, each column's name and count beside the last bar, from the first day of flow,
 * with today marked by the blue today line. Item age is a bar per item, never per
 * person, with its working days and column at its end; past the 85 of 100 line its part is amber and
 * says "Older than most". Values are labelled on the marks, not in a legend. Time runs with the reading
 * direction, mirrored by the layouts for Arabic. Nothing here animates, so reduced motion draws the same.
 */
import { Fragment, type ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Line, Rect } from 'react-native-svg';
import { FLOW_WEEKS, flowDaysShown, layoutFlowOverTime, layoutItemAge, MARK, STROKE, type Dir, type Drawing, type FlowOverTimeInput, type Role } from '@almodeer/charts';
import { formatDate } from '@almodeer/i18n';
import { useTheme } from '../theme/ThemeProvider';
import { Press, Text } from '../ui';
import { Frame, LTR, ltrStyle, Place, useLabelWidth } from './Frame';
import { useRoving } from './Marks';

type Anchor = 'start' | 'end' | 'middle';

function Label({ x, y, anchor, width, children }: { x: number; y: number; anchor: Anchor; width: number; children: ReactNode }) {
  if (anchor === 'end') return <Place style={{ end: width - x, top: y, alignItems: 'flex-end' }}>{children}</Place>;
  if (anchor === 'middle') return <Place style={{ start: x - 60, top: y, width: 120, alignItems: 'center' }}>{children}</Place>;
  return <Place style={{ start: x, top: y }}>{children}</Place>;
}

function Words({ children, tone = 'muted', weight, halo }: { children: string; tone?: 'muted' | 'primary'; weight?: '500' | '600'; halo?: string }) {
  return (
    <Text variant="caption" tone={tone} weight={weight} tabular numberOfLines={1} style={halo ? { backgroundColor: halo } : undefined}>
      {children}
    </Text>
  );
}

// ---------------------------------------------------------------------------------------------
// Flow over time
// ---------------------------------------------------------------------------------------------

export interface FlowOverTimeView extends FlowOverTimeInput {
  today: string;
  /** A column's name in the reader's language. */
  columnName: (id: string) => string;
  /** "Today", under today's bar. */
  todayWord: string;
}

function FlowOverTimeDrawn({ input, width, drawing, dir }: { input: FlowOverTimeView; width: number; drawing: Drawing; dir: Dir }) {
  const t = useTheme();
  const labelWidth = useLabelWidth();
  const days = flowDaysShown(input.days, input.today, width, input.since ?? null);
  const last = days.at(-1);
  const part = (id: string, count: number) => `${input.columnName(id)} ${new Intl.NumberFormat(t.locale === 'ar' ? 'ar' : 'en-GB').format(count)}`;
  const widest = Math.max(0, ...(last ? input.columns.map((c, i) => labelWidth(part(c.id, last.counts[i] ?? 0), 'caption')) : []));
  const cap = t.text('caption').lineHeight;
  const layout = layoutFlowOverTime({ columns: input.columns, days, emphasis: input.emphasis, since: input.since, today: input.today, width, drawing, dir, labelWidth: widest, labelHeight: cap });
  const { plot } = layout;
  const floor = plot.y + plot.height;
  const fill = (role: Role) => ({ ink: t.c.ink, inkMuted: t.c.inkMuted, fill: t.c.fill, line: t.c.line, link: t.c.link, red: t.c.red, amber: t.c.amber })[role];
  return (
    <View {...LTR} style={[ltrStyle, { width, height: layout.height + cap }]}>
      <Svg width={width} height={layout.height} style={{ position: 'absolute', top: 0, start: 0 }}>
        <Line x1={dir === 'rtl' ? width - plot.x - plot.width : plot.x} x2={dir === 'rtl' ? width - plot.x : plot.x + plot.width} y1={floor} y2={floor} stroke={t.c.line} strokeWidth={STROKE.baseline} />
        {layout.today ? <Line x1={layout.today.x} x2={layout.today.x} y1={layout.today.y1} y2={layout.today.y2} stroke={t.c.link} strokeWidth={STROKE.today} /> : null}
        {layout.bars.flatMap((b) => b.parts.map((p) => <Rect key={`${b.day}-${p.columnId}`} x={b.x} y={p.y} width={layout.barWidth} height={p.height} fill={fill(p.role)} />))}
      </Svg>
      {layout.labels.map((l) => (
        <Label key={l.columnId} x={l.x} y={l.y - cap / 2} anchor={l.anchor} width={width}>
          <Words tone="primary" weight="500">
            {part(l.columnId, l.count)}
          </Words>
        </Label>
      ))}
      {layout.ticks.map((tick) => (
        <Label key={tick.day} x={tick.x} y={floor + MARK.labelGap} anchor="middle" width={width}>
          {tick.today ? (
            <Text variant="caption" weight="500" tone="link" numberOfLines={1}>
              {input.todayWord}
            </Text>
          ) : (
            <Words>{formatDate(t.locale, tick.day, 'short')}</Words>
          )}
        </Label>
      ))}
    </View>
  );
}

/** Flow over time, drawn for its width: the last two weeks on a phone, four on a tablet, eight on a desktop. */
export function FlowOverTimeChart({ input, name }: { input: FlowOverTimeView; name: string }) {
  return <Frame name={name}>{(f) => <FlowOverTimeDrawn input={input} width={f.width} drawing={f.drawing} dir={f.dir} />}</Frame>;
}

/** How many weeks a width shows, for the chart's text equivalent. */
export const flowWeeksFor = (drawing: Drawing): number => FLOW_WEEKS[drawing];

// ---------------------------------------------------------------------------------------------
// Item age
// ---------------------------------------------------------------------------------------------

export interface ItemAgeView {
  items: readonly { id: string; name: string; days: number; olderThanMost: boolean; value: string }[];
  line: number | null;
  /** "85 of 100: 6 working days or less", at the line. */
  lineWords: string | null;
  older: string;
}

function ItemAgeDrawn({ input, width, drawing, dir, onOpen }: { input: ItemAgeView; width: number; drawing: Drawing; dir: Dir; onOpen?: (id: string) => void }) {
  const t = useTheme();
  const roving = useRoving(input.items.length);
  const labelWidth = useLabelWidth();
  const value = (i: ItemAgeView['items'][number]) => (i.olderThanMost ? `${i.value} · ${input.older}` : i.value);
  const valueWidth = Math.max(0, ...input.items.map((i) => labelWidth(value(i), 'caption')));
  const name = t.text('footnote').lineHeight;
  const cap = t.text('caption').lineHeight;
  const layout = layoutItemAge({ items: input.items, line: input.line, width, drawing, dir, valueWidth, nameHeight: name + 2, lineLabelHeight: input.lineWords ? cap : 0, lineLabelWidth: input.lineWords ? labelWidth(input.lineWords, 'caption') : 0 });
  // Words the reference line passes behind sit on the card's colour, so the line never runs through them.
  const halo = t.c.card;
  return (
    <View {...LTR} style={[ltrStyle, { width, height: layout.height }]}>
      <Svg width={width} height={layout.height} style={{ position: 'absolute', top: 0, start: 0 }}>
        {layout.rows.flatMap((r) => [
          <Rect key={`${r.id}-ink`} x={r.ink.x} y={r.barY} width={r.ink.width} height={layout.thickness} fill={t.c.ink} />,
          ...(r.amber ? [<Rect key={`${r.id}-amber`} x={r.amber.x} y={r.barY} width={r.amber.width} height={layout.thickness} fill={t.c.amber} />] : []),
        ])}
        {layout.line ? <Line x1={layout.line.x} x2={layout.line.x} y1={layout.line.y1} y2={layout.line.y2} stroke={t.c.inkMuted} strokeWidth={STROKE.reference} /> : null}
      </Svg>
      {layout.rows.map((r) => {
        const item = input.items.find((i) => i.id === r.id)!;
        return (
          <Fragment key={r.id}>
            <Place style={{ start: 0, end: 0, top: r.nameY, alignItems: dir === 'rtl' ? 'flex-end' : 'flex-start' }}>
              <Text variant="footnote" weight="500" numberOfLines={1} autoDirection style={{ maxWidth: '100%', backgroundColor: halo, textAlign: dir === 'rtl' ? 'right' : 'left' }}>
                {item.name}
              </Text>
            </Place>
            <Label x={r.label.x} y={r.barY + (layout.thickness - cap) / 2} anchor={r.label.anchor} width={width}>
              <Words tone={item.olderThanMost ? 'primary' : 'muted'} weight={item.olderThanMost ? '600' : undefined} halo={halo}>
                {value(item)}
              </Words>
            </Label>
          </Fragment>
        );
      })}
      {layout.line && input.lineWords ? (
        // The line's own label, at the line.
        <Label x={layout.line.x} y={layout.line.labelY} anchor={layout.line.anchor} width={width}>
          <Words>{input.lineWords}</Words>
        </Label>
      ) : null}
      {/* Each bar opens its item: the row's name and bar, over the words, one stop for the keyboard with arrow keys between bars. */}
      {onOpen
        ? layout.rows.map((r, n) => {
            const item = input.items.find((i) => i.id === r.id)!;
            const next = layout.rows[n + 1];
            return (
              <Place key={`${r.id}-open`} style={{ start: 0, end: 0, top: r.nameY, height: (next ? next.nameY : layout.height) - r.nameY }}>
                <Press
                  {...roving(n)}
                  role="button"
                  aria-label={`${item.name}: ${value(item)}`}
                  onPress={() => onOpen(item.id)}
                  style={({ hovered }) => ({ flex: 1, borderRadius: 4, backgroundColor: hovered ? t.c.glassHover : 'transparent' })}
                />
              </Place>
            );
          })
        : null}
    </View>
  );
}

/** Item age, drawn for the width it is given: one bar per item in progress, oldest first, each opening its item. */
export function ItemAgeChart({ input, name, onOpen }: { input: ItemAgeView; name: string; onOpen?: (id: string) => void }) {
  return (
    <Frame name={name} group={!!onOpen}>
      {(f) => <ItemAgeDrawn input={input} width={f.width} drawing={f.drawing} dir={f.dir} onOpen={onOpen} />}
    </Frame>
  );
}
