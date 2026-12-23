/**
 * The seven health rings (docs/design-system.md section 14.4; docs/reports-and-sponsor.md section
 * 5.1), for the project manager and the co-manager only: one ring per domain in its fixed order, one
 * segment per check. A fine check is ink, one that needs attention amber with its edge, one late or
 * over red, one with no data a dashed 1 px muted outline. Under each ring its domain and its state in
 * words ("All fine", "4 need attention", with "2 without data" on a line of its own, "Too little
 * data"), each ring's words in a column of their own with room between neighbours, and each row as
 * tall as its own tallest words; a name is never broken inside a word. Colour is never the only
 * signal and no ring is a score. A ring whose checks all lack data is an outline alone. Rings
 * start at the top and run clockwise in English and anticlockwise in Arabic. Tapping a ring opens its
 * reasons.
 */
import { useState } from 'react';
import { PixelRatio, Platform, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { CHECK_MARK, estimateTextWidth, healthRingColumns, layoutHealthRings, RING_LABEL_GAP, wrappedLines, type Dir, type Drawing } from '@almodeer/charts';
import { ringState, ringStateLines, ringTitle, type RingDomainWord } from '@almodeer/i18n';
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

/** How far a width estimate may fall short of the drawn text. */
const SLACK = 1.15;

function Drawn({ rings, width, drawing, dir, onRing }: { rings: readonly RingInput[]; width: number; drawing: Drawing; dir: Dir; onRing?: (domain: RingDomainWord) => void }) {
  const t = useTheme();
  const scale = Platform.OS === 'web' ? 1 : PixelRatio.getFontScale();
  const words = rings.map((r) => ({ name: ringTitle(t.locale, r.domain), state: ringStateLines(t.locale, r) }));
  const { column } = healthRingColumns(rings.length, width, drawing);
  const room = column - RING_LABEL_GAP;
  // A name is never broken inside a word: where a word of one is wider than its column, the names step down to the caption's size, and a word still too wide widens its own label, centred on its ring.
  const longest = (name: string, size: number) => Math.max(...name.split(/\s+/).map((w) => Math.ceil(estimateTextWidth(w, size * scale) * SLACK)));
  const nameStyle = words.every((w) => longest(w.name, t.text('footnote').fontSize) <= room) ? 'footnote' : 'caption';
  const name = t.text(nameStyle);
  const state = t.text('caption');
  const labelWidths = words.map((w) => Math.max(room, longest(w.name, name.fontSize)));
  // Each row is as tall as its own tallest words: estimated until the words are drawn, then as drawn.
  const [drawn, setDrawn] = useState<Partial<Record<RingDomainWord, number>>>({});
  const estimate = (i: number) => {
    const w = words[i]!;
    return wrappedLines(w.name, name.fontSize * scale, labelWidths[i]!) * name.lineHeight + w.state.reduce((h, line) => h + wrappedLines(line, state.fontSize * scale, labelWidths[i]!) * state.lineHeight, 0);
  };
  const labelHeights = rings.map((r, i) => drawn[r.domain] ?? estimate(i));
  const layout = layoutHealthRings({ checks: rings.map((r) => r.checks.length), width, drawing, labelHeights, labelWidths, dir });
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
      {layout.rings.map((placed) => {
        const domain = rings[placed.index]!.domain;
        const w = words[placed.index]!;
        return (
          <Place key={`words-${domain}`} style={{ start: placed.label.x, top: placed.label.y, width: placed.label.width }}>
            <View
              onLayout={(e) => {
                const h = Math.ceil(e.nativeEvent.layout.height);
                setDrawn((was) => (was[domain] === h ? was : { ...was, [domain]: h }));
              }}
            >
              <Text variant={nameStyle} weight="600" align="center">
                {w.name}
              </Text>
              {w.state.map((line) => (
                <Text key={line} variant="caption" weight="500" tone="muted" align="center">
                  {line}
                </Text>
              ))}
            </View>
          </Place>
        );
      })}
      {onRing ? (
        <MarkTargets
          marks={layout.rings.map((placed) => ({
            key: rings[placed.index]!.domain,
            label: `${words[placed.index]!.name}: ${ringState(t.locale, rings[placed.index]!)}`,
            x: placed.x,
            y: placed.y,
            width: placed.width,
            height: layout.rowHeights[Math.floor(placed.index / layout.columns)]!,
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
