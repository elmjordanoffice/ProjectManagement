/**
 * Benefit progress «تقدّم المنافع» (docs/closure-and-portfolio.md section 5.6; docs/design-system.md
 * section 14.4): one row per benefit, a track from its starting value, on the start side, to its
 * target, on the end side, whichever way is better, with the latest value as an ink dot labelled with
 * its value and period. Met, the dot sits at the track's end with "Met"; realised, "Realised". While it is
 * too early to say which way a benefit is moving, its latest value is a dot on an un-inked track, as its
 * own chart draws it, with the words beneath (E120). A benefit not measured yet, or with no starting value
 * or target, has no track and says its state in words. Neutral throughout; one that missed its target
 * date has a red end and the words "Missed its target date".
 * Each row's line beneath says what its values show. Tapping a row opens the benefit. Phone: 8 thick, the
 * value under the dot; tablet and desktop: 12 thick, the starting value and the target labelled at the
 * track's ends. Marks are drawn in place, so reduced motion draws the same.
 */
import { View } from 'react-native';
import Svg, { Circle, Rect } from 'react-native-svg';
import { labelAt, layoutBenefitTrack, MARK, type Dir, type Drawing } from '@almodeer/charts';
import { interpolate } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Press, Tag, Text } from '../ui';
import { Frame, LTR, ltrStyle, Place, useLabelWidth } from '../visuals/Frame';
import type { BenefitItem } from './data';
import { nameOf, periodOf, stateLine, stateWord, valueOf } from './words';

const num = (v: string | number | null | undefined) => (v === null || v === undefined ? null : Number(v));

function Track({ b, width, drawing, dir }: { b: BenefitItem; width: number; drawing: Drawing; dir: Dir }) {
  const t = useTheme();
  const w = { m: t.m, locale: t.locale };
  const p = t.m.benefits.progress;
  const labelWidth = useLabelWidth();
  const met = b.reading.key === 'met';
  // One value, or two, is a dot and never a run that reads as a trend.
  const input = { from: num(b.baseline?.value), latest: num(b.latest?.value), to: b.measure.targetValue ?? null, met, run: b.reading.key !== 'too_early' };
  const layout = layoutBenefitTrack({ input, width, drawing, dir });
  if (!layout.track || !layout.dot) return null;
  const phone = drawing === 'phone';
  const caption = t.text('caption').lineHeight;
  const above = phone ? 0 : caption + MARK.labelGap;
  const below = caption + MARK.labelGap;
  const height = above + layout.height + below;
  const missed = b.state === 'missed';
  const latest = b.latest ? `${valueOf(w, b, b.latest.value)} · ${periodOf(w, b, b.latest.for, 'short')}` : '';
  const dotLabel = b.state === 'realised' ? `${p.realised} · ${latest}` : met ? `${p.met} · ${latest}` : latest;
  const dotWidth = labelWidth(dotLabel, 'caption') + MARK.labelGap;
  const startText = b.baseline ? `${p.before} · ${valueOf(w, b, b.baseline.value)}` : '';
  const endText = missed ? `${p.target} · ${valueOf(w, b, b.measure.targetValue ?? 0)} · ${p.missed}` : `${p.target} · ${valueOf(w, b, b.measure.targetValue ?? 0)}`;
  const startWidth = labelWidth(startText, 'caption') + MARK.labelGap;
  const endWidth = labelWidth(endText, 'caption') + MARK.labelGap;
  const cy = above + layout.track.y;
  const thick = layout.thickness;
  // The end of the track, the last stretch red for a benefit that missed its target date.
  const capWidth = Math.min(layout.track.width, thick * 2);
  const capX = dir === 'rtl' ? layout.track.x : layout.track.x + layout.track.width - capWidth;
  const startSide = (x: number, w2: number) => (dir === 'rtl' ? Math.max(0, x - w2 + thick) : Math.max(0, x - thick));
  const endSide = (x: number, w2: number) => (dir === 'rtl' ? Math.max(0, x - thick) : Math.min(width - w2, x - w2 + thick));
  return (
    <View {...LTR} style={[ltrStyle, { width, height }]} aria-hidden>
      <Svg width={width} height={height} style={{ position: 'absolute' }}>
        <Rect x={layout.track.x} y={cy - thick / 2} width={layout.track.width} height={thick} rx={thick / 2} fill={t.c.fill} />
        {missed ? <Rect x={capX} y={cy - thick / 2} width={capWidth} height={thick} rx={thick / 2} fill={t.c.red} /> : null}
        {layout.inked && layout.inked.width > 0 ? <Rect x={layout.inked.x} y={cy - thick / 2} width={layout.inked.width} height={thick} rx={thick / 2} fill={t.c.ink} /> : null}
        <Circle cx={layout.dot.cx} cy={cy} r={layout.dot.r} fill={t.c.ink} stroke={t.c.card} strokeWidth={2} />
      </Svg>
      <Place style={{ start: labelAt(layout.dot.cx, dotWidth, width), top: phone ? above + layout.height : 0, width: dotWidth }}>
        <Text variant="caption" weight="600" tabular numberOfLines={1} align="center">
          {dotLabel}
        </Text>
      </Place>
      {phone ? null : (
        <>
          <Place style={{ start: startSide(layout.startX, startWidth), top: above + layout.height, width: startWidth }}>
            <Text variant="caption" tone="muted" tabular numberOfLines={1} style={{ textAlign: dir === 'rtl' ? 'right' : 'left' }}>
              {startText}
            </Text>
          </Place>
          <Place style={{ start: endSide(layout.endX, endWidth), top: above + layout.height, width: endWidth }}>
            <Text variant="caption" tone={missed ? 'danger' : 'muted'} tabular numberOfLines={1} style={{ textAlign: dir === 'rtl' ? 'left' : 'right' }}>
              {endText}
            </Text>
          </Place>
        </>
      )}
    </View>
  );
}

function Row({ b, width, drawing, dir, due, onOpen }: { b: BenefitItem; width: number; drawing: Drawing; dir: Dir; due: boolean; onOpen: (id: string) => void }) {
  const t = useTheme();
  const w = { m: t.m, locale: t.locale };
  const p = t.m.benefits.progress;
  const line = stateLine(w, b);
  const word = stateWord(w, b);
  const dueWord = due && b.due.length > 0 ? interpolate(p.dueFor, { period: periodOf(w, b, b.due[0]!) }) : null;
  return (
    <Press
      // Named by its own words, the benefit, its state, a value due and what its values show; the track's labels are drawn for the eye.
      role="link"
      onPress={() => onOpen(b.id)}
      testID="benefit-row"
      style={({ hovered }) => ({ gap: space[2], paddingVertical: space[2], borderRadius: 8, backgroundColor: hovered ? t.c.fill : 'transparent' })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space[2], flexWrap: 'wrap' }}>
        <Text variant="footnote" weight="600" autoDirection style={{ flex: 1, minWidth: 160 }}>
          {nameOf(b)}
        </Text>
        <Tag label={word} outline={b.state !== 'realised'} />
        {dueWord ? <Tag label={dueWord} /> : null}
      </View>
      <Track b={b} width={width} drawing={drawing} dir={dir} />
      <Text variant="footnote" tone={b.state === 'missed' ? 'danger' : 'muted'}>
        {line}
      </Text>
    </Press>
  );
}

/** The visual: a row per benefit the reader reads, each opening its page; "Due" on each row for the managers. */
export function BenefitProgress({ benefits, title, summary, showDue, onOpen }: { benefits: readonly BenefitItem[]; title: string; summary: string; showDue: boolean; onOpen: (id: string) => void }) {
  return (
    <Frame name={`${title} ${summary}`} group>
      {(f) => (
        <View role="list" style={{ gap: space[3] }} testID="benefit-progress">
          {benefits.map((b) => (
            <View key={b.id} role="listitem">
              <Row b={b} width={f.width} drawing={f.drawing} dir={f.dir} due={showDue} onOpen={onOpen} />
            </View>
          ))}
        </View>
      )}
    </Frame>
  );
}
