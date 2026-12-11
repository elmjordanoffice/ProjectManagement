/**
 * Budget against work done (docs/design-system.md section 14.4; docs/spaces-and-registers.md section
 * 6.10): two measures on one money scale up to the total budget, spent to date in ink and the value of
 * the work done in muted ink, each labelled with its amount, on the budget's track; spending beyond the
 * budget is red with its words. 12 thick on a phone with the labels beneath, 16 elsewhere with the
 * labels at their ends. With the forecast to completion (docs/reports-and-sponsor.md section 7.3),
 * spending continues as a dashed outline up to the forecast, its part past the budget red, with
 * "Over budget by" in words. Lines over time need status snapshots on two different days; until the
 * history holds them, every drawing shows the two bars.
 */
import { View } from 'react-native';
import Svg, { Line, Rect } from 'react-native-svg';
import { FORECAST_DASH, layoutBudgetBars, MARK, SIZES, STROKE, type Dir, type Drawing } from '@almodeer/charts';
import { useTheme } from '../theme/ThemeProvider';
import { Text } from '../ui';
import { roleColour } from './colour';
import { Frame, LTR, ltrStyle, Place, useLabelWidth } from './Frame';
import { MarkTargets } from './Marks';

export interface BudgetBarsWords {
  spent: string;
  earned: string;
  budget: string;
  /** "Over budget by {amount}", when spending, or the forecast to completion, is beyond the budget. */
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
  const thickness = SIZES.mainBar[drawing];
  const phone = drawing === 'phone';
  const line = t.text('footnote').lineHeight;
  // On wider drawings each label sits at its bar's end when it fits there, and above the bar otherwise.
  const labelRoom = phone ? 0 : Math.max(labelWidth(words.spent), labelWidth(words.earned)) + MARK.labelLine * 2;
  const barWidth = Math.max(MARK.minTarget, width - labelRoom);
  const layout = layoutBudgetBars({ plannedMinor: planned, spentMinor: spent, earnedMinor: earned, forecastMinor: forecast, width: barWidth, thickness, dir });
  const rowGap = phone ? line + MARK.labelGap + MARK.labelLine : MARK.labelLine * 2;
  const rows = layout.bars.map((bar, i) => ({ bar, top: i * (thickness + rowGap) }));
  const barsHeight = rows.length * thickness + (rows.length - 1) * rowGap + (phone ? line + MARK.labelGap : 0);
  const budgetEnd = dir === 'rtl' ? layout.track.x : layout.track.x + layout.track.width;
  const offsetX = dir === 'rtl' ? labelRoom : 0;
  const height = barsHeight + MARK.labelLine + line + (words.over ? line : 0) + (words.forecast ? line : 0);
  const words2 = [words.spent, words.earned];
  return (
    <View {...LTR} style={[ltrStyle, { width, height }]}>
      <Svg width={width} height={barsHeight}>
        {rows.map(({ bar, top }) => (
          <Rect key={`track-${bar.kind}`} x={offsetX + layout.track.x} y={top} width={layout.track.width} height={thickness} rx={layout.radius} fill={t.c.fill} />
        ))}
        {rows.map(({ bar, top }) => (
          <Rect key={bar.kind} x={offsetX + bar.x} y={top} width={bar.width} height={thickness} rx={layout.radius} fill={roleColour(t.c, bar.role)} />
        ))}
        {rows.map(({ bar, top }) => (bar.overWidth > 0 ? <Rect key={`over-${bar.kind}`} x={offsetX + bar.overX} y={top} width={bar.overWidth} height={thickness} fill={t.c.red} /> : null))}
        {/* The forecast to completion continues spending, dashed; its part past the budget is red. */}
        {layout.forecast && layout.forecast.width > 0 ? (
          <Rect x={offsetX + layout.forecast.x + 1} y={rows[0]!.top + 1} width={Math.max(0, layout.forecast.width - 2)} height={thickness - 2} fill="none" stroke={t.c.inkMuted} strokeWidth={STROKE.forecast} strokeDasharray={FORECAST_DASH} />
        ) : null}
        {layout.forecast && layout.forecast.overWidth > 0 ? (
          <Rect x={offsetX + layout.forecast.overX + 1} y={rows[0]!.top + 1} width={Math.max(0, layout.forecast.overWidth - 2)} height={thickness - 2} fill="none" stroke={t.c.red} strokeWidth={STROKE.forecast} strokeDasharray={FORECAST_DASH} />
        ) : null}
        <Line x1={offsetX + budgetEnd} x2={offsetX + budgetEnd} y1={0} y2={barsHeight - (phone ? line + MARK.labelGap : 0)} stroke={t.c.inkMuted} strokeWidth={STROKE.reference} />
      </Svg>
      {rows.map(({ bar, top }, i) => {
        const text = words2[i]!;
        const w = labelWidth(text) + MARK.labelLine;
        if (phone) {
          return (
            <Place key={`label-${bar.kind}`} style={{ start: dir === 'rtl' ? width - w : 0, top: top + thickness + MARK.labelGap, width: w }}>
              <Text variant="footnote" weight="500" tabular>
                {text}
              </Text>
            </Place>
          );
        }
        const end = dir === 'rtl' ? 0 : width - w;
        return (
          <Place key={`label-${bar.kind}`} style={{ start: end, top: top + thickness / 2 - line / 2, width: w }}>
            <Text variant="footnote" weight="500" tabular>
              {text}
            </Text>
          </Place>
        );
      })}
      <Place style={{ start: 0, top: barsHeight + MARK.labelLine, width }}>
        <Text variant="caption" weight="500" tone="muted" tabular>
          {words.budget}
        </Text>
        {words.forecast ? (
          <Text variant="caption" weight="500" tone="muted" tabular>
            {words.forecast}
          </Text>
        ) : null}
        {words.over ? (
          <Text variant="caption" weight="500" tone="danger" tabular>
            {words.over}
          </Text>
        ) : null}
      </Place>
      <MarkTargets
        marks={rows.flatMap(({ bar, top }, i) => {
          const onPress = bar.kind === 'spent' ? onSpent : onEarned;
          if (!onPress) return [];
          return [{ key: bar.kind, label: words2[i]!, x: offsetX + layout.track.x, y: top, width: Math.max(layout.track.width, MARK.minTarget), height: thickness, onPress }];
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
