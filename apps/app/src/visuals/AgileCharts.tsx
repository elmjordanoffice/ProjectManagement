/**
 * The charts of work in sprints (docs/delivery-and-agile.md section 12; docs/design-system.md section
 * 14), drawn from the one layout each that a report's files draw them from (layoutBurndown,
 * layoutVelocity and layoutBurnup, as burndownSvg, velocitySvg and burnupSvg use them), marks and
 * words alike, with the same words, in the theme's colours. Lines, bars, dots and reference lines
 * only: no filled area. Time runs with the reading direction, mirrored by the layouts for Arabic;
 * upward stays upward. Nothing here animates, so reduced motion draws the same. Values are labelled on
 * the marks, never in a legend.
 */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import { FORECAST_DASH, layoutBurndown, layoutBurnup, layoutVelocity, MARK, STROKE, type BurndownInput, type BurnupInput, type ChartLabel, type Dir, type Drawing, type VelocityInput } from '@almodeer/charts';
import { burndownMarkWords, burndownWordsOf, velocityMarkWords, velocityWordsOf } from '@almodeer/i18n';
import type { TextStyleName } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Text } from '../ui';
import { Frame, LTR, ltrStyle, Place, useLabelWidth } from './Frame';

/** A mark's height on the axis either side of it: a sprint's end, the planned date. */
const TICK = 3;

/** Words at the place the layout gave them, held by the edge it names, at their own width. */
function Label({ at, width, children }: { at: ChartLabel; width: number; children: ReactNode }) {
  if (at.anchor === 'end') return <Place style={{ end: width - at.x, top: at.y, alignItems: 'flex-end' }}>{children}</Place>;
  if (at.anchor === 'middle') return <Place style={{ start: at.x - 80, top: at.y, width: 160, alignItems: 'center' }}>{children}</Place>;
  return <Place style={{ start: at.x, top: at.y }}>{children}</Place>;
}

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

function BurndownDrawn({ input, width, drawing, dir }: { input: BurndownInput; width: number; drawing: Drawing; dir: Dir }) {
  const t = useTheme();
  const labelWidth = useLabelWidth();
  const words = burndownWordsOf(burndownMarkWords(t.locale, input));
  const layout = layoutBurndown({
    ...input,
    width,
    drawing,
    dir,
    line: t.text('caption').lineHeight,
    valueLine: t.text('footnote').lineHeight,
    labelWidths: {
      added: (a, d) => labelWidth(words.added(a, d), 'caption'),
      today: labelWidth(words.today, 'caption'),
      day: (d, full) => labelWidth(words.day(d, full), 'caption'),
      value: (v) => labelWidth(words.value(v), 'footnote'),
    },
  });
  const { plot } = layout;
  const floor = plot.y + plot.height;
  return (
    <View {...LTR} style={[ltrStyle, { width, height: layout.height }]}>
      <Svg width={width} height={layout.height} style={{ position: 'absolute', top: 0, start: 0 }}>
        <Line x1={plot.x} x2={plot.x + plot.width} y1={floor} y2={floor} stroke={t.c.line} strokeWidth={STROKE.baseline} />
        <Line x1={layout.ideal.x1} y1={layout.ideal.y1} x2={layout.ideal.x2} y2={layout.ideal.y2} stroke={t.c.inkMuted} strokeWidth={STROKE.forecast} strokeDasharray={FORECAST_DASH} />
        <Line x1={layout.lastDay.x} x2={layout.lastDay.x} y1={plot.y} y2={floor} stroke={t.c.line} strokeWidth={STROKE.grid} />
        {layout.today ? <Line x1={layout.today.x} x2={layout.today.x} y1={layout.today.y1} y2={floor} stroke={t.c.link} strokeWidth={STROKE.today} /> : null}
        {layout.path ? <Path d={layout.path} fill="none" stroke={t.c.ink} strokeWidth={2} strokeLinejoin="round" /> : null}
        {layout.latePath ? <Path d={layout.latePath} fill="none" stroke={t.c.red} strokeWidth={2} strokeLinejoin="round" /> : null}
        {layout.now ? <Circle cx={layout.now.x} cy={layout.now.y} r={MARK.labelGap} fill={input.late ? t.c.red : t.c.ink} /> : null}
      </Svg>
      {layout.today?.label ? (
        <Label at={layout.today.label} width={width}>
          <Words tone="link">{words.today}</Words>
        </Label>
      ) : null}
      {layout.steps.map((s) =>
        s.label ? (
          <Label key={s.day} at={s.label} width={width}>
            <Words>{words.added(s.amount, s.day)}</Words>
          </Label>
        ) : null,
      )}
      {layout.values.map((v) => (
        <Label key={v.at} at={v.label} width={width}>
          <Words tone={v.at === 'now' && input.late ? 'danger' : 'primary'} weight="600" style="footnote">
            {words.value(v.value)}
          </Words>
        </Label>
      ))}
      {layout.late ? (
        <Label at={layout.late} width={width}>
          <Words tone="danger">{words.late}</Words>
        </Label>
      ) : null}
      {layout.ticks.map((tick) => (
        <Label key={tick.day} at={tick.label} width={width}>
          <Words>{words.day(tick.day, tick.full)}</Words>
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
  const cap = t.text('caption').lineHeight;
  const layout = layoutVelocity({
    ...input,
    width,
    drawing,
    dir,
    line: cap,
    labelWidths: {
      value: (v, bar, named) => labelWidth(words.value(v, bar, named), 'caption'),
      average: words.average ? labelWidth(words.average, 'caption') : 0,
      key: words.key ? labelWidth(words.key, 'caption') : 0,
    },
  });
  const { plot } = layout;
  const floor = plot.y + plot.height;
  const half = STROKE.reference / 2;
  return (
    <View {...LTR} style={[ltrStyle, { width, height: layout.height }]}>
      <Svg width={width} height={layout.height} style={{ position: 'absolute', top: 0, start: 0 }}>
        <Line x1={plot.x} x2={plot.x + plot.width} y1={floor} y2={floor} stroke={t.c.line} strokeWidth={STROKE.baseline} />
        {layout.groups.flatMap((g) => [
          // What the sprint held at its start is an outline, what was done is filled: they differ by shape, not by shade alone.
          ...(g.planned
            ? [<Rect key={`p${g.number}`} x={g.planned.x + half} y={g.planned.y + half} width={layout.thickness - STROKE.reference} height={Math.max(0, g.planned.height - STROKE.reference)} fill="none" stroke={t.c.inkMuted} strokeWidth={STROKE.reference} />]
            : []),
          <Rect key={`d${g.number}`} x={g.done.x} y={g.done.y} width={layout.thickness} height={Math.max(0, g.done.height)} fill={t.c.ink} />,
        ])}
        {layout.average ? <Line x1={plot.x} x2={plot.x + plot.width} y1={layout.average.y} y2={layout.average.y} stroke={t.c.inkMuted} strokeWidth={STROKE.reference} /> : null}
      </Svg>
      {layout.values.map((v) => (
        <Label key={v.key} at={v.label} width={width}>
          <Words tone="primary">{words.value(v.value, v.bar, v.named)}</Words>
        </Label>
      ))}
      {layout.names.map((n) => (
        <Label key={`n${n.number}`} at={n.label} width={width}>
          <Words>{words.sprint(n.number)}</Words>
          {drawing === 'desktop' ? <Words>{words.dates(n.number)}</Words> : null}
        </Label>
      ))}
      {layout.key && words.key ? (
        <Label at={layout.key} width={width}>
          <Words>{words.key}</Words>
        </Label>
      ) : null}
      {layout.average && words.average ? (
        <Label at={layout.average.label} width={width}>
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

/** The release progress chart's words, as burnupMarkWords gives them. */
export interface BurnupWordsView {
  likely: string | null;
  planned: string | null;
  due: string | null;
  late: string;
  today: string;
  scope: string | null;
  done: string | null;
  sprints: readonly { number: number; name: string }[];
}

function BurnupDrawn({ input, words, width, drawing, dir }: { input: BurnupInput; words: BurnupWordsView; width: number; drawing: Drawing; dir: Dir }) {
  const t = useTheme();
  const labelWidth = useLabelWidth();
  const cap = t.text('caption').lineHeight;
  const lines = [words.likely ?? '', ...(input.likely && input.due && input.likely > input.due ? [words.late] : [])];
  const measure = (s: string | null, style: TextStyleName = 'caption') => (s ? labelWidth(s, style) : 0);
  const sprintName = (n: number) => words.sprints.find((s) => s.number === n)?.name ?? '';
  const layout = layoutBurnup({
    ...input,
    width,
    drawing,
    dir,
    line: cap,
    likelyLabel: { width: Math.max(...lines.map((l) => labelWidth(l, 'caption'))), height: lines.length * cap },
    labelWidths: { due: measure(words.due), today: measure(words.today), scope: measure(words.scope, 'footnote'), done: measure(words.done, 'footnote'), sprint: (n) => measure(sprintName(n)) },
  });
  const { plot } = layout;
  const floor = plot.y + plot.height;
  return (
    <View {...LTR} style={[ltrStyle, { width, height: layout.height }]}>
      <Svg width={width} height={layout.height} style={{ position: 'absolute', top: 0, start: 0 }}>
        <Line x1={plot.x} x2={plot.x + plot.width} y1={floor} y2={floor} stroke={t.c.line} strokeWidth={STROKE.baseline} />
        {layout.sprints.map((s) => (
          <Line key={s.number} x1={s.x} x2={s.x} y1={floor - TICK} y2={floor + TICK} stroke={t.c.line} strokeWidth={STROKE.reference} />
        ))}
        {layout.due ? <Line x1={layout.due.x} x2={layout.due.x} y1={layout.due.y1} y2={floor} stroke={t.c.inkMuted} strokeWidth={STROKE.reference} /> : null}
        {layout.today ? <Line x1={layout.today.x} x2={layout.today.x} y1={layout.today.y1} y2={floor} stroke={t.c.link} strokeWidth={STROKE.today} /> : null}
        {layout.scope ? <Path d={layout.scope} fill="none" stroke={t.c.inkMuted} strokeWidth={2} strokeLinejoin="round" /> : null}
        {layout.done ? <Path d={layout.done} fill="none" stroke={t.c.ink} strokeWidth={2} strokeLinejoin="round" /> : null}
        {layout.forecast ? <Path d={layout.forecast.path} fill="none" stroke={t.c.inkMuted} strokeWidth={STROKE.forecast} strokeDasharray={FORECAST_DASH} /> : null}
        {layout.forecast?.latePath ? <Path d={layout.forecast.latePath} fill="none" stroke={t.c.red} strokeWidth={STROKE.forecast} strokeDasharray={FORECAST_DASH} /> : null}
        {layout.planned ? <Line x1={layout.planned.x} x2={layout.planned.x} y1={floor - TICK} y2={floor + TICK} stroke={t.c.inkMuted} strokeWidth={STROKE.reference} /> : null}
        {layout.likely ? <Circle cx={layout.likely.x} cy={layout.likely.y} r={MARK.labelGap + 1} fill={layout.likely.red ? t.c.red : t.c.ink} stroke={t.c.card} strokeWidth={1.5} /> : null}
      </Svg>
      {layout.due && words.due ? (
        <Label at={layout.due.label} width={width}>
          <Words>{words.due}</Words>
        </Label>
      ) : null}
      {layout.today?.label ? (
        <Label at={layout.today.label} width={width}>
          <Words tone="link">{words.today}</Words>
        </Label>
      ) : null}
      {layout.scopeLabel && words.scope ? (
        <Label at={layout.scopeLabel} width={width}>
          <Words weight="600" style="footnote">
            {words.scope}
          </Words>
        </Label>
      ) : null}
      {layout.doneLabel && words.done ? (
        <Label at={layout.doneLabel} width={width}>
          <Words tone="primary" weight="600" style="footnote">
            {words.done}
          </Words>
        </Label>
      ) : null}
      {layout.sprints.map((s) =>
        s.label ? (
          <Label key={s.number} at={s.label} width={width}>
            <Words>{sprintName(s.number)}</Words>
          </Label>
        ) : null,
      )}
      {layout.planned && words.planned ? (
        <Label at={layout.planned.label} width={width}>
          <Words>{words.planned}</Words>
        </Label>
      ) : null}
      {layout.likely && words.likely ? (
        <Label at={layout.likely.label} width={width}>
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
