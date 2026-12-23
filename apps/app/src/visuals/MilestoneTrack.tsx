/**
 * The milestone track (docs/design-system.md section 14.4, the timeline's milestones): done
 * milestones, the one now and those upcoming on one time axis with today and the contract date.
 * Across on tablet and desktop, with labels in up to four rows so none overlaps, a long name wrapping
 * onto a second line rather than being cut; down on a phone, one row per milestone, its name on up to
 * two lines, with today as a line between rows and no word below the phone's 13 points. Today's line
 * slides from the day the person last looked. No milestone is outlined: the outline in the link's
 * blue marks a selected mark, and nothing on the track is selected.
 *
 * On the Schedule's timeline a milestone's row reads its planned date, with its due date where it
 * has one ("Planned 25 Apr · due 30 Apr"). Drawn on the days things are expected (`dates`), a done
 * milestone reads the day it was done and an open one when it is expected, with what that rests on,
 * and its due date ("Expected 4 Apr if the rest goes to plan · due 7 Mar"), with "Late" or "Expected
 * after its due date"; across, where a label is only a name and a day, one line under the drawing says
 * what the days rest on. Dates are never broken across lines.
 */
import type { Delivered } from '@almodeer/domain';
import { Fragment, useId } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedProps, type SharedValue } from 'react-native-reanimated';
import Svg, { Line, Polygon } from 'react-native-svg';
import { formatDate, interpolate, milestonesDrawnText, noBreak } from '@almodeer/i18n';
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
import { Description, Press, Status, Text, domProps } from '../ui';
import { Anchored, Frame, LTR, ltrStyle, Place, useLabelWidth } from './Frame';
import { MarkTargets, useRoving } from './Marks';
import { milestoneExpected, milestoneName, milestoneRow, milestoneSummary } from './names';
import { CrossFade, useMarkValues } from './useMarkMotion';

const AnimatedLine = Animated.createAnimatedComponent(Line);

/** Half the diagonal of a 13 px square turned 45 degrees. */
const HALF = (MARK.diamond * Math.SQRT2) / 2;

export interface TrackMilestone {
  id: string;
  name: string;
  /** ISO dates: the day it is drawn on, null when there is none to give (it is counted, not drawn), and the agreed one when it has its own deadline. */
  date: string | null;
  due?: string | null;
  /** The second date the contract gives for it, while the two are not settled. */
  other?: { date: string } | null;
  /** On a track of expected dates (`expectedTrack` in src/plan/finishDates.ts): when it is expected if the rest goes to plan, and at the pace so far. */
  restToPlan?: string | null;
  atPace?: string | null;
  done: boolean;
  /** Delivered and waiting for its party (E168): neither done nor late, and nothing is said of when it is expected. */
  delivered?: Delivered | null;
  /** Past its date or its deadline. */
  late?: boolean;
  /** Expected after its due date. */
  expectedAfter?: boolean;
  /** The key date, named at every size. */
  key?: boolean;
}

/** A milestone with a day to draw it on. */
type Drawn = TrackMilestone & { date: string };

/**
 * What a milestone's date is: `planned`, the Schedule's planned date (the timeline); `expected`, the
 * day it was done once done and otherwise the day it is expected.
 */
export type TrackDates = 'planned' | 'expected';

/** A milestone's day read out: with what it rests on, for an open one on a track of expected dates. */
const daySaid = (t: Theme, m: Drawn, dates: TrackDates): string =>
  (dates === 'expected' && !m.done ? milestoneExpected({ m: t.m, locale: t.locale }, m, 'medium') : null) ?? formatDate(t.locale, m.date, 'medium');

function diamond(x: number, y: number, h: number): string {
  'worklet';
  return `${x},${y - h} ${x + h},${y} ${x},${y + h} ${x - h},${y}`;
}

/** "Contract date · 31 Aug 2027 · Clause 4.4", the date and the clause each kept on one line. */
function contractWords(t: Theme, date: string, clause?: string | null): string {
  const v = t.m.visuals.milestones;
  const when = noBreak(formatDate(t.locale, date, 'medium'));
  return clause ? interpolate(v.contractClause, { date: when, clause: noBreak(interpolate(t.m.plans.labels.clause, { ref: clause })) }) : interpolate(v.contract, { date: when });
}

/** Solid is done, or the next one; an outline is still open, as one delivered and waiting for its party is. */
function diamondLook(t: Theme, state: MilestoneState, late: boolean, delivered: boolean): { fill: string; stroke?: string } {
  if (delivered && state !== 'done') return { fill: t.c.card, stroke: t.c.ink };
  if (late && state !== 'done') return { fill: t.c.red };
  if (state === 'upcoming') return { fill: t.c.card, stroke: t.c.inkMuted };
  return { fill: t.c.ink };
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
  dates,
  onMilestonePress,
}: {
  milestones: readonly Drawn[];
  today: string;
  contractDate?: string | null;
  contractClause?: string | null;
  lastSeenOn?: string | null;
  width: number;
  dir: Dir;
  dates: TrackDates;
  onMilestonePress?: (id: string) => void;
}) {
  const t = useTheme();
  const labelWidth = useLabelWidth();
  const date = (iso: string) => formatDate(t.locale, iso, 'short');
  const contractText = contractDate ? contractWords(t, contractDate, contractClause) : '';
  const dateText = (m: Pick<Drawn, 'date' | 'done' | 'late' | 'delivered'>) => {
    const word = m.done ? null : m.delivered ? t.m.plan.rowState.delivered : m.late ? t.m.visuals.late : null;
    return word ? interpolate(t.m.visuals.withWord, { text: date(m.date), word }) : date(m.date);
  };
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
    monthWidth: (day) => labelWidth(formatDate(t.locale, isoOfDay(day), 'month'), 'caption'),
  });
  // Today's line slides from the day the person last looked, placed on the same axis.
  const seenX = lastSeenOn && layout.today ? trackX(layout, lastSeenOn) : null;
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
              const look = diamondLook(t, m.state, m.late, !!byId.get(m.id)!.delivered);
              return <Polygon key={m.id} points={diamond(m.x, markY, HALF)} fill={look.fill} stroke={look.stroke} strokeWidth={look.stroke ? STROKE.reference : 0} />;
            })}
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
                  {dateText({ date: m.date, done: m.state === 'done', late, delivered: source.delivered })}
                </Text>
              </View>
            );
          })}
          {layout.ticks.map((tick) =>
            tick.label ? (
              <Anchored key={tick.day} box={tick.label} top={height - cap} width={width} dir={dir}>
                <Text variant="caption" tone="muted">
                  {formatDate(t.locale, isoOfDay(tick.day), 'month')}
                </Text>
              </Anchored>
            ) : null,
          )}
        </View>
      </CrossFade>
      {onMilestonePress ? (
        <MarkTargets
          marks={layout.marks.map((m) => {
            const source = byId.get(m.id)!;
            return {
              key: m.id,
              label: milestoneName({ m: t.m, locale: t.locale }, { name: source.name, date: daySaid(t, source, dates), state: m.state, late: m.late, delivered: source.delivered }, dates),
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
  dates,
  onMilestonePress,
}: {
  milestones: readonly Drawn[];
  today: string;
  contractDate?: string | null;
  contractClause?: string | null;
  dates: TrackDates;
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
  // A date is never broken across lines: «31 أغسطس» stays whole.
  const short = (iso: string) => noBreak(formatDate(t.locale, iso, 'short'));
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
    const look = r.kind === 'milestone' ? diamondLook(t, r.state, r.late, !!byId.get(r.id)!.delivered) : null;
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
    const v = t.m.visuals.milestones;
    const due = source.due && source.due !== source.date ? source.due : null;
    const when =
      dates === 'expected' || (source.delivered && !source.done)
        ? milestoneRow({ m: t.m, locale: t.locale }, source)
        : source.done && source.key
          ? // The key date's milestone, once done, is drawn on the day it was done, and says so (E144).
            due
            ? interpolate(v.doneDue, { done: short(source.date), due: short(due) })
            : interpolate(v.doneOn, { date: short(source.date) })
          : due
            ? interpolate(v.plannedDue, { planned: short(source.date), due: short(due) })
            : interpolate(v.planned, { date: short(source.date) });
    const body = (
      <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: row, gap: space[2] }}>
        {cell(r, i)}
        <View style={{ flex: 1, gap: 2, paddingVertical: space[1] }}>
          <Text variant="footnote" weight={r.key ? '600' : '500'} autoDirection numberOfLines={2}>
            {source.name}
          </Text>
          <Text variant="footnote" tone="muted" tabular>
            {when}
            {late ? (
              <>
                {' · '}
                <Text variant="footnote" tone="danger">
                  {t.m.visuals.late}
                </Text>
              </>
            ) : null}
          </Text>
          {!late && !source.done && source.expectedAfter ? <Status tone="amber" label={v.expectedAfter} /> : null}
        </View>
      </View>
    );
    const label = milestoneName({ m: t.m, locale: t.locale }, { name: source.name, date: daySaid(t, source, dates), state: r.state, late: r.late, delivered: source.delivered }, dates);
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
  dates = 'planned',
  onMilestonePress,
}: {
  milestones: readonly TrackMilestone[];
  /** ISO date. */
  today: string;
  contractDate?: string | null;
  /** The contract clause that sets the date, as the page shows it ("4.4"). */
  contractClause?: string | null;
  /** What each milestone's date is: planned (the Schedule), or the day it was done or is expected. */
  dates?: TrackDates;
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
  const drawn = milestones.filter((m): m is Drawn => m.date !== null);
  const open = drawn.filter((m) => !m.done && !m.delivered).sort((a, b) => dayNumber(a.date) - dayNumber(b.date))[0];
  const summary = milestoneSummary(w, milestones.filter((m) => m.done).length, milestones.length, open ? { name: open.name, date: daySaid(t, open, dates) } : null, dates);
  return (
    <Frame name={`${title} ${summary}`} group={!!onMilestonePress}>
      {(f) =>
        f.drawing === 'phone' ? (
          <Down milestones={drawn} today={today} contractDate={contractDate} contractClause={contractClause} dates={dates} onMilestonePress={onMilestonePress} />
        ) : (
          <>
            <Across
              milestones={drawn}
              today={today}
              contractDate={contractDate}
              contractClause={contractClause}
              lastSeenOn={lastSeenOn}
              width={f.width}
              dir={f.dir}
              dates={dates}
              onMilestonePress={onMilestonePress}
            />
            {dates === 'expected' && open ? (
              <Text variant="footnote" tone="muted" style={{ paddingTop: space[2] }}>
                {milestonesDrawnText(t.locale, drawn.some((m) => !m.done && !m.delivered && !m.restToPlan))}
              </Text>
            ) : null}
          </>
        )
      }
    </Frame>
  );
}
