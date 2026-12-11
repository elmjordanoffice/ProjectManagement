/**
 * The seven health rings (docs/design-system.md section 14.4; docs/reports-and-sponsor.md section
 * 5.1), for the project manager and the co-manager only: one ring per domain in its fixed order, one
 * segment per check. A fine check is ink, one that needs attention amber with its edge, one late or
 * over red, one with no data a dashed 1 px muted outline. Under each ring its domain and its state in
 * words ("All fine", "4 need attention · 2 without data", "Too little data"); colour is never the
 * only signal and no ring is a score. A ring whose checks all lack data is an outline alone. Rings
 * start at the top and run clockwise in English and anticlockwise in Arabic. Tapping a ring opens its
 * reasons.
 */
import { PixelRatio, Platform, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { CHECK_MARK, layoutHealthRings, wrappedLines, type Dir, type Drawing } from '@almodeer/charts';
import { ringState, ringTitle, type RingDomainWord } from '@almodeer/i18n';
import { useTheme } from '../theme/ThemeProvider';
import { Text } from '../ui';
import { roleColour } from './colour';
import { Frame, LTR, ltrStyle, Place } from './Frame';
import { MarkTargets } from './Marks';

export interface RingInput {
  domain: RingDomainWord;
  checks: readonly { state: 'fine' | 'attention' | 'late' | 'no_data' }[];
  attention: number;
  noData: number;
  tooLittleData: boolean;
}

function Drawn({ rings, width, drawing, dir, onRing }: { rings: readonly RingInput[]; width: number; drawing: Drawing; dir: Dir; onRing?: (domain: RingDomainWord) => void }) {
  const t = useTheme();
  const name = t.text('footnote');
  const state = t.text('caption');
  const words = rings.map((r) => ({ name: ringTitle(t.locale, r.domain), state: ringState(t.locale, r) }));
  // The words under the rings wrap within each ring's column; the tallest sets the height, so none runs into what follows.
  const columns = layoutHealthRings({ checks: rings.map((r) => r.checks.length), width, drawing, labelHeight: 0, dir });
  const scale = Platform.OS === 'web' ? 1 : PixelRatio.getFontScale();
  const labelHeight = Math.max(
    name.lineHeight + state.lineHeight * 2,
    ...columns.rings.map((placed) => {
      const w = words[placed.index]!;
      return wrappedLines(w.name, name.fontSize * scale, placed.width) * name.lineHeight + wrappedLines(w.state, state.fontSize * scale, placed.width) * state.lineHeight;
    }),
  );
  const layout = layoutHealthRings({ checks: rings.map((r) => r.checks.length), width, drawing, labelHeight, dir });
  return (
    <View {...LTR} style={[ltrStyle, { width, height: layout.height }]}>
      {layout.rings.map((placed) => {
        const ring = rings[placed.index]!;
        const { size, stroke, center, radius } = placed.ring;
        const left = placed.x + (placed.width - size) / 2;
        return (
          <View key={ring.domain} style={{ position: 'absolute', start: left, top: placed.y }}>
            <Svg width={size} height={size}>
              {ring.tooLittleData ? (
                <Circle cx={center} cy={center} r={radius} fill="none" stroke={t.c.inkMuted} strokeWidth={1} strokeDasharray="3 3" />
              ) : (
                placed.ring.segments.map((segment) => {
                  const mark = CHECK_MARK[ring.checks[segment.index]!.state];
                  return (
                    <Path
                      key={segment.index}
                      d={segment.path}
                      fill="none"
                      stroke={roleColour(t.c, mark.role)}
                      strokeWidth={mark.dashed ? 1 : stroke}
                      strokeDasharray={mark.dashed ? '3 3' : undefined}
                      strokeLinecap={mark.dashed ? 'butt' : 'round'}
                    />
                  );
                })
              )}
            </Svg>
          </View>
        );
      })}
      {layout.rings.map((placed) => (
        <Place key={`words-${rings[placed.index]!.domain}`} style={{ start: placed.x, top: placed.y + layout.size + 8, width: placed.width }}>
          <Text variant="footnote" weight="600" align="center">
            {words[placed.index]!.name}
          </Text>
          <Text variant="caption" weight="500" tone="muted" align="center">
            {words[placed.index]!.state}
          </Text>
        </Place>
      ))}
      {onRing ? (
        <MarkTargets
          marks={layout.rings.map((placed) => ({
            key: rings[placed.index]!.domain,
            label: `${words[placed.index]!.name}: ${words[placed.index]!.state}`,
            x: placed.x,
            y: placed.y,
            width: placed.width,
            height: layout.size + 8 + labelHeight,
            onPress: () => onRing(rings[placed.index]!.domain),
          }))}
        />
      ) : null}
    </View>
  );
}

/** The rings drawn for the width they are given; `title` states the answer, and each ring's words are its text equivalent. */
export function HealthRings({ rings, title, onRing }: { rings: readonly RingInput[]; title: string; onRing?: (domain: RingDomainWord) => void }) {
  const t = useTheme();
  const summary = rings.map((r) => `${ringTitle(t.locale, r.domain)}: ${ringState(t.locale, r)}`).join(t.locale === 'ar' ? '؛ ' : '; ');
  return (
    <Frame name={`${title} ${summary}`} group={!!onRing}>
      {(f) => <Drawn rings={rings} width={f.width} drawing={f.drawing} dir={f.dir} onRing={onRing} />}
    </Frame>
  );
}
