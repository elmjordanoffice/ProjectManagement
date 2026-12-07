/**
 * Time blocks for the day or the week (docs/design-system.md section 14.4, after the two-week strip):
 * day columns in the reading direction with the working hours as rows, each meeting a block at its
 * time and length, and dated items with no time (contract dates) in a row above the hours. Blocks
 * are ink for the reader's own and muted ink for others'; today is the blue line at the current
 * time. No semantic colour. On a phone there is no grid: a list by day.
 */
import { View } from 'react-native';
import Svg, { Line, Rect } from 'react-native-svg';
import { formatDate } from '@almodeer/i18n';
import { groupByDay, layoutTimeBlocks, MARK, rowHeight, STROKE, type DayWindow, type Dir, type PlacedBlock } from '@almodeer/charts';
import { radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Press, Text } from '../ui';
import { Frame, LTR, ltrStyle, Place } from './Frame';
import { MarkTargets, useRoving } from './Marks';
import { clock, timeBlockName, weekday } from './names';

export interface TimeItem {
  id: string;
  /** ISO date. */
  date: string;
  /** Minutes after midnight; an item with no start belongs to the whole day. */
  start?: number | null;
  end?: number | null;
  title: string;
  /** The reader's own (ink) or someone else's that a manager sees (muted ink). */
  mine?: boolean;
}

const WORKDAY: DayWindow = { start: 8 * 60, end: 17 * 60 };
const GUTTER = 48;

/** A day's name over its date; in the phone's list, where no word is below 13 points, the name is a footnote too. */
function DayHeading({ date, today, align, small = 'caption' }: { date: string; today: boolean; align: 'center' | 'auto'; small?: 'caption' | 'footnote' }) {
  const t = useTheme();
  return (
    <View>
      <Text variant={small} tone={today ? 'link' : 'muted'} align={align}>
        {today ? t.m.visuals.today : weekday(t.locale, date)}
      </Text>
      <Text variant="footnote" weight={today ? '600' : '500'} tone={today ? 'link' : 'primary'} tabular align={align}>
        {formatDate(t.locale, date, 'short')}
      </Text>
    </View>
  );
}

function Grid({
  days,
  items,
  today,
  now,
  workday,
  daysOff,
  width,
  dir,
  onItemPress,
}: {
  days: readonly string[];
  items: readonly TimeItem[];
  today: string;
  now?: number | null;
  workday: DayWindow;
  daysOff: ReadonlySet<string>;
  width: number;
  dir: Dir;
  onItemPress?: (id: string) => void;
}) {
  const t = useTheme();
  const row = rowHeight(t.touch);
  // With no timed item (contract dates and briefs carry a day, not an hour) only the whole-day row is drawn, without empty hours.
  const timed = items.some((i) => i.start != null);
  const gutter = timed ? GUTTER : 0;
  const layout = layoutTimeBlocks({ days, events: items, workday: timed ? workday : { start: 0, end: 0 }, width, hourHeight: row, minBlock: row, allDayRow: row - space[2], gutter, today, now, dir });
  const hours = timed ? layout.hours : [];
  const byId = new Map(items.map((i) => [i.id, i]));
  const head = t.text('caption').lineHeight + t.text('footnote').lineHeight + space[2];
  const blockText = (b: PlacedBlock, item: TimeItem) => (b.allDay || item.start == null ? item.title : `${clock(t.locale, item.start)} ${item.title}`);
  // Reading order: by day, then whole-day items, then by time.
  const ordered = [...layout.blocks].sort((a, b) => a.day - b.day || Number(b.allDay) - Number(a.allDay) || a.y - b.y || a.lane - b.lane);
  return (
    <View {...LTR} style={[ltrStyle, { width }]}>
      <View style={{ height: head }}>
        {layout.columns.map((c) => (
          <View key={c.date} style={{ position: 'absolute', start: c.x, width: c.width, paddingHorizontal: space[1] }}>
            <DayHeading date={c.date} today={c.today} align="center" />
          </View>
        ))}
      </View>
      <View style={{ height: layout.height }}>
        <Svg width={width} height={layout.height} style={{ position: 'absolute' }}>
          {layout.columns.map((c) => (daysOff.has(c.date) ? <Rect key={`off${c.date}`} x={c.x} y={0} width={c.width} height={layout.height} fill={t.c.fill} /> : null))}
          {hours.map((h) => (
            <Line key={h.minutes} x1={dir === 'rtl' ? 0 : gutter} x2={dir === 'rtl' ? width - gutter : width} y1={h.y} y2={h.y} stroke={t.c.line} strokeWidth={STROKE.grid} />
          ))}
          {layout.blocks.map((b) => {
            const item = byId.get(b.id)!;
            return (
              <Rect
                key={b.id}
                x={b.x}
                y={b.y}
                width={b.width}
                height={b.height}
                rx={MARK.cellRadius}
                fill={b.allDay ? t.c.fill : item.mine ? t.c.ink : t.c.inkMuted}
              />
            );
          })}
          {layout.now ? <Line x1={layout.now.x} x2={layout.now.x + layout.now.width} y1={layout.now.y} y2={layout.now.y} stroke={t.c.link} strokeWidth={STROKE.today} /> : null}
        </Svg>
        {hours.map((h) => (
          <Place key={h.minutes} style={{ start: layout.gutter.x, width: GUTTER - space[1], top: h.y - t.text('caption').lineHeight / 2 }}>
            <Text variant="caption" tone="muted" tabular style={{ textAlign: 'center' }}>
              {clock(t.locale, h.minutes)}
            </Text>
          </Place>
        ))}
        {layout.blocks.map((b) => {
          const item = byId.get(b.id)!;
          return (
            <View
              key={b.id}
              pointerEvents="none"
              accessible={!onItemPress}
              aria-label={onItemPress ? undefined : timeBlockName({ m: t.m, locale: t.locale }, item)}
              style={{ position: 'absolute', start: b.x, top: b.y, width: b.width, height: b.height, paddingHorizontal: space[1], justifyContent: 'center' }}
            >
              <Text variant="caption" weight="500" tone={b.allDay ? 'primary' : 'onButton'} numberOfLines={b.height >= 2 * row ? 2 : 1}>
                {blockText(b, item)}
              </Text>
            </View>
          );
        })}
        {layout.now ? (
          <Place style={{ ...(dir === 'rtl' ? { end: width - layout.now.x - layout.now.width + space[1] } : { start: layout.now.x + space[1] }), top: layout.now.y - t.text('caption').lineHeight }}>
            <Text variant="caption" tone="link" style={{ backgroundColor: t.c.card, paddingHorizontal: 2 }}>
              {t.m.visuals.today}
            </Text>
          </Place>
        ) : null}
        {onItemPress ? (
          <MarkTargets
            marks={ordered.map((b) => {
              const item = byId.get(b.id)!;
              return { key: b.id, label: timeBlockName({ m: t.m, locale: t.locale }, item), x: b.x, y: b.y, width: b.width, height: b.height, onPress: () => onItemPress(b.id) };
            })}
          />
        ) : null}
      </View>
    </View>
  );
}

function List({
  days,
  items,
  today,
  skipEmptyDays,
  onItemPress,
}: {
  days: readonly string[];
  items: readonly TimeItem[];
  today: string;
  skipEmptyDays?: boolean;
  onItemPress?: (id: string) => void;
}) {
  const t = useTheme();
  const row = rowHeight(t.touch);
  const groups = groupByDay(days, items).filter((g) => !skipEmptyDays || g.events.length > 0);
  const order = new Map(groups.flatMap((g) => g.events).map((e, i) => [e.id, i]));
  const roving = useRoving(order.size);
  return (
    <View style={{ gap: space[3] }}>
      {groups.map((g) => (
        <View key={g.date} style={{ gap: space[1] }}>
          <DayHeading date={g.date} today={g.date === today} align="auto" small="footnote" />
          {g.events.length === 0 ? (
            <Text variant="footnote" tone="muted" style={{ minHeight: row, textAlignVertical: 'center' }}>
              {t.m.visuals.timeBlocks.nothing}
            </Text>
          ) : (
            g.events.map((e) => {
              const time = e.start == null ? t.m.visuals.timeBlocks.allDay : clock(t.locale, e.start);
              const body = (
                <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: row, gap: space[3] }}>
                  <View style={{ width: 4, alignSelf: 'stretch', marginVertical: space[2], borderRadius: 2, backgroundColor: e.start == null ? t.c.inkMuted : e.mine ? t.c.ink : t.c.inkMuted }} />
                  <Text variant="footnote" weight="500" tone="muted" tabular style={{ minWidth: 48 }}>
                    {time}
                  </Text>
                  <Text variant="footnote" style={{ flex: 1 }} autoDirection>
                    {e.title}
                  </Text>
                </View>
              );
              return onItemPress ? (
                // Named by its time and title as they read on screen (WCAG 2.5.3).
                <Press key={e.id} {...roving(order.get(e.id)!)} role="button" onPress={() => onItemPress(e.id)} ring="inner" style={{ borderRadius: radius.s }}>
                  {body}
                </Press>
              ) : (
                <View key={e.id} accessible aria-label={timeBlockName({ m: t.m, locale: t.locale }, e)}>
                  {body}
                </View>
              );
            })
          )}
        </View>
      ))}
    </View>
  );
}

export function TimeBlocks({
  days,
  items,
  today,
  now,
  workday = WORKDAY,
  daysOff = [],
  title,
  skipEmptyDays,
  onItemPress,
}: {
  /** ISO dates, one column each, in reading order: one day, a week or two. */
  days: readonly string[];
  items: readonly TimeItem[];
  today: string;
  /** The current time in minutes after midnight, for today's line. */
  now?: number | null;
  /** The organisation's working day, widened to fit any item outside it. */
  workday?: DayWindow;
  /** Days nobody works, drawn as `fill` columns. */
  daysOff?: readonly string[];
  /** The visual's title, which states the answer ("Next: the design review, today at 10:00."). */
  title: string;
  /** On the phone's list, leave out the days with nothing on them, where only what is coming matters. */
  skipEmptyDays?: boolean;
  onItemPress?: (id: string) => void;
}) {
  return (
    <Frame name={title} group>
      {(f) =>
        f.drawing === 'phone' ? (
          <List days={days} items={items} today={today} skipEmptyDays={skipEmptyDays} onItemPress={onItemPress} />
        ) : (
          <Grid days={days} items={items} today={today} now={now} workday={workday} daysOff={new Set(daysOff)} width={f.width} dir={f.dir} onItemPress={onItemPress} />
        )
      }
    </Frame>
  );
}
