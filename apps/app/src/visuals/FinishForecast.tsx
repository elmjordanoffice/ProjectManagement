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
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import { forecastChartWords, formatDate, intlTag } from '@almodeer/i18n';
import { isoOfDay, layoutFinishForecast, likelyRadius, MARK, SIZES, STROKE, trackX, type Dir, type Drawing, type PlacedLabel } from '@almodeer/charts';
import { useTheme } from '../theme/ThemeProvider';
import { Text } from '../ui';
import { Anchored, Frame, LabelAt, LTR, ltrStyle, useLabelWidth } from './Frame';
import { MarkTargets } from './Marks';

export interface ForecastMarks {
  today: string;
  earliest: string;
  likely: string | null;
  latest: string | null;
  contract: { date: string; source: string | null } | null;
}

/**
 * The forecast's chances on the timeline (docs/foresight.md section 5.2): one small dot per four-week
 * stretch at the date it gives, stacked where dates meet, each opening the stretches; a stretch beyond
 * five times the plan is an arrow at the axis end labelled with its date. The dots are named by their
 * count ("8 stretches") beside the first of them, and the band's far end by the slowest stretch's date
 * ("Slowest · 8 Feb 2029"). On a phone the dots are a row of short ticks, at most 12, with a count of the
 * rest. Dots closer than a fingertip share one tap area, of at least 44 by 44.
 */
export interface ForecastSpread {
  stretches: { finish: string; beyond: boolean; label: string }[];
  beyondLabel: string | null;
  more: (n: number) => string;
  /** "8 stretches": what the dots are. */
  count: string;
  /** "Slowest · 8 Feb 2029", at the band's far end; null when the slowest is beyond five times the plan. */
  slowest: string | null;
  onStretch?: (index: number) => void;
}

const PHONE_DOTS = 12;
const TARGET = 44;

const HEIGHT: Record<Drawing, number> = { phone: 96, tablet: 120, desktop: 140 };

/**
 * The tap areas over the stretches' dots, in reading order: dots closer than `size` share one area, so
 * no two areas overlap and each is at least `size` across, named by every stretch it holds. `start` is
 * the area's physical left edge.
 */
export function stretchTargets(dots: readonly { x: number; index: number; label: string }[], size: number, dir: Dir): { first: number; start: number; width: number; labels: string[] }[] {
  const byX = [...dots].sort((a, b) => a.x - b.x);
  const groups: { from: number; to: number; first: number; labels: string[] }[] = [];
  for (const d of byX) {
    const last = groups.at(-1);
    if (last && d.x - last.to < size) {
      last.to = d.x;
      last.first = Math.min(last.first, d.index);
      last.labels.push(d.label);
    } else groups.push({ from: d.x, to: d.x, first: d.index, labels: [d.label] });
  }
  const areas = groups.map((g) => ({ first: g.first, start: g.from - size / 2, width: g.to - g.from + size, labels: g.labels }));
  return dir === 'rtl' ? areas.reverse() : areas;
}

function Drawn({ marks, spread, width, drawing, dir, onLikely, onContract }: { marks: ForecastMarks; spread?: ForecastSpread; width: number; drawing: Drawing; dir: Dir; onLikely?: () => void; onContract?: () => void }) {
  const t = useTheme();
  const labelWidth = useLabelWidth();
  const words = forecastChartWords(t.locale, marks);
  const thickness = SIZES.mainBar[drawing];
  const cap = t.text('caption').lineHeight;
  const room = (s: string | null) => (s ? labelWidth(s, 'caption') + MARK.labelGap : undefined);
  // ISO dates compare as text. Past the contract date the likely date's label carries the warning beneath it, so it needs the wider of the two.
  // With the stretches, the axis can run past a year: the layout then names the year at each January and at both ends, so a month never reads twice.
  const yearOf = new Intl.NumberFormat(intlTag(t.locale), { useGrouping: false });
  const monthName = (day: number, year: boolean) => {
    const iso = isoOfDay(day);
    const name = formatDate(t.locale, iso, 'month');
    return year ? `${name} ${yearOf.format(Number(iso.slice(0, 4)))}` : name;
  };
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
      slowest: room(spread?.slowest ?? null),
    },
    monthWidth: (day, year) => labelWidth(monthName(day, year), 'caption'),
  });
  const missing = layout.state === 'after';
  // The stretches' dots, under the band: those drawn, stacked where their dates meet.
  const shown = (spread?.stretches ?? []).map((st, index) => ({ ...st, index })).slice(0, drawing === 'phone' ? PHONE_DOTS : undefined);
  const hidden = (spread?.stretches.length ?? 0) - shown.length;
  const stack = new Map<string, number>();
  const dots = shown
    .filter((st) => !st.beyond)
    .map((st) => {
      const level = stack.get(st.finish) ?? 0;
      stack.set(st.finish, level + 1);
      return { ...st, x: trackX({ width, dir, from: layout.from, to: layout.to, inset: layout.inset }, st.finish), level, past: !!marks.contract && st.finish > marks.contract.date };
    });
  const beyondDrawn = shown.some((st) => st.beyond);
  const dotRows = dots.length > 0 || beyondDrawn ? Math.max(1, ...dots.map((d) => d.level + 1)) : 0;
  const topBand = layout.topRows * (cap + MARK.labelGap);
  const axisY = topBand + MARK.labelLine + thickness / 2;
  const below = axisY + thickness / 2 + MARK.labelLine;
  // A row below the axis holds a date's label and, under the likely date past the contract date, its warning.
  const rowHeight = (missing ? 2 : 1) * cap + MARK.labelGap;
  const spreadY = below + layout.bottomRows * rowHeight;
  const ticks = drawing === 'phone';
  const DOT_STEP = ticks ? 10 : 8;
  // "8 stretches" sits beside the first dot, on the side time comes from, where it fits; else on the line under the dots.
  const countWidth = spread && dotRows > 0 ? labelWidth(hidden > 0 ? `${spread.count} · ${spread.more(hidden)}` : spread.count, 'caption') + MARK.labelGap : 0;
  const firstX = dots.length > 0 ? (dir === 'rtl' ? Math.max(...dots.map((d) => d.x)) : Math.min(...dots.map((d) => d.x))) : null;
  const countInline = firstX !== null && (dir === 'rtl' ? width - firstX : firstX) - 8 >= countWidth + MARK.labelGap;
  const underDots = beyondDrawn || (dotRows > 0 && !countInline);
  const spreadHeight = dotRows > 0 ? dotRows * DOT_STEP + (underDots ? cap + MARK.labelGap : 0) + MARK.labelGap : 0;
  const ticksY = spreadY + spreadHeight;
  const height = Math.max(HEIGHT[drawing], ticksY + cap);
  const topY = (row: number) => row * (cap + MARK.labelGap);
  const belowY = (row: number) => below + row * rowHeight;
  const lineTop = (label: PlacedLabel | null) => (label ? topY(label.row) + cap : 0);
  const lineEnd = axisY + thickness / 2 + MARK.labelGap;
  const likely = likelyRadius(thickness);
  // Each month's name beside its gridline, on the side time runs toward, in the box the layout gave it; with its year at each January and the ends.
  const months = layout.ticks.flatMap((tick) => (tick.label ? [{ day: tick.day, name: monthName(tick.day, !!tick.year), ...tick.label }] : []));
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
        {dots.map((d) => {
          const fill = d.past ? (missing ? t.c.red : t.c.amber) : t.c.inkMuted;
          const y = spreadY + d.level * DOT_STEP;
          // On a phone each stretch is a short tick; wider, a small dot.
          return ticks ? (
            <Line key={d.index} x1={d.x} x2={d.x} y1={y + 1} y2={y + DOT_STEP - 1} stroke={fill} strokeWidth={2} strokeLinecap="round" />
          ) : (
            <Circle key={d.index} cx={d.x} cy={y + DOT_STEP / 2} r={3} fill={fill} stroke={t.c.card} strokeWidth={1} />
          );
        })}
        {beyondDrawn ? (
          <Path
            d={dir === 'rtl' ? `M ${layout.inset} ${spreadY + DOT_STEP / 2} l 8 -4 l 0 8 z` : `M ${width - layout.inset} ${spreadY + DOT_STEP / 2} l -8 -4 l 0 8 z`}
            fill={missing ? t.c.red : t.c.amber}
          />
        ) : null}
        {layout.likely ? (
          // One mark for the likely date: wider than the band, so it reads the same inside a band of its own colour as at its end.
          <Circle cx={layout.likely.x} cy={axisY} r={likely} fill={missing ? t.c.red : t.c.ink} stroke={t.c.card} strokeWidth={2} />
        ) : (
          <Circle cx={layout.earliest.x} cy={axisY} r={MARK.labelGap} fill={t.c.card} stroke={t.c.inkMuted} strokeWidth={1.5} />
        )}
      </Svg>
      {layout.today.label ? (
        <LabelAt box={layout.today.label} top={topY(layout.today.label.row)} width={width}>
          <Text variant="caption" tone="link">
            {words.today}
          </Text>
        </LabelAt>
      ) : null}
      {layout.contract?.label && words.contract ? (
        <LabelAt box={layout.contract.label} top={topY(layout.contract.label.row)} width={width}>
          <Text variant="caption" tone="muted" tabular>
            {words.contract}
          </Text>
        </LabelAt>
      ) : null}
      {layout.likely?.label && words.likely ? (
        <LabelAt box={layout.likely.label} top={belowY(layout.likely.label.row)} width={width}>
          <Text variant="caption" weight="600" tone={missing ? 'danger' : 'primary'} tabular>
            {words.likely}
          </Text>
          {missing ? (
            <Text variant="caption" tone="danger">
              {words.miss}
            </Text>
          ) : null}
        </LabelAt>
      ) : null}
      {layout.earliest.label ? (
        <LabelAt box={layout.earliest.label} top={belowY(layout.earliest.label.row)} width={width}>
          <Text variant="caption" tone="muted" tabular>
            {words.earliest}
          </Text>
        </LabelAt>
      ) : null}
      {layout.slowest?.label && spread?.slowest ? (
        <LabelAt box={layout.slowest.label} top={belowY(layout.slowest.label.row)} width={width}>
          <Text variant="caption" weight="600" tone={missing ? 'danger' : 'primary'} tabular>
            {spread.slowest}
          </Text>
        </LabelAt>
      ) : null}
      {beyondDrawn && spread?.beyondLabel ? (
        <View style={{ position: 'absolute', top: spreadY + dotRows * DOT_STEP + MARK.labelGap, [dir === 'rtl' ? 'left' : 'right']: 0 }}>
          <Text variant="caption" tone="muted" tabular>
            {spread.beyondLabel}
          </Text>
        </View>
      ) : null}
      {spread && dotRows > 0 ? (
        <View
          style={
            // The drawing is laid out left to right in both languages (ltrStyle), so its start is its left edge.
            countInline && firstX !== null
              ? dir === 'rtl'
                ? { position: 'absolute', top: spreadY + DOT_STEP / 2 - cap / 2, start: firstX + 8 }
                : { position: 'absolute', top: spreadY + DOT_STEP / 2 - cap / 2, end: width - firstX + 8 }
              : { position: 'absolute', top: spreadY + dotRows * DOT_STEP + MARK.labelGap, [dir === 'rtl' ? 'right' : 'left']: 0 }
          }
        >
          <Text variant="caption" tone="muted" testID="forecast-stretch-count">
            {hidden > 0 ? `${spread.count} · ${spread.more(hidden)}` : spread.count}
          </Text>
        </View>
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
          ...(spread?.onStretch
            ? stretchTargets(dots, TARGET, dir).map((g) => ({
                key: `stretch-${g.first}`,
                label: g.labels.join('; '),
                x: g.start,
                y: spreadY + (dotRows * DOT_STEP) / 2 - TARGET / 2,
                width: g.width,
                height: TARGET,
                onPress: () => spread.onStretch!(g.first),
              }))
            : []),
          ...(onLikely
            ? [{ key: 'likely', label: words.likely ?? words.earliest, x: (layout.likely ?? layout.earliest).x - likely, y: axisY - likely, width: likely * 2, height: likely * 2, onPress: onLikely }]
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
export function FinishForecast({
  marks,
  spread,
  title,
  summary,
  onLikely,
  onContract,
}: {
  marks: ForecastMarks;
  spread?: ForecastSpread;
  title: string;
  summary: string;
  onLikely?: () => void;
  onContract?: () => void;
}) {
  return (
    <Frame name={`${title} ${summary}`} group={!!(onLikely || onContract || spread?.onStretch)}>
      {(f) => <Drawn marks={marks} spread={spread} width={f.width} drawing={f.drawing} dir={f.dir} onLikely={onLikely} onContract={onContract} />}
    </Frame>
  );
}
