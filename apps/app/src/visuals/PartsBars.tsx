/**
 * Bars in parts (docs/design-system.md section 14.4): one stacked bar per subject on a shared scale,
 * such as each kind of the RAID log, parts in order from the reading start with a 2 px gap where
 * they meet. Each bar's words sit on the line above it, naming every coloured part, so no meaning
 * rests on colour; amber carries its darker 1 px edge. Tapping a part lists what it holds.
 */
import { useId } from 'react';
import { View } from 'react-native';
import Svg, { ClipPath, Defs, G, Rect } from 'react-native-svg';
import { layoutPartsBars, type Dir, type Drawing, type Role } from '@almodeer/charts';
import { useTheme } from '../theme/ThemeProvider';
import { Text } from '../ui';
import { roleColour } from './colour';
import { Frame, LTR, ltrStyle, Place } from './Frame';
import { MarkTargets } from './Marks';

export interface PartsBar {
  key: string;
  /** The words above the bar: its subject and count, with each coloured part named. */
  label: string;
  parts: { key: string; count: number; role: Role; name: string }[];
  /** Lines of words under the bar, on its own row, such as a release's due and likely dates; red where they say something is late. */
  note?: { text: string; tone?: 'muted' | 'danger' }[];
}

function Drawn({ bars, width, drawing, dir, onPartPress, tracks }: { bars: readonly PartsBar[]; width: number; drawing: Drawing; dir: Dir; onPartPress?: (bar: string, part: string) => void; tracks?: boolean }) {
  const t = useTheme();
  const clip = `parts${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  // Bars in a list are 8 thick on a phone and 12 elsewhere (section 14.2).
  const thickness = drawing === 'phone' ? 8 : 12;
  const label = t.text('footnote').lineHeight;
  const note = t.text('caption').lineHeight;
  const layout = layoutPartsBars({ bars: bars.map((b) => ({ ...b, notes: b.note?.length ?? 0 })), width, thickness, label, note, dir });
  const marks = layout.bars.flatMap((bar, i) =>
    bar.parts.map((p) => ({
      key: `${bar.key}-${p.key}`,
      label: bars[i]!.parts.find((x) => x.key === p.key)?.name ?? '',
      x: p.x,
      y: bar.y + layout.barOffset,
      width: p.width,
      height: thickness,
      onPress: () => onPartPress?.(bar.key, p.key),
    })),
  );
  return (
    <View {...LTR} style={[ltrStyle, { width, height: layout.height }]}>
      <Svg width={width} height={layout.height} style={{ position: 'absolute' }}>
        <Defs>
          {layout.bars.map((bar, i) => (
            <ClipPath key={bar.key} id={`${clip}${i}`}>
              <Rect x={bar.outline.x} y={bar.y + layout.barOffset} width={Math.max(0, bar.outline.width)} height={thickness} rx={bar.outline.radius} />
            </ClipPath>
          ))}
        </Defs>
        {/* With `tracks`, every bar runs on a light empty track the width of the scale, so a bar of 0 still shows as an empty one beside the others. */}
        {tracks
          ? layout.bars.map((bar) => <Rect key={`${bar.key}-track`} x={0} y={bar.y + layout.barOffset} width={width} height={thickness} rx={thickness / 2} fill={t.c.fill} />)
          : null}
        {/* A kind with nothing in it draws no bar: its words say "0", and a filled track would read as a full bar. */}
        {layout.bars.map((bar, i) =>
          bar.total === 0 ? null : (
            <G key={bar.key} clipPath={`url(#${clip}${i})`}>
              {bar.parts.map((p) => (
                <Rect
                  key={p.key}
                  x={p.x + (p.role === 'amber' ? 0.5 : 0)}
                  y={bar.y + layout.barOffset + (p.role === 'amber' ? 0.5 : 0)}
                  width={Math.max(0, p.width - (p.role === 'amber' ? 1 : 0))}
                  height={thickness - (p.role === 'amber' ? 1 : 0)}
                  fill={roleColour(t.c, p.role)}
                  stroke={p.role === 'amber' ? t.c.amberEdge : undefined}
                  strokeWidth={p.role === 'amber' ? 1 : 0}
                />
              ))}
            </G>
          ),
        )}
      </Svg>
      {layout.bars.map((bar, i) => (
        <Place key={bar.key} style={{ top: bar.y, start: 0, width }}>
          <Text variant="footnote" weight="500" tabular numberOfLines={1} style={{ textAlign: dir === 'rtl' ? 'right' : 'left' }}>
            {bars[i]!.label}
          </Text>
        </Place>
      ))}
      {layout.bars.map((bar, i) =>
        bar.noteY === null
          ? null
          : bars[i]!.note!.map((line, k) => (
              <Place key={`${bar.key}-note${k}`} style={{ top: bar.noteY! + k * note, start: 0, width }}>
                <Text variant="caption" tone={line.tone ?? 'muted'} tabular numberOfLines={1} style={{ textAlign: dir === 'rtl' ? 'right' : 'left' }}>
                  {line.text}
                </Text>
              </Place>
            )),
      )}
      {onPartPress ? <MarkTargets marks={marks} /> : null}
    </View>
  );
}

export function PartsBars({
  bars,
  title,
  summary,
  onPartPress,
  tracks,
}: {
  bars: readonly PartsBar[];
  title: string;
  summary: string;
  onPartPress?: (bar: string, part: string) => void;
  /** Draws each bar on a light empty track, where a bar of 0 is a fact worth seeing, as Knowledge's lessons by stage are. */
  tracks?: boolean;
}) {
  return <Frame name={`${title} ${summary}`} group={!!onPartPress}>{(f) => <Drawn bars={bars} width={f.width} drawing={f.drawing} dir={f.dir} onPartPress={onPartPress} tracks={tracks} />}</Frame>;
}
