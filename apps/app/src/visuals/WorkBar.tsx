/**
 * The work bar (docs/design-system.md section 14.4): one stacked bar of the commitments that have
 * started, done in ink, moving in muted ink, then stuck, red for the late and amber for those at
 * risk. Each part is labelled with its word and count; the stuck parts share "Stuck {n}" with how
 * many are late and at risk beneath it, so the colours always have their words. Parts move from
 * the counts the person last saw.
 */
import { useId } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedProps, type SharedValue } from 'react-native-reanimated';
import Svg, { ClipPath, Defs, G, Rect } from 'react-native-svg';
import { layoutWorkBar, MARK, SIZES, WORK_PART_ROLE, WORK_PARTS, workPartVector, type Dir, type Drawing, type WorkCounts, type WorkLabel, type WorkPartKind } from '@almodeer/charts';
import { useTheme } from '../theme/ThemeProvider';
import { Text } from '../ui';
import { roleColour } from './colour';
import { Frame, LTR, ltrStyle, useLabelWidth } from './Frame';
import { MarkTargets } from './Marks';
import { workBarWords, type WorkBarWords } from './names';
import { CrossFade, useMarkValues } from './useMarkMotion';

const AnimatedRect = Animated.createAnimatedComponent(Rect);

function Part({ index, values, thickness, fill, edge }: { index: number; values: SharedValue<number[]>; thickness: number; fill: string; edge?: string }) {
  const inset = edge ? 0.5 : 0;
  const props = useAnimatedProps(() => {
    const x = values.value[index * 2] ?? 0;
    const w = values.value[index * 2 + 1] ?? 0;
    return { x: x + inset, width: Math.max(0, w - inset * 2), opacity: w > 0.5 ? 1 : 0 };
  });
  return <AnimatedRect y={inset} height={thickness - inset * 2} fill={fill} stroke={edge} strokeWidth={edge ? 1 : 0} animatedProps={props} />;
}

function Label({ label, words, top, detailStyle }: { label: WorkLabel; words: WorkBarWords; top: number; detailStyle: 'caption' | 'footnote' }) {
  const text = { done: words.done, moving: words.moving, stuck: words.stuck, later: words.later ?? '' }[label.group];
  return (
    <View style={{ position: 'absolute', start: label.x, top, width: label.width + MARK.labelLine }}>
      <Text variant="footnote" weight={label.group === 'later' ? '400' : '500'} tone={label.group === 'later' ? 'muted' : 'primary'} tabular>
        {text}
      </Text>
      {label.group === 'stuck' ? (
        <Text variant={detailStyle} tone="muted" tabular>
          {words.stuckDetail}
        </Text>
      ) : null}
    </View>
  );
}

function Drawn({
  counts,
  lastSeen,
  width,
  drawing,
  dir,
  onPartPress,
}: {
  counts: WorkCounts;
  lastSeen?: WorkCounts | null;
  width: number;
  drawing: Drawing;
  dir: Dir;
  onPartPress?: (kind: WorkPartKind) => void;
}) {
  const t = useTheme();
  const labelWidth = useLabelWidth();
  const clip = `work${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const words = workBarWords({ m: t.m, locale: t.locale }, counts);
  const thickness = SIZES.mainBar[drawing];
  // On a phone no word is smaller than 13 points, so the line under "Stuck" is a footnote there.
  const detailStyle = drawing === 'phone' ? 'footnote' : 'caption';
  const widths = {
    done: labelWidth(words.done),
    moving: labelWidth(words.moving),
    stuck: Math.max(labelWidth(words.stuck), labelWidth(words.stuckDetail, detailStyle)),
    later: words.later ? labelWidth(words.later) : 0,
  };
  const layout = layoutWorkBar({ counts, width, thickness, labelWidths: widths, dir });
  const before = layoutWorkBar({ counts: lastSeen ?? counts, width, thickness, dir });
  const values = useMarkValues(workPartVector(layout, dir), lastSeen ? workPartVector(before, dir) : null);
  const line = t.text('footnote').lineHeight;
  const detail = t.text(detailStyle).lineHeight;
  const onPart = layout.labels.filter((l) => l.line === 'part');
  const partBlock = onPart.length === 0 ? 0 : line + (onPart.some((l) => l.group === 'stuck') ? detail : 0);
  // Labels sit above their parts on tablet and desktop, and beneath the bar on a phone.
  const above = drawing !== 'phone';
  const barTop = layout.started === 0 ? 0 : above ? partBlock + (partBlock ? MARK.labelGap : 0) : 0;
  const partTop = above ? 0 : thickness + MARK.labelGap;
  const besideHeights = Array.from({ length: layout.besideLines }, (_, i) => line + (layout.labels.some((l) => l.line === i && l.group === 'stuck') ? detail : 0));
  const contentBottom = layout.started === 0 ? 0 : Math.max(barTop + thickness, partTop + partBlock);
  const besideTop = contentBottom + (layout.started > 0 && layout.besideLines > 0 ? MARK.labelLine : 0);
  const lineTop = (i: number) => besideTop + besideHeights.slice(0, i).reduce((a, b) => a + b + MARK.labelLine, 0);
  const height = layout.besideLines > 0 ? lineTop(layout.besideLines - 1) + besideHeights.at(-1)! : contentBottom;
  const partNames: Record<WorkPartKind, string> = { done: words.done, moving: words.moving, late: words.late, atRisk: words.atRisk };
  return (
    <View>
      {layout.started === 0 ? (
        <Text variant="body" tone="muted" style={{ marginBottom: layout.besideLines > 0 ? MARK.labelLine : 0 }}>
          {t.m.visuals.workBar.empty}
        </Text>
      ) : null}
      <View {...LTR} style={[ltrStyle, { width, height }]}>
        <CrossFade id={WORK_PARTS.map((k) => counts[k]).join('/')}>
          <View style={{ width, height }}>
            {layout.started > 0 ? (
              <View style={{ position: 'absolute', top: barTop, start: 0 }}>
                <Svg width={width} height={thickness}>
                  <Defs>
                    <ClipPath id={clip}>
                      <Rect x={0} y={0} width={width} height={thickness} rx={layout.outline.radius} />
                    </ClipPath>
                  </Defs>
                  <G clipPath={`url(#${clip})`}>
                    {WORK_PARTS.map((kind, i) => (
                      <Part
                        key={kind}
                        index={i}
                        values={values}
                        thickness={thickness}
                        fill={roleColour(t.c, WORK_PART_ROLE[kind])}
                        edge={kind === 'atRisk' ? t.c.amberEdge : undefined}
                      />
                    ))}
                  </G>
                </Svg>
              </View>
            ) : null}
            {layout.labels.map((l) => (
              <Label key={l.group} label={l} words={words} top={l.line === 'part' ? partTop : lineTop(l.line)} detailStyle={detailStyle} />
            ))}
          </View>
        </CrossFade>
        {onPartPress ? (
          <MarkTargets
            marks={layout.parts.map((p) => ({
              key: p.kind,
              label: partNames[p.kind],
              x: p.x,
              y: barTop,
              width: p.width,
              height: thickness,
              onPress: () => onPartPress(p.kind),
            }))}
          />
        ) : null}
      </View>
    </View>
  );
}

export function WorkBar({
  counts,
  lastSeen,
  title,
  onPartPress,
}: {
  counts: WorkCounts;
  /** The counts when the person last looked; the parts move from there. */
  lastSeen?: WorkCounts | null;
  /** The visual's title, which states the answer; read before the summary. */
  title?: string;
  /** Opens the commitments behind a part. */
  onPartPress?: (kind: WorkPartKind) => void;
}) {
  const t = useTheme();
  const summary = workBarWords({ m: t.m, locale: t.locale }, counts).summary;
  return (
    <Frame name={title ? `${title} ${summary}` : summary} group={!!onPartPress}>
      {(f) => <Drawn counts={counts} lastSeen={lastSeen} width={f.width} drawing={f.drawing} dir={f.dir} onPartPress={onPartPress} />}
    </Frame>
  );
}
