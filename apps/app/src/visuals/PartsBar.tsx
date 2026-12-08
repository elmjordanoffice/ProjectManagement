/**
 * A bar in parts (docs/design-system.md section 14.4, register visuals): one stacked bar, its parts
 * square where they meet with a 2 px gap so they are told apart without colour, each labelled with
 * its word and count. The change log draws its requests by status this way, neutral throughout.
 * Labels sit on their parts where they fit and on lines beside the bar otherwise; each part is a
 * target that shows the requests behind it. A part in `fill`, such as requests not settled yet, has a
 * 1 px `ink-muted` edge, so a bar of such parts alone still shows its parts and never reads as an
 * empty track.
 */
import { useId } from 'react';
import { View } from 'react-native';
import Svg, { ClipPath, Defs, G, Path, Rect } from 'react-native-svg';
import { layoutPartsBar, MARK, SIZES, type Dir, type Drawing, type Role } from '@almodeer/charts';
import { useTheme } from '../theme/ThemeProvider';
import { Text } from '../ui';
import { roleColour } from './colour';
import { Frame, LTR, ltrStyle, Place, useLabelWidth } from './Frame';
import { MarkTargets } from './Marks';

export interface PartsBarPart<K extends string> {
  key: K;
  count: number;
  role: Role;
  /** "{status}: {count}", on or beside its part. */
  label: string;
}

/** A part's 1 px edge, drawn half a pixel inside it, its corners rounded where it ends the bar. */
function edgePath(x: number, w: number, h: number, r: number, roundLeft: boolean, roundRight: boolean): string {
  const left = x + 0.5;
  const right = x + w - 0.5;
  const top = 0.5;
  const bottom = h - 0.5;
  const rl = roundLeft ? Math.min(r, (right - left) / 2) : 0;
  const rr = roundRight ? Math.min(r, (right - left) / 2) : 0;
  return [
    `M${left + rl},${top}`,
    `H${right - rr}`,
    rr ? `A${rr},${rr} 0 0 1 ${right},${top + rr}` : '',
    `V${bottom - rr}`,
    rr ? `A${rr},${rr} 0 0 1 ${right - rr},${bottom}` : '',
    `H${left + rl}`,
    rl ? `A${rl},${rl} 0 0 1 ${left},${bottom - rl}` : '',
    `V${top + rl}`,
    rl ? `A${rl},${rl} 0 0 1 ${left + rl},${top}` : '',
    'Z',
  ].join(' ');
}

function Drawn<K extends string>({
  parts,
  width,
  drawing,
  dir,
  selected,
  onPart,
}: {
  parts: readonly PartsBarPart<K>[];
  width: number;
  drawing: Drawing;
  dir: Dir;
  selected?: K | null;
  onPart?: (key: K) => void;
}) {
  const t = useTheme();
  const labelWidth = useLabelWidth();
  const clip = `parts${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const thickness = SIZES.mainBar[drawing];
  const layout = layoutPartsBar({ parts, width, thickness, dir });
  const line = t.text('footnote').lineHeight;
  // Labels that fit go on their part, above it; the rest follow beneath the bar in order, wrapping.
  const labelled = new Set(layout.parts.filter((p) => labelWidth(parts.find((x) => x.key === p.key)!.label) + MARK.labelGap <= p.width).map((p) => p.key));
  const beside = layout.parts.filter((p) => !labelled.has(p.key));
  const barTop = labelled.size > 0 ? line + MARK.labelGap : 0;
  const placed: { key: K; x: number; top: number; w: number }[] = [];
  let at = 0;
  let row = 0;
  for (const p of beside) {
    const w = labelWidth(parts.find((x) => x.key === p.key)!.label) + MARK.labelLine;
    if (at > 0 && at + w > width) {
      row += 1;
      at = 0;
    }
    placed.push({ key: p.key, x: dir === 'rtl' ? width - at - w : at, top: barTop + thickness + MARK.labelGap + row * (line + MARK.labelGap), w });
    at += w + MARK.labelLine;
  }
  const height = barTop + thickness + (beside.length > 0 ? MARK.labelGap + (row + 1) * (line + MARK.labelGap) : 0);
  return (
    <View {...LTR} style={[ltrStyle, { width, height }]}>
      <View style={{ position: 'absolute', top: barTop, start: 0 }}>
        <Svg width={width} height={thickness}>
          <Defs>
            <ClipPath id={clip}>
              <Rect x={0} y={0} width={width} height={thickness} rx={layout.radius} />
            </ClipPath>
          </Defs>
          <G clipPath={`url(#${clip})`}>
            {layout.parts.map((p) => (
              <Rect key={p.key} x={p.x} y={0} width={p.width} height={thickness} fill={roleColour(t.c, p.role)} />
            ))}
          </G>
          {layout.parts
            .filter((p) => p.role === 'fill')
            .map((p) => (
              <Path key={`edge-${p.key}`} d={edgePath(p.x, p.width, thickness, layout.radius, p.x <= 0.5, p.x + p.width >= width - 0.5)} fill="none" stroke={t.c.inkMuted} strokeWidth={1} />
            ))}
        </Svg>
      </View>
      {layout.parts
        .filter((p) => labelled.has(p.key))
        .map((p) => (
          <Place key={`label-${p.key}`} style={{ start: p.x, top: 0, width: p.width }}>
            <Text variant="footnote" weight={selected === p.key ? '700' : '500'} tabular numberOfLines={1}>
              {parts.find((x) => x.key === p.key)!.label}
            </Text>
          </Place>
        ))}
      {placed.map((l) => (
        <Place key={`beside-${l.key}`} style={{ start: l.x, top: l.top, width: l.w }}>
          <Text variant="footnote" weight={selected === l.key ? '700' : '500'} tabular>
            {parts.find((x) => x.key === l.key)!.label}
          </Text>
        </Place>
      ))}
      {onPart ? (
        <MarkTargets
          marks={layout.parts.map((p) => ({
            key: p.key,
            label: parts.find((x) => x.key === p.key)!.label,
            x: p.x,
            y: barTop,
            width: p.width,
            height: thickness,
            pressed: selected === p.key,
            onPress: () => onPart(p.key),
          }))}
        />
      ) : null}
    </View>
  );
}

export function PartsBar<K extends string>({
  parts,
  title,
  summary,
  selected,
  onPart,
}: {
  parts: readonly PartsBarPart<K>[];
  title: string;
  summary: string;
  selected?: K | null;
  onPart?: (key: K) => void;
}) {
  return (
    <Frame name={`${title} ${summary}`} group={!!onPart}>
      {(f) => <Drawn parts={parts} width={f.width} drawing={f.drawing} dir={f.dir} selected={selected} onPart={onPart} />}
    </Frame>
  );
}
