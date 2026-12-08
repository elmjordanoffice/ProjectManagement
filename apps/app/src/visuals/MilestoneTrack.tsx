/**
 * The milestone track (docs/design-system.md section 14.4, the timeline's milestones): done
 * milestones, the one now and those upcoming on one time axis with today and the contract date.
 * Across on tablet and desktop, with labels in up to four rows so none overlaps, a long name wrapping
 * onto a second line rather than being cut; down on a phone, one row per milestone, its name on up to
 * two lines, with today as a line between rows and no word below the phone's 13 points. The marker of
 * the milestone now slides along the track to its place, and today's line from the day the person
 * last looked.
 */
import { Fragment, useId } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedProps, type SharedValue } from 'react-native-reanimated';
import Svg, { Line, Polygon } from 'react-native-svg';
import { formatDate, interpolate } from '@almodeer/i18n';
import {
  dayNumber,
  isoOfDay,
  layoutMilestoneList,
  layoutMilestoneTrack,
  MARK,
  milestoneLabelRoom,
  rowHeight,
  STROKE,
  type Dir,
  type MilestoneMark,
  type MilestoneRow,
  type MilestoneState,
  trackX,
} from '@almodeer/charts';
import { space } from '@almodeer/tokens';
import { useTheme, type Theme } from '../theme/ThemeProvider';
import { Description, Press, Text, domProps } from '../ui';
import { Frame, LTR, ltrStyle, Place, useLabelWidth } from './Frame';
import { MarkTargets, useRoving } from './Marks';
import { milestoneName, milestoneSummary } from './names';
import { CrossFade, useMarkValues } from './useMarkMotion';

const AnimatedPolygon = Animated.createAnimatedComponent(Polygon);
const AnimatedLine = Animated.createAnimatedComponent(Line);

/** Half the diagonal of a 13 px square turned 45 degrees. */
const HALF = (MARK.diamond * Math.SQRT2) / 2;
/** Room for a month's name beside its gridline. */
const MONTH_WIDTH = 44;


export interface TrackMilestone {
  id: string;
  name: string;
  /** ISO dates: the planned date, and the agreed one when it has its own deadline. */
  date: string;
  due?: string | null;
  done: boolean;
  /** Past its date or its deadline. */
  late?: boolean;
  /** The key date, named at every size. */
  key?: boolean;
}

function diamond(x: number, y: number, h: number): string {
  'worklet';
  return `${x},${y - h} ${x + h},${y} ${x},${y + h} ${x - h},${y}`;
}

/** "Contract date · 31 Aug 2027 · clause 4.4". */
function contractWords(t: Theme, date: string, clause?: string | null): string {
  const v = t.m.visuals.milestones;
  const when = formatDate(t.locale, date, 'medium');
  return clause ? interpolate(v.contractClause, { date: when, clause }) : interpolate(v.contract, { date: when });
}

function diamondLook(t: Theme, state: MilestoneState, late: boolean): { fill: string; stroke?: string } {
  if (late && state !== 'done') return { fill: t.c.red };
  if (state === 'upcoming') return { fill: t.c.card, stroke: t.c.inkMuted };
  return { fill: t.c.ink };
}

/** The outline round the milestone now, which slides along the track when it changes. */
function NowMarker({ values, y }: { values: SharedValue<number[]>; y: number }) {
  const t = useTheme();
  const props = useAnimatedProps(() => ({ points: diamond(values.value[0] ?? 0, y, HALF + 4) }));
  return <AnimatedPolygon fill="none" stroke={t.c.link} strokeWidth={STROKE.selected} animatedProps={props} />;
}

function TodayLine({ values, y1, y2 }: { values: SharedValue<number[]>; y1: number; y2: number }) {
  const t = useTheme();
  const props = useAnimatedProps(() => ({ x1: values.value[0] ?? 0, x2: values.value[0] ?? 0 }));
  return <AnimatedLine y1={y1} y2={y2} stroke={t.c.link} strokeWidth={STROKE.today} animatedProps={props} />;
}

function Across({
  milestones,
  today,
  contractDate,
  contractClause,
  lastSeenOn,
  width,
  dir,
  onMilestonePress,
}: {
  milestones: readonly TrackMilestone[];
  today: string;
  contractDate?: string | null;
  contractClause?: string | null;
  lastSeenOn?: string | null;
  width: number;
  dir: Dir;
  onMilestonePress?: (id: string) => void;
}) {
  const t = useTheme();
  const labelWidth = useLabelWidth();
  const date = (iso: string) => formatDate(t.locale, iso, 'short');
  const contractText = contractDate ? contractWords(t, contractDate, contractClause) : '';
  const dateText = (m: Pick<TrackMilestone, 'date' | 'done' | 'late'>) => (m.late && !m.done ? interpolate(t.m.visuals.withWord, { text: date(m.date), word: t.m.visuals.late }) : date(m.date));
  const rooms = new Map(milestones.map((m) => [m.id, milestoneLabelRoom(labelWidth(m.name, 'caption'), labelWidth(dateText(m), 'caption'))]));
  const layout = layoutMilestoneTrack({
    milestones: milestones.map((m) => ({
      id: m.id,
      date: m.date,
      done: m.done,
      late: m.late,
      key: m.key,
      labelWidth: rooms.get(m.id)!.width,
    })),
    today,
    contractDate,
    width,
    dir,
    todayLabelWidth: labelWidth(t.m.visuals.today, 'caption'),
    contractLabelWidth: labelWidth(contractText, 'caption'),
  });
  // Today's line slides from the day the person last looked, placed on the same axis.
  const seenX = lastSeenOn && layout.today ? trackX(layout, lastSeenOn) : null;
  const now = layout.marks.find((m) => m.state === 'now');
  const nowValues = useMarkValues([now?.x ?? 0]);
  const todayValues = useMarkValues([layout.today?.x ?? 0], seenX == null ? null : [seenX]);
  const cap = t.text('caption').lineHeight;
  const topBand = layout.topRows * (cap + MARK.labelGap);
  const markY = topBand + HALF + space[2];
  // Each row of labels is as tall as its tallest: a name on one or two lines, then the date.
  const linesIn = Array.from({ length: layout.rows }, (_, row) =>
    Math.max(1, ...layout.marks.filter((m) => m.label?.row === row).map((m) => rooms.get(m.id)!.lines)),
  );
  const rowTop = (row: number) => markY + HALF + MARK.labelGap + linesIn.slice(0, row).reduce((y, lines) => y + (lines + 1) * cap + MARK.labelLine, 0);
  const labelsBottom = layout.rows > 0 ? rowTop(layout.rows - 1) + (linesIn[layout.rows - 1]! + 1) * cap : markY + HALF;
  const height = labelsBottom + MARK.labelLine + cap;
  const byId = new Map(milestones.map((m) => [m.id, m]));
  const topLabelY = (row: number) => row * (cap + MARK.labelGap);
  return (
    <View {...LTR} style={[ltrStyle, { width, height }]}>
      <CrossFade id={`${layout.marks.map((m) => `${m.id}:${m.x}:${m.state}`).join('|')}/${layout.today?.x}`}>
        <View style={{ width, height }}>
          <Svg width={width} height={height} style={{ position: 'absolute' }}>
            {layout.ticks.map((tick) => (
              <Line key={tick.day} x1={tick.x} x2={tick.x} y1={topBand} y2={height - cap} stroke={t.c.line} strokeWidth={STROKE.grid} />
            ))}
            <Line x1={0} x2={width} y1={markY} y2={markY} stroke={t.c.line} strokeWidth={STROKE.baseline} />
            {layout.contract ? (
              <Line x1={layout.contract.x} x2={layout.contract.x} y1={layout.contract.label ? topLabelY(layout.contract.label.row) + cap : 0} y2={markY} stroke={t.c.inkMuted} strokeWidth={STROKE.reference} />
            ) : null}
            {layout.today ? <TodayLine values={todayValues} y1={layout.today.label ? topLabelY(layout.today.label.row) + cap : 0} y2={markY + HALF} /> : null}
            {layout.marks.map((m) => {
              const look = diamondLook(t, m.state, m.late);
              return <Polygon key={m.id} points={diamond(m.x, markY, HALF)} fill={look.fill} stroke={look.stroke} strokeWidth={look.stroke ? STROKE.reference : 0} />;
            })}
            {now ? <NowMarker values={nowValues} y={markY} /> : null}
          </Svg>
          {layout.today?.label ? (
            <Place style={{ start: layout.today.label.x, top: topLabelY(layout.today.label.row) }}>
              <Text variant="caption" tone="link">
                {t.m.visuals.today}
              </Text>
            </Place>
          ) : null}
          {layout.contract?.label ? (
            <Place style={{ start: layout.contract.label.x, top: topLabelY(layout.contract.label.row) }}>
              <Text variant="caption" tone="muted" style={{ backgroundColor: t.c.card }}>
                {contractText}
              </Text>
            </Place>
          ) : null}
          {layout.marks.map((m: MilestoneMark) => {
            const source = byId.get(m.id)!;
            if (!m.label) return null;
            const late = m.late && m.state !== 'done';
            return (
              // A label that crosses the today or contract line has the card's colour behind it.
              <View key={m.id} style={{ position: 'absolute', start: m.label.x, top: rowTop(m.label.row), width: m.label.width + MARK.labelGap, backgroundColor: t.c.card }}>
                <Text variant="caption" weight={m.key ? '600' : '500'} autoDirection numberOfLines={rooms.get(m.id)!.lines}>
                  {source.name}
                </Text>
                <Text variant="caption" tone={late ? 'danger' : 'muted'} tabular numberOfLines={1}>
                  {dateText({ date: m.date, done: m.state === 'done', late })}
                </Text>
              </View>
            );
          })}
          {layout.ticks.map((tick) => (
            <Place key={tick.day} style={{ start: dir === 'rtl' ? tick.x - MARK.labelGap - MONTH_WIDTH : tick.x + MARK.labelGap, width: MONTH_WIDTH, top: height - cap }}>
              <Text variant="caption" tone="muted" style={{ textAlign: dir === 'rtl' ? 'right' : 'left' }}>
                {formatDate(t.locale, isoOfDay(tick.day), 'month')}
              </Text>
            </Place>
          ))}
        </View>
      </CrossFade>
      {onMilestonePress ? (
        <MarkTargets
          marks={layout.marks.map((m) => {
            const source = byId.get(m.id)!;
            return {
              key: m.id,
              label: milestoneName({ m: t.m, locale: t.locale }, { name: source.name, date: formatDate(t.locale, m.date, 'medium'), state: m.state, late: m.late }),
              x: m.x - HALF,
              y: markY - HALF,
              width: HALF * 2,
              height: HALF * 2,
              onPress: () => onMilestonePress(m.id),
            };
          })}
        />
      ) : null}
    </View>
  );
}

function Down({
  milestones,
  today,
  contractDate,
  contractClause,
  onMilestonePress,
}: {
  milestones: readonly TrackMilestone[];
  today: string;
  contractDate?: string | null;
  contractClause?: string | null;
  onMilestonePress?: (id: string) => void;
}) {
  const t = useTheme();
  const describedBy = useId();
  const row = rowHeight(t.touch);
  const list = layoutMilestoneList({ milestones, today, contractDate, rowHeight: row });
  const byId = new Map(milestones.map((m) => [m.id, m]));
  const order = new Map(list.rows.flatMap((r) => (r.kind === 'milestone' ? [r.id] : [])).map((id, i) => [id, i]));
  const roving = useRoving(order.size);
  const spine = 32;
  const short = (iso: string) => formatDate(t.locale, iso, 'short');
  // Today falls between two rows; drawn there, it stays between them however tall a two-line name makes a row.
  const todayAt = list.todayY === null ? null : Math.round(list.todayY / row);
  const todayRule = (
    <View key="today" aria-hidden pointerEvents="none" style={{ height: 0, zIndex: 1 }}>
      <View style={{ position: 'absolute', start: 0, end: 0, top: -STROKE.today / 2, height: STROKE.today, backgroundColor: t.c.link }}>
        <View style={{ position: 'absolute', end: 0, top: -t.text('footnote').lineHeight / 2, paddingHorizontal: space[1], backgroundColor: t.c.card }}>
          <Text variant="footnote" tone="link">
            {t.m.visuals.today}
          </Text>
        </View>
      </View>
    </View>
  );
  const cell = (r: MilestoneRow, i: number) => {
    const first = i === 0;
    const last = i === list.rows.length - 1;
    const mid = spine / 2;
    const look = r.kind === 'milestone' ? diamondLook(t, r.state, r.late) : null;
    // The spine runs the row's full height, which a name on two lines makes taller; the mark sits in its middle.
    return (
      <View aria-hidden style={{ width: spine, alignSelf: 'stretch', justifyContent: 'center' }}>
        <View style={{ position: 'absolute', start: mid - STROKE.baseline / 2, width: STROKE.baseline, top: first ? '50%' : 0, bottom: last ? '50%' : 0, backgroundColor: t.c.line }} />
        <Svg width={spine} height={row}>
          {look ? (
            <Polygon points={diamond(mid, row / 2, HALF)} fill={look.fill} stroke={look.stroke} strokeWidth={look.stroke ? STROKE.reference : 0} />
          ) : (
            <Line x1={mid - HALF} x2={mid + HALF} y1={row / 2} y2={row / 2} stroke={t.c.inkMuted} strokeWidth={STROKE.reference} />
          )}
          {r.kind === 'milestone' && r.state === 'now' ? <Polygon points={diamond(mid, row / 2, HALF + 4)} fill="none" stroke={t.c.link} strokeWidth={STROKE.selected} /> : null}
        </Svg>
      </View>
    );
  };
  const rowOf = (r: MilestoneRow, i: number) => {
    if (r.kind === 'contract') {
      return (
        <View key="contract" style={{ flexDirection: 'row', alignItems: 'center', minHeight: row, gap: space[2] }}>
          {cell(r, i)}
          <Text variant="footnote" tone="muted" style={{ flex: 1 }}>
            {contractWords(t, r.date, contractClause)}
          </Text>
        </View>
      );
    }
    const source = byId.get(r.id)!;
    const late = r.late && r.state !== 'done';
    const when = source.due && source.due !== source.date
      ? interpolate(t.m.visuals.milestones.plannedDue, { planned: short(source.date), due: short(source.due) })
      : interpolate(t.m.visuals.milestones.planned, { date: short(source.date) });
    const body = (
      <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: row, gap: space[2] }}>
        {cell(r, i)}
        <View style={{ flex: 1 }}>
          <Text variant="footnote" weight={r.key ? '600' : '500'} autoDirection numberOfLines={2}>
            {source.name}
          </Text>
          <View style={{ flexDirection: 'row', gap: space[1] }}>
            <Text variant="footnote" tone="muted" tabular>
              {when}
            </Text>
            {late ? (
              <Text variant="footnote" tone="danger">
                {t.m.visuals.late}
              </Text>
            ) : null}
          </View>
        </View>
      </View>
    );
    const label = milestoneName({ m: t.m, locale: t.locale }, { name: source.name, date: formatDate(t.locale, source.date, 'medium'), state: r.state, late: r.late });
    return onMilestonePress ? (
      // Named by its words on screen, as people see them (WCAG 2.5.3), with its state read after them.
      <Press key={r.id} {...roving(order.get(r.id)!)} role="button" {...domProps({ 'aria-describedby': `${describedBy}-${r.id}` })} onPress={() => onMilestonePress(r.id)} ring="inner">
        {body}
        <Description id={`${describedBy}-${r.id}`}>{label}</Description>
      </Press>
    ) : (
      <View key={r.id}>{body}</View>
    );
  };
  return (
    <View>
      {list.rows.map((r, i) => (
        <Fragment key={r.kind === 'contract' ? 'contract' : r.id}>
          {todayAt === i ? todayRule : null}
          {rowOf(r, i)}
        </Fragment>
      ))}
      {todayAt === list.rows.length ? todayRule : null}
    </View>
  );
}

export function MilestoneTrack({
  milestones,
  today,
  contractDate,
  contractClause,
  lastSeenOn,
  title,
  onMilestonePress,
}: {
  milestones: readonly TrackMilestone[];
  /** ISO date. */
  today: string;
  contractDate?: string | null;
  /** The contract clause that sets the date, as the page shows it ("4.4"). */
  contractClause?: string | null;
  /** The day the person last looked; today's line slides from there. */
  lastSeenOn?: string | null;
  /** The visual's title, which states the answer; read before the summary. */
  title: string;
  onMilestonePress?: (id: string) => void;
}) {
  const t = useTheme();
  const w = { m: t.m, locale: t.locale };
  if (milestones.length === 0) {
    return (
      <Text variant="body" tone="muted">
        {t.m.visuals.milestones.empty}
      </Text>
    );
  }
  const open = [...milestones].filter((m) => !m.done).sort((a, b) => dayNumber(a.date) - dayNumber(b.date))[0];
  const summary = milestoneSummary(w, milestones.filter((m) => m.done).length, milestones.length, open ? { name: open.name, date: formatDate(t.locale, open.date, 'medium') } : null);
  return (
    <Frame name={`${title} ${summary}`} group={!!onMilestonePress}>
      {(f) =>
        f.drawing === 'phone' ? (
          <Down milestones={milestones} today={today} contractDate={contractDate} contractClause={contractClause} onMilestonePress={onMilestonePress} />
        ) : (
          <Across
            milestones={milestones}
            today={today}
            contractDate={contractDate}
            contractClause={contractClause}
            lastSeenOn={lastSeenOn}
            width={f.width}
            dir={f.dir}
            onMilestonePress={onMilestonePress}
          />
        )
      }
    </Frame>
  );
}
