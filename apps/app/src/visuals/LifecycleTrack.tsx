/**
 * The lifecycle track (docs/design-system.md section 14.4): the stages in the reading direction as
 * one 8-thick path, ink up to and including the current stage, whose name is bold with its halo,
 * and `fill` after it. A band beneath the stages a continuing activity runs alongside. Neutral
 * only. Across on tablet and desktop, down on a phone. The current stage's marker slides along the
 * path from the stage the person last saw.
 */
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedProps, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Line, Rect } from 'react-native-svg';
import { layoutLifecycle, MARK, rowHeight, STROKE, type Dir, type LifecycleStage } from '@almodeer/charts';
import { radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Press, Text } from '../ui';
import { Frame, LTR, ltrStyle } from './Frame';
import { MarkTargets, useRoving } from './Marks';
import { lifecycleTitle, stageWords } from './names';
import { CrossFade, useMarkValues } from './useMarkMotion';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedLine = Animated.createAnimatedComponent(Line);

/** A stage's marker, and the room round it for the current stage's outline and halo. */
const MARKER = 8;
const ROOM = MARKER + 8;
/** The current stage breathes with a soft halo (docs/design-system.md section 7). */
const BREATH_MS = 2400;

export interface LifecycleStageInput {
  key: string;
  name: string;
  /** Readiness for the roles that see it ("3 of 5 ready"); client and vendor representatives see the track alone. */
  readiness?: string | null;
}

/** The marker of the current stage: its outline and its halo, at the point the path's ink ends. */
function Current({ values, axis, fixed }: { values: SharedValue<number[]>; axis: 'x' | 'y'; fixed: number }) {
  const t = useTheme();
  const breath = useSharedValue(0);
  const still = t.prefs.reduceMotion;
  useEffect(() => {
    if (still) {
      cancelAnimation(breath);
      breath.value = 0;
      return;
    }
    breath.value = withRepeat(withTiming(1, { duration: BREATH_MS / 2 }), -1, true);
    return () => cancelAnimation(breath);
  }, [still, breath]);
  const at = (v: number) => {
    'worklet';
    return axis === 'x' ? { cx: v, cy: fixed } : { cx: fixed, cy: v };
  };
  const halo = useAnimatedProps(() => ({ ...at(values.value[0] ?? 0), r: MARKER + 4 + breath.value * 4, opacity: 0.18 - breath.value * 0.1 }));
  const ring = useAnimatedProps(() => at(values.value[0] ?? 0));
  const dot = useAnimatedProps(() => at(values.value[0] ?? 0));
  return (
    <>
      <AnimatedCircle fill={t.c.link} animatedProps={halo} />
      <AnimatedCircle r={MARKER + 3} fill="none" stroke={t.c.link} strokeWidth={STROKE.selected} animatedProps={ring} />
      <AnimatedCircle r={MARKER} fill={t.c.ink} animatedProps={dot} />
    </>
  );
}

/** The ink part of the path, from the first stage to where the current stage's marker is. */
function InkRun({ values, from, axis, fixed, thickness }: { values: SharedValue<number[]>; from: number; axis: 'x' | 'y'; fixed: number; thickness: number }) {
  const t = useTheme();
  const props = useAnimatedProps(() => {
    const v = values.value[0] ?? from;
    return axis === 'x' ? { x1: from, x2: v, y1: fixed, y2: fixed } : { x1: fixed, x2: fixed, y1: from, y2: v };
  });
  return <AnimatedLine stroke={t.c.ink} strokeWidth={thickness} strokeLinecap="round" animatedProps={props} />;
}

function Marker({ stage, cx, cy }: { stage: LifecycleStage; cx: number; cy: number }) {
  const t = useTheme();
  if (stage.state === 'current') return null;
  return <Circle cx={cx} cy={cy} r={MARKER} fill={stage.state === 'done' ? t.c.ink : t.c.fill} />;
}

function Across({
  stages,
  current,
  lastSeen,
  band,
  width,
  dir,
  onStagePress,
}: {
  stages: readonly LifecycleStageInput[];
  current: number;
  lastSeen?: number | null;
  band?: { from: number; to: number; name: string } | null;
  width: number;
  dir: Dir;
  onStagePress?: (index: number) => void;
}) {
  const t = useTheme();
  const cap = t.text('caption').lineHeight;
  const names = t.text('footnote').lineHeight + (stages.some((s) => s.readiness) ? cap : 0);
  const bandHeight = cap + space[2];
  // Names clear the markers: the slot under the path holds the marker's lower half, a gap and the names.
  const layout = layoutLifecycle({ count: stages.length, current, width, drawing: 'across', band, slotHeight: MARKER + names, bandHeight, dir });
  const before = layoutLifecycle({ count: stages.length, current: lastSeen ?? current, width, drawing: 'across', dir });
  const xOf = (l: typeof layout, index: number) => l.stages[Math.min(Math.max(index, 0), l.stages.length - 1)]?.x ?? 0;
  const values = useMarkValues([xOf(layout, current)], lastSeen == null ? null : [xOf(before, lastSeen)]);
  const y = ROOM;
  const offset = ROOM - layout.thickness / 2;
  const height = offset + layout.height;
  const first = layout.stages[0]!;
  const last = layout.stages.at(-1)!;
  const showsCurrent = current >= 0 && current < stages.length;
  return (
    <View {...LTR} style={[ltrStyle, { width, height }]}>
      <CrossFade id={`${current}`}>
        <View style={{ width, height }}>
          <Svg width={width} height={height} style={{ position: 'absolute' }}>
            {layout.band ? <Rect x={layout.band.x} y={offset + layout.band.y} width={layout.band.width} height={layout.band.height} rx={layout.band.height / 2} fill={t.c.fill} /> : null}
            <Line x1={first.x} x2={last.x} y1={y} y2={y} stroke={t.c.fill} strokeWidth={layout.thickness} strokeLinecap="round" />
            {current >= 0 ? <InkRun values={values} from={first.x} axis="x" fixed={y} thickness={layout.thickness} /> : null}
            {layout.stages.map((s) => (
              <Marker key={s.index} stage={s} cx={s.x} cy={y} />
            ))}
            {showsCurrent ? <Current values={values} axis="x" fixed={y} /> : null}
          </Svg>
          {layout.stages.map((s) => {
            const stage = stages[s.index]!;
            return (
              <View
                key={stage.key}
                accessible={!onStagePress}
                aria-label={onStagePress ? undefined : stageWords({ m: t.m, locale: t.locale }, { name: stage.name, state: s.state, readiness: stage.readiness })}
                style={{ position: 'absolute', start: s.slot.x, width: s.slot.width, top: ROOM + MARKER + MARK.labelGap, paddingHorizontal: space[1] }}
              >
                <Text variant="footnote" weight={s.state === 'current' ? '600' : '500'} tone={s.state === 'ahead' ? 'muted' : 'primary'} align="center">
                  {stage.name}
                </Text>
                {stage.readiness ? (
                  <Text variant="caption" tone="muted" align="center" tabular>
                    {stage.readiness}
                  </Text>
                ) : null}
              </View>
            );
          })}
          {layout.band && band ? (
            <Text
              variant="caption"
              tone="mutedOnFill"
              align="center"
              numberOfLines={1}
              style={{ position: 'absolute', start: layout.band.x, width: layout.band.width, top: offset + layout.band.y + space[1] }}
            >
              {band.name}
            </Text>
          ) : null}
        </View>
      </CrossFade>
      {onStagePress ? (
        <MarkTargets
          marks={layout.stages.map((s) => {
            const stage = stages[s.index]!;
            return {
              key: stage.key,
              label: stageWords({ m: t.m, locale: t.locale }, { name: stage.name, state: s.state, readiness: stage.readiness }),
              x: s.slot.x,
              y: 0,
              width: s.slot.width,
              height: ROOM + MARKER + MARK.labelGap + names,
              onPress: () => onStagePress(s.index),
            };
          })}
        />
      ) : null}
    </View>
  );
}

function Down({
  stages,
  current,
  lastSeen,
  band,
  dir,
  onStagePress,
}: {
  stages: readonly LifecycleStageInput[];
  current: number;
  lastSeen?: number | null;
  band?: { from: number; to: number; name: string } | null;
  dir: Dir;
  onStagePress?: (index: number) => void;
}) {
  const t = useTheme();
  const row = rowHeight(t.touch) + space[2];
  const column = 2 * ROOM + (band ? MARK.path + MARK.labelLine : 0);
  const layout = layoutLifecycle({ count: stages.length, current, width: column, drawing: 'down', band, slotHeight: row, bandHeight: MARK.path, dir });
  const before = layoutLifecycle({ count: stages.length, current: lastSeen ?? current, width: column, drawing: 'down', band, slotHeight: row, bandHeight: MARK.path, dir });
  const yOf = (l: typeof layout, index: number) => l.stages[Math.min(Math.max(index, 0), l.stages.length - 1)]?.y ?? 0;
  const values = useMarkValues([yOf(layout, current)], lastSeen == null ? null : [yOf(before, lastSeen)]);
  const roving = useRoving(stages.length);
  const first = layout.stages[0]!;
  const last = layout.stages.at(-1)!;
  const x = first.x;
  const showsCurrent = current >= 0 && current < stages.length;
  return (
    <View style={{ gap: space[2] }}>
      <View style={{ flexDirection: 'row' }}>
        <View {...LTR} style={[ltrStyle, { width: column, height: layout.height }]}>
          <CrossFade id={`${current}`}>
            <Svg width={column} height={layout.height}>
              {layout.band ? <Rect x={layout.band.x} y={layout.band.y + space[1]} width={layout.band.width} height={layout.band.height - space[2]} rx={radius.xs} fill={t.c.fill} /> : null}
              <Line x1={x} x2={x} y1={first.y} y2={last.y} stroke={t.c.fill} strokeWidth={layout.thickness} strokeLinecap="round" />
              {current >= 0 ? <InkRun values={values} from={first.y} axis="y" fixed={x} thickness={layout.thickness} /> : null}
              {layout.stages.map((s) => (
                <Marker key={s.index} stage={s} cx={s.x} cy={s.y} />
              ))}
              {showsCurrent ? <Current values={values} axis="y" fixed={x} /> : null}
            </Svg>
          </CrossFade>
        </View>
        <View style={{ flex: 1 }}>
          {layout.stages.map((s) => {
            const stage = stages[s.index]!;
            const words = stageWords({ m: t.m, locale: t.locale }, { name: stage.name, state: s.state, readiness: stage.readiness });
            const body = (
              <View style={{ height: row, justifyContent: 'center', paddingHorizontal: space[2] }}>
                <Text variant="footnote" weight={s.state === 'current' ? '600' : '500'} tone={s.state === 'ahead' ? 'muted' : 'primary'}>
                  {stage.name}
                </Text>
                {stage.readiness ? (
                  <Text variant="caption" tone="muted" tabular>
                    {stage.readiness}
                  </Text>
                ) : null}
              </View>
            );
            return onStagePress ? (
              <Press key={stage.key} {...roving(s.index)} role="button" aria-label={words} onPress={() => onStagePress(s.index)} ring="inner" style={{ borderRadius: radius.s }}>
                {body}
              </Press>
            ) : (
              <View key={stage.key} accessible aria-label={words}>
                {body}
              </View>
            );
          })}
        </View>
      </View>
      {band ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
          <View aria-hidden style={{ width: MARK.path, height: t.text('caption').lineHeight, borderRadius: radius.xs, backgroundColor: t.c.fill }} />
          <Text variant="caption" tone="muted">
            {band.name}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

export function LifecycleTrack({
  stages,
  current,
  lastSeen,
  band,
  title,
  onStagePress,
}: {
  stages: readonly LifecycleStageInput[];
  /** The current stage's index, from 0. */
  current: number;
  /** The stage the person last saw; the marker slides from there. */
  lastSeen?: number | null;
  /** The stages a continuing activity runs beneath, by index, with its name (Keeping on course). */
  band?: { from: number; to: number; name: string } | null;
  /** The visual's title; by default "Stage {i} of {n}, with {next} next." */
  title?: string;
  onStagePress?: (index: number) => void;
}) {
  const t = useTheme();
  if (stages.length === 0) return null;
  const name = title ?? lifecycleTitle({ m: t.m, locale: t.locale }, current, stages.map((s) => s.name));
  return (
    // Each stage is read with its state and readiness, the track's text equivalent.
    <Frame name={name} group>
      {(f) =>
        f.drawing === 'phone' ? (
          <Down stages={stages} current={current} lastSeen={lastSeen} band={band} dir={f.dir} onStagePress={onStagePress} />
        ) : (
          <Across stages={stages} current={current} lastSeen={lastSeen} band={band} width={f.width} dir={f.dir} onStagePress={onStagePress} />
        )
      }
    </Frame>
  );
}
