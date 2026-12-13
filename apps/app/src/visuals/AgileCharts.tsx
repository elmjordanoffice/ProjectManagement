/**
 * The charts of work in sprints (docs/delivery-and-agile.md section 12; docs/design-system.md section
 * 14), drawn from the one layout each that a report's files draw them from (layoutBurndown,
 * layoutVelocity and layoutBurnup, as burndownSvg, velocitySvg and burnupSvg use them), with the same
 * words, in the theme's colours. Lines, bars, dots and reference lines only: no filled area. Time runs
 * with the reading direction, mirrored by the layouts for Arabic; upward stays upward. Nothing here
 * animates, so reduced motion draws the same. Values are labelled on the marks, never in a legend.
 */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import { FORECAST_DASH, layoutBurndown, layoutBurnup, layoutVelocity, MARK, STROKE, type BurndownInput, type BurnupInput, type Dir, type Drawing, type VelocityInput } from '@almodeer/charts';
import { burndownMarkWords, burndownWordsOf, velocityMarkWords, velocityWordsOf } from '@almodeer/i18n';
import type { TextStyleName } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Text } from '../ui';
import { Frame, LTR, ltrStyle, Place, useLabelWidth } from './Frame';

type Anchor = 'start' | 'middle' | 'end';

/** A label at a physical point of the drawing, held by the side the layout anchors it on, at its own width. */
function Label({ x, y, anchor, width, children }: { x: number; y: number; anchor: Anchor; width: number; children: ReactNode }) {
  if (anchor === 'end') return <Place style={{ end: width - x, top: y, alignItems: 'flex-end' }}>{children}</Place>;
  if (anchor === 'middle') return <Place style={{ start: x - 80, top: y, width: 160, alignItems: 'center' }}>{children}</Place>;
  return <Place style={{ start: x, top: y }}>{children}</Place>;
}

/** The label's side away from the edge it would cross, as the exports' drawings choose it. */
const beside = (x: number, width: number): Anchor => (x > width / 2 ? 'end' : 'start');

function Words({ children, tone = 'muted', weight, style = 'caption' }: { children: string; tone?: 'muted' | 'primary' | 'danger' | 'link'; weight?: '500' | '600'; style?: TextStyleName }) {
  return (
    <Text variant={style as 'caption'} tone={tone} weight={weight} tabular numberOfLines={1}>
      {children}
    </Text>
  );
}

// ---------------------------------------------------------------------------------------------
// The sprint burndown
// ---------------------------------------------------------------------------------------------

/**
 * The day labels that fit side by side: when two would overlap, as today's and the last day's do on a
 * phone near a sprint's end, today's is kept first, then the first and the last day's, then the rest
 * in order, so no label covers another. The days left out keep their place on the axis.
 */
function apart<T extends { day: string; x: number }>(ticks: readonly T[], widthOf: (tick: T) => number, today: string | null): T[] {
  const rank = (tick: T, i: number) => (tick.day === today ? 0 : i === 0 || i === ticks.length - 1 ? 1 : 2);
  const order = ticks.map((tick, i) => ({ tick, rank: rank(tick, i), i })).sort((a, b) => a.rank - b.rank || a.i - b.i);
  const kept: { tick: T; from: number; to: number }[] = [];
  for (const { tick } of order) {
    const half = widthOf(tick) / 2 + MARK.labelGap;
    const from = tick.x - half;
    const to = tick.x + half;
    if (kept.every((k) => to <= k.from || from >= k.to)) kept.push({ tick, from, to });
  }
  return ticks.filter((tick) => kept.some((k) => k.tick === tick));
}

function BurndownDrawn({ input, width, drawing, dir }: { input: BurndownInput; width: number; drawing: Drawing; dir: Dir }) {
  const t = useTheme();
  const labelWidth = useLabelWidth();
  const words = burndownWordsOf(burndownMarkWords(t.locale, input), drawing);
  const layout = layoutBurndown({ ...input, width, drawing, dir, labelWidths: { added: (a, d) => labelWidth(words.added(a, d), 'caption') } });
  const { plot } = layout;
  const floor = plot.y + plot.height;
  const value = t.text('footnote').lineHeight;
  return (
    <View {...LTR} style={[ltrStyle, { width, height: layout.height + value }]}>
      <Svg width={width} height={layout.height} style={{ position: 'absolute', top: value, start: 0 }}>
        <Line x1={plot.x} x2={plot.x + plot.width} y1={floor} y2={floor} stroke={t.c.line} strokeWidth={STROKE.baseline} />
        <Line x1={layout.ideal.x1} y1={layout.ideal.y1} x2={layout.ideal.x2} y2={layout.ideal.y2} stroke={t.c.inkMuted} strokeWidth={STROKE.forecast} strokeDasharray={FORECAST_DASH} />
        <Line x1={layout.lastDay.x} x2={layout.lastDay.x} y1={plot.y} y2={floor} stroke={t.c.line} strokeWidth={STROKE.grid} />
        {layout.today ? <Line x1={layout.today.x} x2={layout.today.x} y1={plot.y - MARK.labelGap} y2={floor} stroke={t.c.link} strokeWidth={STROKE.today} /> : null}
        {layout.path ? <Path d={layout.path} fill="none" stroke={t.c.ink} strokeWidth={2} strokeLinejoin="round" /> : null}
        {layout.latePath ? <Path d={layout.latePath} fill="none" stroke={t.c.red} strokeWidth={2} strokeLinejoin="round" /> : null}
        {layout.now ? <Circle cx={layout.now.x} cy={layout.now.y} r={MARK.labelGap} fill={input.late ? t.c.red : t.c.ink} /> : null}
      </Svg>
      {layout.steps.map((s) =>
        s.label ? (
          <Label key={s.day} x={s.label.x + s.label.width / 2} y={value} anchor="middle" width={width}>
            <Words>{words.added(s.amount, s.day)}</Words>
          </Label>
        ) : null,
      )}
      <Label x={layout.start.x} y={layout.start.y - MARK.labelGap} anchor={beside(layout.start.x, width)} width={width}>
        <Words tone="primary" weight="600" style="footnote">
          {words.value(layout.start.value)}
        </Words>
      </Label>
      {layout.now ? (
        <Label x={layout.now.x} y={layout.now.y - MARK.labelGap} anchor={beside(layout.now.x, width)} width={width}>
          <Words tone={input.late ? 'danger' : 'primary'} weight="600" style="footnote">
            {words.value(layout.now.value)}
          </Words>
        </Label>
      ) : null}
      {layout.latePath && layout.now ? (
        <Label x={layout.now.x} y={layout.now.y + value + MARK.labelGap} anchor={beside(layout.now.x, width)} width={width}>
          <Words tone="danger">{words.late}</Words>
        </Label>
      ) : null}
      {apart(layout.ticks, (tick) => labelWidth(words.day(tick.day), 'caption'), input.today).map((tick) => (
        <Label key={tick.day} x={tick.x} y={floor + value + MARK.labelGap} anchor="middle" width={width}>
          <Words>{words.day(tick.day)}</Words>
        </Label>
      ))}
    </View>
  );
}

/** The burndown, drawn for the width it is given, named by its title and its text equivalent. */
export function BurndownChart({ input, name }: { input: BurndownInput; name: string }) {
  return <Frame name={name}>{(f) => <BurndownDrawn input={input} width={f.width} drawing={f.drawing} dir={f.dir} />}</Frame>;
}

// ---------------------------------------------------------------------------------------------
// Done per sprint
// ---------------------------------------------------------------------------------------------

function VelocityDrawn({ input, sprints, width, drawing, dir }: { input: VelocityInput; sprints: readonly { number: number; startsOn: string; endsOn: string; planned: number | null; done: number }[]; width: number; drawing: Drawing; dir: Dir }) {
  const t = useTheme();
  const labelWidth = useLabelWidth();
  const words = velocityWordsOf(velocityMarkWords(t.locale, { average: input.average, sprints }));
  const layout = layoutVelocity({ ...input, width, drawing, dir });
  const { plot } = layout;
  const floor = plot.y + plot.height;
  const cap = t.text('caption').lineHeight;
  const gap = MARK.labelGap;
  // Each bar's value above it. Where a sprint's two values would touch, as two bars of a phone do, the
  // taller bar's value goes one line higher, so both read whole.
  const values = layout.groups.flatMap((g) => {
    const pair = [g.planned, g.done].flatMap((b, i) => (b ? [{ key: `${g.number}${i}`, x: b.x + layout.thickness / 2, y: b.y - cap - gap, w: labelWidth(words.value(b.value), 'caption'), value: b.value }] : []));
    if (pair.length === 2) {
      const [a, b] = pair as [(typeof pair)[number], (typeof pair)[number]];
      if (Math.abs(a.x - b.x) < (a.w + b.w) / 2 + gap && Math.abs(a.y - b.y) < cap) (a.y <= b.y ? a : b).y = Math.min(a.y, b.y) - cap;
    }
    return pair;
  });
  // The average's label sits at the end of its line, or above the chart where a value is in its way.
  const averageWidth = layout.average && words.average ? labelWidth(words.average, 'caption') : 0;
  const averageAt = dir === 'rtl' ? plot.x : plot.x + plot.width;
  const averageFrom = dir === 'rtl' ? averageAt : averageAt - averageWidth;
  const averageY = layout.average ? layout.average.y - cap - gap : 0;
  const averageBlocked = values.some((v) => v.x + v.w / 2 > averageFrom && v.x - v.w / 2 < averageFrom + averageWidth && v.y < averageY + cap && v.y + cap > averageY);
  const highest = Math.min(0, ...values.map((v) => v.y));
  const top = Math.max(-highest, 0) + (layout.average && averageBlocked ? cap : 0);
  const bar = (b: { x: number; y: number; height: number; value: number }, fill: string, key: string) => (
    <Rect key={key} x={b.x} y={b.y} width={layout.thickness} height={Math.max(0, b.height)} fill={fill} />
  );
  return (
    <View {...LTR} style={[ltrStyle, { width, height: top + layout.height + cap }]}>
      <Svg width={width} height={layout.height} style={{ position: 'absolute', top, start: 0 }}>
        <Line x1={plot.x} x2={plot.x + plot.width} y1={floor} y2={floor} stroke={t.c.line} strokeWidth={STROKE.baseline} />
        {layout.groups.flatMap((g) => [...(g.planned ? [bar(g.planned, t.c.inkMuted, `p${g.number}`)] : []), bar(g.done, t.c.ink, `d${g.number}`)])}
        {layout.average ? <Line x1={plot.x} x2={plot.x + plot.width} y1={layout.average.y} y2={layout.average.y} stroke={t.c.inkMuted} strokeWidth={STROKE.reference} /> : null}
      </Svg>
      {values.map((v) => (
        <Label key={v.key} x={v.x} y={top + v.y} anchor="middle" width={width}>
          <Words tone="primary">{words.value(v.value)}</Words>
        </Label>
      ))}
      {layout.groups.map((g) => (
        <Label key={`n${g.number}`} x={g.x} y={top + floor + gap} anchor="middle" width={width}>
          <Words>{words.sprint(g.number)}</Words>
          {drawing === 'desktop' ? <Words>{words.dates(g.number)}</Words> : null}
        </Label>
      ))}
      {layout.average && words.average ? (
        <Label x={averageAt} y={averageBlocked ? 0 : top + averageY} anchor={dir === 'rtl' ? 'start' : 'end'} width={width}>
          <Words>{words.average}</Words>
        </Label>
      ) : null}
    </View>
  );
}

/** Done per sprint, drawn for the width it is given: the phone draws the last three sprints, wider screens the last six. */
export function VelocityChart({ input, sprints, name }: { input: VelocityInput; sprints: readonly { number: number; startsOn: string; endsOn: string; planned: number | null; done: number }[]; name: string }) {
  return <Frame name={name}>{(f) => <VelocityDrawn input={input} sprints={sprints} width={f.width} drawing={f.drawing} dir={f.dir} />}</Frame>;
}

// ---------------------------------------------------------------------------------------------
// The release's progress
// ---------------------------------------------------------------------------------------------

export interface BurnupWordsView {
  likely: string | null;
  planned: string | null;
  due: string | null;
  late: string;
}

function BurnupDrawn({ input, words, width, drawing, dir }: { input: BurnupInput; words: BurnupWordsView; width: number; drawing: Drawing; dir: Dir }) {
  const t = useTheme();
  const labelWidth = useLabelWidth();
  const cap = t.text('caption').lineHeight;
  const lines = [words.likely ?? '', ...(input.likely && input.due && input.likely > input.due ? [words.late] : [])];
  const layout = layoutBurnup({ ...input, width, drawing, dir, likelyLabel: { width: Math.max(...lines.map((l) => labelWidth(l, 'caption'))), height: lines.length * cap } });
  const { plot } = layout;
  const floor = plot.y + plot.height;
  const lift = cap + MARK.labelGap;
  return (
    <View {...LTR} style={[ltrStyle, { width, height: layout.height + 2 * cap + lift }]}>
      <Svg width={width} height={layout.height} style={{ position: 'absolute', top: lift, start: 0 }}>
        <Line x1={plot.x} x2={plot.x + plot.width} y1={floor} y2={floor} stroke={t.c.line} strokeWidth={STROKE.baseline} />
        {layout.due ? <Line x1={layout.due.x} x2={layout.due.x} y1={plot.y} y2={floor} stroke={t.c.inkMuted} strokeWidth={STROKE.reference} /> : null}
        {layout.today ? <Line x1={layout.today.x} x2={layout.today.x} y1={plot.y} y2={floor} stroke={t.c.link} strokeWidth={STROKE.today} /> : null}
        {layout.scope ? <Path d={layout.scope} fill="none" stroke={t.c.inkMuted} strokeWidth={2} strokeLinejoin="round" /> : null}
        {layout.done ? <Path d={layout.done} fill="none" stroke={t.c.ink} strokeWidth={2} strokeLinejoin="round" /> : null}
        {layout.forecast ? <Path d={layout.forecast.path} fill="none" stroke={t.c.inkMuted} strokeWidth={STROKE.forecast} strokeDasharray={FORECAST_DASH} /> : null}
        {layout.forecast?.latePath ? <Path d={layout.forecast.latePath} fill="none" stroke={t.c.red} strokeWidth={STROKE.forecast} strokeDasharray={FORECAST_DASH} /> : null}
        {layout.planned ? <Line x1={layout.planned.x} x2={layout.planned.x} y1={floor - 3} y2={floor + 3} stroke={t.c.inkMuted} strokeWidth={STROKE.reference} /> : null}
        {layout.likely ? <Circle cx={layout.likely.x} cy={layout.likely.y} r={MARK.labelGap + 1} fill={layout.likely.red ? t.c.red : t.c.ink} stroke={t.c.card} strokeWidth={1.5} /> : null}
      </Svg>
      {layout.due && words.due ? (
        <Label x={layout.due.x} y={0} anchor={beside(layout.due.x, width)} width={width}>
          <Words>{words.due}</Words>
        </Label>
      ) : null}
      {layout.planned && words.planned ? (
        <Label x={layout.planned.x} y={lift + floor + MARK.labelGap} anchor={beside(layout.planned.x, width)} width={width}>
          <Words>{words.planned}</Words>
        </Label>
      ) : null}
      {layout.likely && words.likely ? (
        <Label x={layout.likely.x} y={lift + layout.likely.label.y} anchor={beside(layout.likely.x, width)} width={width}>
          <Words tone={layout.likely.red ? 'danger' : 'primary'} weight="600">
            {words.likely}
          </Words>
          {layout.likely.red ? <Words tone="danger">{words.late}</Words> : null}
        </Label>
      ) : null}
    </View>
  );
}

/** A release's progress, drawn for the width it is given. */
export function BurnupChart({ input, words, name }: { input: BurnupInput; words: BurnupWordsView; name: string }) {
  return <Frame name={name}>{(f) => <BurnupDrawn input={input} words={words} width={f.width} drawing={f.drawing} dir={f.dir} />}</Frame>;
}
