/**
 * Budget against work done (docs/design-system.md section 14.4; docs/spaces-and-registers.md section
 * 6.10): two measures on one money scale up to the total budget, spent to date in ink and the value of
 * the work done in muted ink, each labelled with its amount, on the budget's track; spending beyond the
 * budget is red with its words. 12 thick on a phone with the labels beneath, 16 elsewhere with each
 * value at its own mark: the spending above the end of its ink bar, the budget at its line, the
 * forecast at its end and the work done at the end of its bar (layoutBudgetChart, which a report's
 * files draw from too). With the forecast to completion (docs/reports-and-sponsor.md section 7.3),
 * spending continues as a dashed outline up to the forecast, its part past the budget red, with
 * "Likely to go over by" in words under the forecast's amount. Lines over time need status snapshots on two different days; until the
 * history holds them, every drawing shows the two bars.
 */
import { View } from 'react-native';
import Svg, { Line, Rect } from 'react-native-svg';
import { FORECAST_DASH, layoutBudgetChart, MARK, STROKE, type Dir, type Drawing } from '@almodeer/charts';
import { useTheme } from '../theme/ThemeProvider';
import { Text } from '../ui';
import { roleColour } from './colour';
import { Frame, LabelAt, LTR, ltrStyle, useLabelWidth } from './Frame';
import { MarkTargets } from './Marks';

export interface BudgetBarsWords {
  spent: string;
  earned: string;
  budget: string;
  /** "Over budget by {amount}" when spending is beyond the budget, or "Likely to go over by {amount} at the pace so far" when only the forecast is. */
  over: string | null;
  /** "Forecast {amount}", when the forecast to completion is drawn. */
  forecast?: string | null;
  /** The text equivalent: what the two bars say in one sentence. */
  summary: string;
}

function Drawn({
  planned,
  spent,
  earned,
  forecast,
  words,
  width,
  drawing,
  dir,
  onSpent,
  onEarned,
}: {
  planned: bigint;
  spent: bigint;
  earned: bigint;
  forecast: bigint | null;
  words: BudgetBarsWords;
  width: number;
  drawing: Drawing;
  dir: Dir;
  onSpent?: () => void;
  onEarned?: () => void;
}) {
  const t = useTheme();
  const labelWidth = useLabelWidth();
  const line = t.text('footnote').lineHeight;
  const chart = layoutBudgetChart({
    plannedMinor: planned,
    spentMinor: spent,
    earnedMinor: earned,
    forecastMinor: forecast,
    width,
    drawing,
    dir,
    line,
    widths: {
      spent: labelWidth(words.spent),
      earned: labelWidth(words.earned),
      budget: labelWidth(words.budget, 'caption'),
      forecast: words.forecast ? labelWidth(words.forecast, 'caption') : null,
      over: words.over ? labelWidth(words.over, 'caption') : null,
    },
  });
  const layout = chart.bars;
  const thickness = layout.thickness;
  const top = chart.rows[0]!.top;
  const text = { spent: words.spent, earned: words.earned, budget: words.budget, forecast: words.forecast ?? '', over: words.over ?? '' };
  return (
    <View {...LTR} style={[ltrStyle, { width, height: chart.height }]}>
      <Svg width={width} height={chart.height}>
        {chart.rows.map((row) => (
          <Rect key={`track-${row.kind}`} x={layout.track.x} y={row.top} width={layout.track.width} height={thickness} rx={layout.radius} fill={t.c.fill} />
        ))}
        {chart.rows.map((row, i) => {
          const bar = layout.bars[i]!;
          return <Rect key={bar.kind} x={bar.x} y={row.top} width={bar.width} height={thickness} rx={layout.radius} fill={roleColour(t.c, bar.role)} />;
        })}
        {chart.rows.map((row, i) => {
          const bar = layout.bars[i]!;
          return bar.overWidth > 0 ? <Rect key={`over-${bar.kind}`} x={bar.overX} y={row.top} width={bar.overWidth} height={thickness} fill={t.c.red} /> : null;
        })}
        {/* The forecast to completion continues spending, dashed; its part past the budget is red. */}
        {layout.forecast && layout.forecast.width > 0 ? (
          <Rect x={layout.forecast.x + 1} y={top + 1} width={Math.max(0, layout.forecast.width - 2)} height={thickness - 2} fill="none" stroke={t.c.inkMuted} strokeWidth={STROKE.forecast} strokeDasharray={FORECAST_DASH} />
        ) : null}
        {layout.forecast && layout.forecast.overWidth > 0 ? (
          <Rect x={layout.forecast.overX + 1} y={top + 1} width={Math.max(0, layout.forecast.overWidth - 2)} height={thickness - 2} fill="none" stroke={t.c.red} strokeWidth={STROKE.forecast} strokeDasharray={FORECAST_DASH} />
        ) : null}
        <Line x1={chart.budgetLine.x} x2={chart.budgetLine.x} y1={chart.budgetLine.y1} y2={chart.budgetLine.y2} stroke={t.c.inkMuted} strokeWidth={STROKE.reference} />
      </Svg>
      {chart.labels.map((l) => (
        <LabelAt key={`label-${l.key}`} box={l} top={l.y} width={width}>
          {l.lines.map((key) =>
            key === 'spent' || key === 'earned' ? (
              <Text key={key} variant="footnote" weight="500" tabular>
                {text[key]}
              </Text>
            ) : (
              <Text key={key} variant="caption" weight="500" tone={key === 'over' ? 'danger' : 'muted'} tabular style={{ lineHeight: line }}>
                {text[key]}
              </Text>
            ),
          )}
        </LabelAt>
      ))}
      <MarkTargets
        marks={chart.rows.flatMap((row, i) => {
          const bar = layout.bars[i]!;
          const onPress = bar.kind === 'spent' ? onSpent : onEarned;
          if (!onPress) return [];
          return [{ key: bar.kind, label: bar.kind === 'spent' ? words.spent : words.earned, x: layout.track.x, y: row.top, width: Math.max(layout.track.width, MARK.minTarget), height: thickness, onPress }];
        })}
      />
    </View>
  );
}

export function BudgetBars({
  planned,
  spent,
  earned,
  forecast = null,
  title,
  words,
  onSpent,
  onEarned,
}: {
  planned: bigint;
  spent: bigint;
  earned: bigint;
  /** The forecast to completion at the rate so far, drawn as spending's dashed continuation; null with too little data. */
  forecast?: bigint | null;
  /** The visual's title, which states the answer; read before the summary. */
  title: string;
  words: BudgetBarsWords;
  /** Opens the costs behind the spending. */
  onSpent?: () => void;
  /** Opens the lines whose work is done. */
  onEarned?: () => void;
}) {
  return (
    <Frame name={`${title} ${words.summary}`} group={!!(onSpent || onEarned)}>
      {(f) => <Drawn planned={planned} spent={spent} earned={earned} forecast={forecast} words={words} width={f.width} drawing={f.drawing} dir={f.dir} onSpent={onSpent} onEarned={onEarned} />}
    </Frame>
  );
}
