/**
 * The finish forecast (docs/design-system.md section 14.4; docs/reports-and-sponsor.md section 6.2),
 * drawn from the one layout a report's files draw it from (layoutFinishForecast, as
 * finishForecastSvg uses it), with the same words (forecastChartWords): one time axis with today in
 * the link blue and a gridline at each month shown; the contract date as a 1.5 line in muted ink,
 * labelled with its date and clause; the forecast as a band from its earliest to its latest date with
 * 1 px muted edges; and the likely date as a dot, labelled. The part of the band past the contract
 * date is amber; when the likely date is past it, that part and the dot are red, with "Likely to miss
 * the contract date" under the likely date. With too little data for a likely date, the earliest date
 * alone is drawn, as a hollow dot, with no band. Today and the contract date are labelled above the
 * axis, the likely and earliest dates below it, each placed by the layout with room to be drawn
 * whole, never cut short; each month is named beside its gridline where its name fits.
 * 96 high on a phone, 120 on a tablet and 140 on desktop, or as tall as a second row of labels needs.
 */
import { View } from 'react-native';
import Svg, { Circle, Line, Rect } from 'react-native-svg';
import { forecastChartWords, formatDate } from '@almodeer/i18n';
import { isoOfDay, layoutFinishForecast, MARK, SIZES, STROKE, type Dir, type Drawing, type PlacedLabel } from '@almodeer/charts';
import { useTheme } from '../theme/ThemeProvider';
import { Text } from '../ui';
import { Anchored, Frame, LTR, ltrStyle, useLabelWidth } from './Frame';
import { MarkTargets } from './Marks';

export interface ForecastMarks {
  today: string;
  earliest: string;
  likely: string | null;
  latest: string | null;
  contract: { date: string; source: string | null } | null;
}

const HEIGHT: Record<Drawing, number> = { phone: 96, tablet: 120, desktop: 140 };

function Drawn({ marks, width, drawing, dir, onLikely, onContract }: { marks: ForecastMarks; width: number; drawing: Drawing; dir: Dir; onLikely?: () => void; onContract?: () => void }) {
  const t = useTheme();
  const labelWidth = useLabelWidth();
  const words = forecastChartWords(t.locale, marks);
  const thickness = SIZES.mainBar[drawing];
  const cap = t.text('caption').lineHeight;
  const room = (s: string | null) => (s ? labelWidth(s, 'caption') + MARK.labelGap : undefined);
  // ISO dates compare as text. Past the contract date the likely date's label carries the warning beneath it, so it needs the wider of the two.
  const missWidth = marks.likely && marks.contract && marks.likely > marks.contract.date ? labelWidth(words.miss, 'caption') : 0;
  const layout = layoutFinishForecast({
    today: marks.today,
    earliest: marks.earliest,
    likely: marks.likely,
    latest: marks.latest,
    contract: marks.contract?.date ?? null,
    width,
    dir,
    labelWidths: {
      today: room(words.today),
      contract: room(words.contract),
      likely: words.likely ? Math.max(room(words.likely)!, missWidth + MARK.labelGap) : undefined,
      earliest: room(words.earliest),
    },
    monthWidth: (day) => labelWidth(formatDate(t.locale, isoOfDay(day), 'month'), 'caption'),
  });
  const missing = layout.state === 'after';
  const topBand = layout.topRows * (cap + MARK.labelGap);
  const axisY = topBand + MARK.labelLine + thickness / 2;
  const below = axisY + thickness / 2 + MARK.labelLine;
  const rowHeight = (missing ? 2 : 1) * cap + MARK.labelGap;
  const ticksY = below + layout.bottomRows * rowHeight;
  const height = Math.max(HEIGHT[drawing], ticksY + cap);
  const topY = (row: number) => row * (cap + MARK.labelGap);
  const belowY = (row: number) => below + row * rowHeight;
  const lineTop = (label: PlacedLabel | null) => (label ? topY(label.row) + cap : 0);
  const lineEnd = axisY + thickness / 2 + MARK.labelGap;
  const dot = MARK.labelGap + 1;
  // Each month's name beside its gridline, on the side time runs toward, in the box the layout gave it.
  const months = layout.ticks.flatMap((tick) => (tick.label ? [{ day: tick.day, name: formatDate(t.locale, isoOfDay(tick.day), 'month'), ...tick.label }] : []));
  return (
    <View {...LTR} style={[ltrStyle, { width, height }]}>
      <Svg width={width} height={height} style={{ position: 'absolute', top: 0, start: 0 }}>
        {layout.ticks.map((tick) => (
          <Line key={tick.day} x1={tick.x} x2={tick.x} y1={topBand} y2={ticksY} stroke={t.c.line} strokeWidth={STROKE.grid} />
        ))}
        <Line x1={0} x2={width} y1={axisY} y2={axisY} stroke={t.c.line} strokeWidth={STROKE.baseline} />
        {layout.band ? <Rect x={layout.band.x} y={axisY - thickness / 2} width={Math.max(layout.band.width, 1)} height={thickness} fill={t.c.fill} stroke={t.c.inkMuted} strokeWidth={1} /> : null}
        {layout.band && layout.past ? (
          <Rect
            x={layout.past.x}
            y={axisY - thickness / 2}
            width={layout.past.width}
            height={thickness}
            fill={layout.past.red ? t.c.red : t.c.amber}
            stroke={layout.past.red ? t.c.red : t.c.amberEdge}
            strokeWidth={1}
          />
        ) : null}
        {layout.contract ? <Line x1={layout.contract.x} x2={layout.contract.x} y1={lineTop(layout.contract.label)} y2={lineEnd} stroke={t.c.inkMuted} strokeWidth={STROKE.reference} /> : null}
        <Line x1={layout.today.x} x2={layout.today.x} y1={lineTop(layout.today.label)} y2={lineEnd} stroke={t.c.link} strokeWidth={STROKE.today} />
        {layout.likely ? (
          <Circle cx={layout.likely.x} cy={axisY} r={dot} fill={missing ? t.c.red : t.c.ink} stroke={t.c.card} strokeWidth={1.5} />
        ) : (
          <Circle cx={layout.earliest.x} cy={axisY} r={MARK.labelGap} fill={t.c.card} stroke={t.c.inkMuted} strokeWidth={1.5} />
        )}
      </Svg>
      {layout.today.label ? (
        <Anchored box={layout.today.label} top={topY(layout.today.label.row)} width={width} dir={dir}>
          <Text variant="caption" tone="link">
            {words.today}
          </Text>
        </Anchored>
      ) : null}
      {layout.contract?.label && words.contract ? (
        <Anchored box={layout.contract.label} top={topY(layout.contract.label.row)} width={width} dir={dir}>
          <Text variant="caption" tone="muted" tabular>
            {words.contract}
          </Text>
        </Anchored>
      ) : null}
      {layout.likely?.label && words.likely ? (
        <Anchored box={layout.likely.label} top={belowY(layout.likely.label.row)} width={width} dir={dir}>
          <Text variant="caption" weight="600" tone={missing ? 'danger' : 'primary'} tabular>
            {words.likely}
          </Text>
          {missing ? (
            <Text variant="caption" tone="danger">
              {words.miss}
            </Text>
          ) : null}
        </Anchored>
      ) : null}
      {layout.earliest.label ? (
        <Anchored box={layout.earliest.label} top={belowY(layout.earliest.label.row)} width={width} dir={dir}>
          <Text variant="caption" tone="muted" tabular>
            {words.earliest}
          </Text>
        </Anchored>
      ) : null}
      {months.map((m) => (
        <Anchored key={m.day} box={m} top={ticksY} width={width} dir={dir}>
          <Text variant="caption" tone="muted">
            {m.name}
          </Text>
        </Anchored>
      ))}
      <MarkTargets
        marks={[
          ...(onContract && layout.contract && words.contract ? [{ key: 'contract', label: words.contract, x: layout.contract.x - 2, y: topBand, width: 4, height: lineEnd - topBand, onPress: onContract }] : []),
          ...(onLikely
            ? [{ key: 'likely', label: words.likely ?? words.earliest, x: (layout.likely ?? layout.earliest).x - dot, y: axisY - dot, width: dot * 2, height: dot * 2, onPress: onLikely }]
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
