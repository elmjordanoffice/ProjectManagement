/**
 * Budget against work done (docs/design-system.md section 14.4; docs/spaces-and-registers.md section
 * 6.10): two measures on one money scale up to the total budget, spent to date in ink and the value of
 * the work done in muted ink, each labelled with its amount, on the budget's track; spending beyond the
 * budget is red with its words. 12 thick on a phone with the labels beneath, 16 elsewhere with the
 * labels at their ends. The forecast to completion is step 3c's, and lines over time need the history
 * of progress that step 3c records, so every drawing shows the two bars.
 */
import { View } from 'react-native';
import Svg, { Line, Rect } from 'react-native-svg';
import { layoutBudgetBars, MARK, SIZES, STROKE, type Dir, type Drawing } from '@almodeer/charts';
import { useTheme } from '../theme/ThemeProvider';
import { Text } from '../ui';
import { roleColour } from './colour';
import { Frame, LTR, ltrStyle, Place, useLabelWidth } from './Frame';
import { MarkTargets } from './Marks';

export interface BudgetBarsWords {
  spent: string;
  earned: string;
  budget: string;
  /** "Over budget by {amount}", when spending is beyond the budget. */
  over: string | null;
  /** The text equivalent: what the two bars say in one sentence. */
  summary: string;
}

function Drawn({
  planned,
  spent,
  earned,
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
  const layout = layoutBudgetBars({ plannedMinor: planned, spentMinor: spent, earnedMinor: earned, width: barWidth, thickness, dir });
  const rowGap = phone ? line + MARK.labelGap + MARK.labelLine : MARK.labelLine * 2;
  const rows = layout.bars.map((bar, i) => ({ bar, top: i * (thickness + rowGap) }));
  const barsHeight = rows.length * thickness + (rows.length - 1) * rowGap + (phone ? line + MARK.labelGap : 0);
  const budgetEnd = dir === 'rtl' ? layout.track.x : layout.track.x + layout.track.width;
  const offsetX = dir === 'rtl' ? labelRoom : 0;
  const height = barsHeight + MARK.labelLine + line + (words.over ? line : 0);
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
  title,
  words,
  onSpent,
  onEarned,
}: {
  planned: bigint;
  spent: bigint;
  earned: bigint;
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
      {(f) => <Drawn planned={planned} spent={spent} earned={earned} words={words} width={f.width} drawing={f.drawing} dir={f.dir} onSpent={onSpent} onEarned={onEarned} />}
    </Frame>
  );
}
