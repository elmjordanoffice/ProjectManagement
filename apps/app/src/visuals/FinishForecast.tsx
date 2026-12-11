/**
 * The finish forecast (docs/design-system.md section 14.4; docs/reports-and-sponsor.md section 6.2):
 * one time axis with today marked in the link blue, the contract date as a 1.5 line in muted ink
 * labelled with its date and clause, the forecast as a band from its earliest to its latest date with
 * 1 px muted edges, and the likely date as an ink dot, labelled. The part of the band past the
 * contract date is amber; when the likely date is past it, the dot and that part are red, with
 * "Likely to miss the contract date". 96 high on a phone, 120 on a tablet and 140 on desktop, labels
 * above and below the axis. Dates in labels stay left to right inside an Arabic label.
 */
import { View } from 'react-native';
import Svg, { Circle, Line, Rect } from 'react-native-svg';
import { formatDate, interpolate, likelyToMissLabel } from '@almodeer/i18n';
import { layoutFinishForecast, MARK, STROKE, type Dir, type Drawing } from '@almodeer/charts';
import { useTheme } from '../theme/ThemeProvider';
import { Text } from '../ui';
import { roleColour } from './colour';
import { Frame, LTR, ltrStyle, Place, useLabelWidth } from './Frame';
import { MarkTargets } from './Marks';

export interface ForecastMarks {
  today: string;
  earliest: string;
  likely: string | null;
  latest: string | null;
  contract: { date: string; source: string | null } | null;
}

const HEIGHT: Record<Drawing, number> = { phone: 96, tablet: 120, desktop: 140 };
const BAND = 12;
const DOT = 10;

interface Placed {
  key: string;
  text: string;
  x: number;
  width: number;
  tone: 'muted' | 'link' | 'primary' | 'danger';
  weight: '400' | '500' | '600';
}

/** Places each label centred on its mark, within the width, and moves one down a row when it would overlap the one before. */
function rows(labels: Omit<Placed, 'x'>[], xs: number[], width: number): (Placed & { row: number })[] {
  const out: (Placed & { row: number })[] = [];
  labels.forEach((l, i) => {
    const x = Math.min(Math.max(0, xs[i]! - l.width / 2), Math.max(0, width - l.width));
    let row = 0;
    while (out.some((o) => o.row === row && x < o.x + o.width + MARK.labelLine && o.x < x + l.width + MARK.labelLine)) row++;
    out.push({ ...l, x, row });
  });
  return out;
}

function Drawn({ marks, width, drawing, dir, onLikely, onContract }: { marks: ForecastMarks; width: number; drawing: Drawing; dir: Dir; onLikely?: () => void; onContract?: () => void }) {
  const t = useTheme();
  const labelWidth = useLabelWidth();
  const v = t.m.sponsor.visuals;
  const short = (date: string) => formatDate(t.locale, date, 'medium');
  const layout = layoutFinishForecast({ today: marks.today, earliest: marks.earliest, likely: marks.likely, latest: marks.latest, contract: marks.contract?.date ?? null, width, dir });
  const line = t.text('caption').lineHeight;
  const footLine = t.text('footnote').lineHeight;
  const contractText = marks.contract
    ? marks.contract.source
      ? interpolate(v.contractLineSource, { date: short(marks.contract.date), source: marks.contract.source })
      : interpolate(v.contractLine, { date: short(marks.contract.date) })
    : null;
  const top = rows(
    [
      { key: 'today', text: v.today, width: labelWidth(v.today, 'caption'), tone: 'link' as const, weight: '500' as const },
      ...(contractText ? [{ key: 'contract', text: contractText, width: labelWidth(contractText, 'caption'), tone: 'muted' as const, weight: '500' as const }] : []),
    ],
    [layout.todayX, ...(layout.contractX !== null ? [layout.contractX] : [])],
    width,
  );
  const earliestText = interpolate(v.earliestLabel, { date: short(marks.earliest) });
  const likelyText = marks.likely ? interpolate(v.likelyLabel, { date: short(marks.likely) }) : null;
  const bottom = rows(
    [
      ...(likelyText && marks.likely !== marks.earliest ? [{ key: 'earliest', text: earliestText, width: labelWidth(earliestText), tone: 'muted' as const, weight: '500' as const }] : []),
      ...(likelyText
        ? [{ key: 'likely', text: likelyText, width: labelWidth(likelyText), tone: layout.likelyToMiss ? ('danger' as const) : ('primary' as const), weight: '600' as const }]
        : [{ key: 'earliest', text: earliestText, width: labelWidth(earliestText), tone: 'primary' as const, weight: '600' as const }]),
    ],
    [...(likelyText && marks.likely !== marks.earliest ? [layout.earliestX] : []), likelyText ? layout.likelyX! : layout.earliestX],
    width,
  );
  const topRows = Math.max(1, ...top.map((l) => l.row + 1));
  const bottomRows = Math.max(1, ...bottom.map((l) => l.row + 1));
  const plot = Math.max(HEIGHT[drawing] - topRows * line - bottomRows * footLine, BAND + 24);
  const plotTop = topRows * line + MARK.labelGap;
  const bandY = plotTop + plot / 2 - BAND / 2;
  const bottomTop = plotTop + plot + MARK.labelGap;
  const height = bottomTop + bottomRows * footLine + (layout.likelyToMiss ? footLine + MARK.labelGap : 0);
  const miss = likelyToMissLabel(t.locale);
  const missWidth = labelWidth(miss);
  return (
    <View {...LTR} style={[ltrStyle, { width, height }]}>
      <Svg width={width} height={height} style={{ position: 'absolute', top: 0, start: 0 }}>
        {/* The axis, with a tick at the start of each month shown. */}
        <Line x1={0} x2={width} y1={plotTop + plot} y2={plotTop + plot} stroke={t.c.line} strokeWidth={STROKE.baseline} />
        {layout.ticks.map((k) => (
          <Line key={k.on} x1={k.x} x2={k.x} y1={plotTop + plot - 4} y2={plotTop + plot} stroke={t.c.line} strokeWidth={STROKE.baseline} />
        ))}
        {/* The band from the earliest to the latest date, its part past the contract date amber, or red when the likely date is past it. */}
        <Rect x={layout.band.x} y={bandY} width={Math.max(2, layout.band.width)} height={BAND} rx={BAND / 2} fill={t.c.fill} stroke={t.c.inkMuted} strokeWidth={1} />
        {layout.past ? (
          <Rect
            x={layout.past.x}
            y={bandY}
            width={Math.max(2, layout.past.width)}
            height={BAND}
            fill={roleColour(t.c, layout.past.role)}
            stroke={layout.past.role === 'amber' ? t.c.amberEdge : undefined}
            strokeWidth={layout.past.role === 'amber' ? 1 : 0}
          />
        ) : null}
        {layout.contractX !== null ? <Line x1={layout.contractX} x2={layout.contractX} y1={plotTop - MARK.labelGap} y2={plotTop + plot} stroke={t.c.inkMuted} strokeWidth={STROKE.reference} /> : null}
        <Line x1={layout.todayX} x2={layout.todayX} y1={plotTop - MARK.labelGap} y2={plotTop + plot} stroke={t.c.link} strokeWidth={STROKE.today} />
        {layout.likelyX !== null ? <Circle cx={layout.likelyX} cy={bandY + BAND / 2} r={DOT / 2} fill={roleColour(t.c, layout.dotRole)} stroke={t.c.surface} strokeWidth={1.5} /> : null}
      </Svg>
      {top.map((l) => (
        <Place key={l.key} style={{ start: l.x, top: l.row * line, width: l.width + 2 }}>
          <Text variant="caption" weight={l.weight} tone={l.tone} tabular numberOfLines={1}>
            {l.text}
          </Text>
        </Place>
      ))}
      {bottom.map((l) => (
        <Place key={l.key} style={{ start: l.x, top: bottomTop + l.row * footLine, width: l.width + 2 }}>
          <Text variant="footnote" weight={l.weight} tone={l.tone} tabular numberOfLines={1}>
            {l.text}
          </Text>
        </Place>
      ))}
      {layout.likelyToMiss ? (
        <Place style={{ start: dir === 'rtl' ? 0 : Math.max(0, width - missWidth - 2), top: bottomTop + bottomRows * footLine + MARK.labelGap, width: missWidth + 2 }}>
          <Text variant="footnote" weight="500" tone="danger" numberOfLines={1}>
            {miss}
          </Text>
        </Place>
      ) : null}
      <MarkTargets
        marks={[
          ...(onContract && layout.contractX !== null && contractText ? [{ key: 'contract', label: contractText, x: layout.contractX - 2, y: plotTop, width: 4, height: plot, onPress: onContract }] : []),
          ...(onLikely
            ? [{ key: 'likely', label: likelyText ?? earliestText, x: (layout.likelyX ?? layout.earliestX) - DOT / 2, y: bandY + BAND / 2 - DOT / 2, width: DOT, height: DOT, onPress: onLikely }]
            : []),
        ]}
      />
    </View>
  );
}

/**
 * The forecast drawn for the width it is given. `title` states the answer; `summary` is the
 * sentence under the band, read after it. `onLikely` opens how the forecast is worked out, and
 * `onContract` what the contract date belongs to.
 */
export function FinishForecast({ marks, title, summary, onLikely, onContract }: { marks: ForecastMarks; title: string; summary: string; onLikely?: () => void; onContract?: () => void }) {
  return (
    <Frame name={`${title} ${summary}`} group={!!(onLikely || onContract)}>
      {(f) => <Drawn marks={marks} width={f.width} drawing={f.drawing} dir={f.dir} onLikely={onLikely} onContract={onContract} />}
    </Frame>
  );
}
