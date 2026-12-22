/**
 * Step tracks (docs/design-system.md section 14.4): the lifecycle track's 8-thick path, one per
 * deliverable, with its four steps in the reading direction: criteria set, checks done, delivered,
 * accepted. Done steps are ink dots joined in ink; the rest are `fill` with a 1 px muted edge, and
 * each step's name says done, not yet or not known, so no meaning rests on colour. The steps' names head their
 * columns once, each centred on its own step, at every size; on a phone each track sits under its
 * deliverable's name, and wider the names sit beside the tracks. A step opens what it rests on.
 */
import { View } from 'react-native';
import Svg, { Circle, Rect } from 'react-native-svg';
import { layoutStepTracks, MARK, rowHeight, STEP_DOT, type Dir, type Drawing } from '@almodeer/charts';
import { interpolate } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Text } from '../ui';
import { Frame, LTR, ltrStyle, Place, useLabelWidth } from './Frame';
import { MarkTargets } from './Marks';

export interface Track {
  key: string;
  label: string;
  done: boolean[];
  /** Whether each step can be told at all: a deliverable not linked to the plan has no delivery or acceptance to read. */
  known: boolean[];
}

function Drawn({ tracks, steps, width, drawing, dir, onStepPress }: { tracks: readonly Track[]; steps: readonly string[]; width: number; drawing: Drawing; dir: Dir; onStepPress?: (key: string, step: number) => void }) {
  const t = useTheme();
  const labelWidth = useLabelWidth();
  const s = t.m.registerPages.deliverables;
  const stacked = drawing === 'phone';
  const line = t.text('footnote').lineHeight;
  const caption = t.text('caption').lineHeight;
  const nameWidth = Math.min(width * 0.4, Math.max(120, ...tracks.map((x) => labelWidth(x.label) + space[3])));
  // Each step's name is as wide as its share of the plot allows, up to 100, and the first and last steps
  // sit half a name inside the plot, so every name is centred on its step and kept clear of the names.
  const plot = width - (stacked ? 0 : nameWidth);
  const headWidth = Math.min(100, Math.floor(plot / Math.max(1, steps.length)));
  const layout = layoutStepTracks({ tracks, width, steps: steps.length, stacked, nameWidth, label: line, row: rowHeight(t.touch), dir, inset: headWidth / 2 });
  const head = caption * 2 + MARK.labelGap;
  const height = head + layout.height;
  const stepName = (track: Track, i: number) => interpolate(s.stepName, { deliverable: track.label, step: steps[i] ?? '', state: track.known[i] === false ? s.stepNotKnown : track.done[i] ? s.stepDone : s.stepNotYet });
  return (
    <View {...LTR} style={[ltrStyle, { width, height }]}>
      <Svg width={width} height={height} style={{ position: 'absolute' }}>
        {layout.tracks.map((tr) => (
          <Rect key={`p${tr.key}`} x={tr.path.x} y={head + tr.path.y - MARK.path / 2} width={tr.path.width} height={MARK.path} rx={MARK.path / 2} fill={t.c.fill} />
        ))}
        {layout.tracks.map((tr) =>
          tr.inked ? <Rect key={`i${tr.key}`} x={tr.inked.x} y={head + tr.path.y - MARK.path / 2} width={tr.inked.width} height={MARK.path} rx={MARK.path / 2} fill={t.c.ink} /> : null,
        )}
        {layout.tracks.flatMap((tr) =>
          tr.steps.map((st) =>
            st.done ? (
              <Circle key={`${tr.key}-${st.index}`} cx={st.cx} cy={head + st.cy} r={STEP_DOT / 2} fill={t.c.ink} />
            ) : (
              <Circle key={`${tr.key}-${st.index}`} cx={st.cx} cy={head + st.cy} r={STEP_DOT / 2 - 0.5} fill={t.c.fill} stroke={t.c.inkMuted} strokeWidth={1} />
            ),
          ),
        )}
      </Svg>
      {layout.columns.map((x, i) => (
        <Place key={`h${i}`} style={{ top: 0, start: x - headWidth / 2, width: headWidth }}>
          <Text variant="caption" weight="500" tone="muted" align="center" numberOfLines={2}>
            {steps[i] ?? ''}
          </Text>
        </Place>
      ))}
      {layout.tracks.map((tr, k) => (
        <Place
          key={`n${tr.key}`}
          style={stacked ? { top: head + tr.y, start: 0, width } : { top: head + tr.y, height: layout.row, start: layout.nameX, width: layout.nameWidth - space[3], justifyContent: 'center' }}
        >
          <Text variant="footnote" weight="500" numberOfLines={stacked ? 1 : 2} autoDirection style={{ textAlign: dir === 'rtl' ? 'right' : 'left' }}>
            {tracks[k]!.label}
          </Text>
        </Place>
      ))}
      <MarkTargets
        marks={layout.tracks.flatMap((tr, k) =>
          tr.steps.map((st) => ({
            key: `${tr.key}-${st.index}`,
            label: stepName(tracks[k]!, st.index),
            x: st.cx - STEP_DOT / 2,
            y: head + st.cy - STEP_DOT / 2,
            width: STEP_DOT,
            height: STEP_DOT,
            onPress: () => onStepPress?.(tr.key, st.index),
          })),
        )}
      />
    </View>
  );
}

export function StepTracks({ tracks, steps, title, summary, onStepPress }: { tracks: readonly Track[]; steps: readonly string[]; title: string; summary: string; onStepPress?: (key: string, step: number) => void }) {
  return <Frame name={`${title} ${summary}`} group>{(f) => <Drawn tracks={tracks} steps={steps} width={f.width} drawing={f.drawing} dir={f.dir} onStepPress={onStepPress} />}</Frame>;
}
