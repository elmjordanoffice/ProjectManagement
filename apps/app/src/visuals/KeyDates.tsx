/**
 * The time machine's key date against the contract date (docs/foresight.md sections 6.3 and 6.6),
 * drawn as the finish forecast draws it (docs/design-system.md section 14.4) from the one layout
 * (layoutKeyDates): one row per option, the plan as it is first, on one time axis with today in the
 * link blue and the contract date as a 1.5 line in muted ink through every row, labelled with its
 * date and clause as the forecast card labels it. Each row names its option and its two dates in
 * words, the date past the contract date in red with "After the contract date" beside it, so colour
 * is never the only signal; under the words, the band from the date if the rest goes to plan to the
 * date at the pace so far, its part past the contract date amber, red with the dot when the dot is
 * past it, and a hollow dot alone when the pace gives no date yet. Months are named under the rows.
 */
import { Fragment } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Rect } from 'react-native-svg';
import { forecastChartWords, formatDate, intlTag } from '@almodeer/i18n';
import { isoOfDay, layoutKeyDates, MARK, SIZES, STROKE, type Dir, type Drawing } from '@almodeer/charts';
import { space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Card, Text } from '../ui';
import { Anchored, Frame, LabelAt, LTR, ltrStyle, useLabelWidth } from './Frame';

export interface KeyDateRow {
  id: string;
  /** The option's name: "The plan as it is", "This scenario", or a scenario's own name. */
  name: string;
  /** If the rest goes to plan. */
  earliest: string;
  /** At the pace so far; null when it gives no date yet. */
  likely: string | null;
}

export interface KeyDateWords {
  /** "If the rest goes to plan: {date}". */
  earliest: (date: string) => string;
  likely: (date: string) => string;
  noLikely: string;
  miss: string;
}

/** A line of the row's dates in words: each date in its label, the date alone red where it is past the contract date. */
function DatesLine({ row, contract, words }: { row: KeyDateRow; contract: string | null; words: KeyDateWords }) {
  const t = useTheme();
  const late = (iso: string | null) => !!contract && !!iso && iso > contract;
  // The label's words on either side of the date, as its template places them.
  const split = (label: (date: string) => string, iso: string) => {
    const [before, after] = label('\u0000').split('\u0000') as [string, string?];
    return { before, date: formatDate(t.locale, iso, 'medium').replace(/ /g, '\u00a0'), after: after ?? '', late: late(iso) };
  };
  const parts = [split(words.earliest, row.earliest), ...(row.likely ? [split(words.likely, row.likely)] : [])];
  const anyLate = parts.some((p) => p.late);
  return (
    <Text variant="caption" tone="muted" tabular>
      {parts.map((p, i) => (
        <Fragment key={i}>
          {i > 0 ? ' · ' : ''}
          {p.before}
          <Text variant="caption" tone={p.late ? 'danger' : 'muted'} weight={p.late ? '600' : '500'} tabular>
            {p.date}
          </Text>
          {p.after}
        </Fragment>
      ))}
      {row.likely ? null : ` · ${words.noLikely}`}
      {anyLate ? (
        <Text variant="caption" tone="danger" weight="500">
          {` · ${words.miss}`}
        </Text>
      ) : null}
    </Text>
  );
}

function Drawn({ rows, today, contract, words, width, drawing, dir }: { rows: readonly KeyDateRow[]; today: string; contract: { date: string; source: string | null } | null; words: KeyDateWords; width: number; drawing: Drawing; dir: Dir }) {
  const t = useTheme();
  const labelWidth = useLabelWidth();
  const chart = forecastChartWords(t.locale, { earliest: rows[0]?.earliest ?? today, likely: null, contract });
  const thickness = SIZES.mainBar[drawing];
  const cap = t.text('caption').lineHeight;
  const years = new Set([today, ...rows.flatMap((r) => [r.earliest, r.likely ?? r.earliest])].map((d) => d.slice(0, 4))).size > 1;
  const yearOf = new Intl.NumberFormat(intlTag(t.locale), { useGrouping: false });
  const monthName = (day: number) => {
    const iso = isoOfDay(day);
    const name = formatDate(t.locale, iso, 'month');
    return years && iso.slice(5, 7) === '01' ? `${name} ${yearOf.format(Number(iso.slice(0, 4)))}` : name;
  };
  const layout = layoutKeyDates({
    rows,
    today,
    contract: contract?.date ?? null,
    width,
    dir,
    labelWidths: { today: labelWidth(chart.today, 'caption') + MARK.labelGap, contract: chart.contract ? labelWidth(chart.contract, 'caption') + MARK.labelGap : undefined },
    monthWidth: (day) => labelWidth(monthName(day), 'caption'),
  });
  const topHeight = layout.topRows * (cap + MARK.labelGap);
  const track = thickness + MARK.labelLine * 2;
  const dot = MARK.labelGap + 1;
  const lines = (height: number, from = 0) => (
    <>
      {layout.ticks.map((tick) => (
        <Line key={tick.day} x1={tick.x} x2={tick.x} y1={from} y2={height} stroke={t.c.line} strokeWidth={STROKE.grid} />
      ))}
      {layout.contract ? <Line x1={layout.contract.x} x2={layout.contract.x} y1={from} y2={height} stroke={t.c.inkMuted} strokeWidth={STROKE.reference} /> : null}
      <Line x1={layout.today.x} x2={layout.today.x} y1={from} y2={height} stroke={t.c.link} strokeWidth={STROKE.today} />
    </>
  );
  const months = layout.ticks.flatMap((tick) => (tick.label ? [{ day: tick.day, name: monthName(tick.day), ...tick.label }] : []));
  return (
    <View style={{ gap: space[1] }}>
      {/* Today and the contract date, named above the rows. */}
      <View {...LTR} style={[ltrStyle, { width, height: topHeight + MARK.labelGap }]}>
        <Svg width={width} height={topHeight + MARK.labelGap} style={{ position: 'absolute', top: 0, start: 0 }}>
          {layout.contract?.label ? <Line x1={layout.contract.x} x2={layout.contract.x} y1={layout.contract.label.row * (cap + MARK.labelGap) + cap} y2={topHeight + MARK.labelGap} stroke={t.c.inkMuted} strokeWidth={STROKE.reference} /> : null}
          {layout.today.label ? <Line x1={layout.today.x} x2={layout.today.x} y1={layout.today.label.row * (cap + MARK.labelGap) + cap} y2={topHeight + MARK.labelGap} stroke={t.c.link} strokeWidth={STROKE.today} /> : null}
        </Svg>
        {layout.today.label ? (
          <LabelAt box={layout.today.label} top={layout.today.label.row * (cap + MARK.labelGap)} width={width}>
            <Text variant="caption" tone="link">
              {chart.today}
            </Text>
          </LabelAt>
        ) : null}
        {layout.contract?.label && chart.contract ? (
          <LabelAt box={layout.contract.label} top={layout.contract.label.row * (cap + MARK.labelGap)} width={width}>
            <Text variant="caption" tone="muted" tabular>
              {chart.contract}
            </Text>
          </LabelAt>
        ) : null}
      </View>
      {rows.map((row, i) => {
        const placed = layout.rows[i]!;
        const red = placed.state === 'after';
        return (
          <View key={row.id} style={{ gap: 2 }} testID="key-date-row">
            <Text variant="footnote" weight="600" autoDirection>
              {row.name}
            </Text>
            <DatesLine row={row} contract={contract?.date ?? null} words={words} />
            <View {...LTR} style={[ltrStyle, { width, height: track }]}>
              <Svg width={width} height={track}>
                {lines(track)}
                <Line x1={0} x2={width} y1={track / 2} y2={track / 2} stroke={t.c.line} strokeWidth={STROKE.baseline} />
                {placed.band ? <Rect x={placed.band.x} y={track / 2 - thickness / 2} width={Math.max(placed.band.width, 1)} height={thickness} fill={t.c.fill} stroke={t.c.inkMuted} strokeWidth={1} /> : null}
                {placed.past ? (
                  <Rect
                    x={placed.past.x}
                    y={track / 2 - thickness / 2}
                    width={placed.past.width}
                    height={thickness}
                    fill={placed.past.red ? t.c.red : t.c.amber}
                    stroke={placed.past.red ? t.c.red : t.c.amberEdge}
                    strokeWidth={1}
                  />
                ) : null}
                {placed.likely !== null ? (
                  <Circle cx={placed.likely} cy={track / 2} r={dot} fill={red ? t.c.red : t.c.ink} stroke={t.c.card} strokeWidth={1.5} />
                ) : (
                  <Circle cx={placed.earliest} cy={track / 2} r={MARK.labelGap} fill={t.c.card} stroke={red ? t.c.red : t.c.inkMuted} strokeWidth={1.5} />
                )}
              </Svg>
            </View>
          </View>
        );
      })}
      {/* The months, under the rows. */}
      <View {...LTR} style={[ltrStyle, { width, height: cap + MARK.labelGap }]}>
        {months.map((m) => (
          <Anchored key={m.day} box={m} top={0} width={width} dir={dir}>
            <Text variant="caption" tone="muted">
              {m.name}
            </Text>
          </Anchored>
        ))}
      </View>
    </View>
  );
}

/**
 * The key date of each option drawn for the width it is given. `title` states what it shows and
 * `summary` the sentence it illustrates; both are its accessible name, and every figure it draws is
 * also in the words beside each row.
 */
export function KeyDates({ rows, today, contract, words, title, summary }: { rows: readonly KeyDateRow[]; today: string; contract: { date: string; source: string | null } | null; words: KeyDateWords; title: string; summary: string }) {
  // A visual sits on a solid card (docs/design-system.md section 14.2).
  return (
    <Card padding={space[5]}>
      <View testID="key-dates">
        <Frame name={`${title}. ${summary}`}>{(f) => <Drawn rows={rows} today={today} contract={contract} words={words} width={f.width} drawing={f.drawing} dir={f.dir} />}</Frame>
      </View>
    </Card>
  );
}
