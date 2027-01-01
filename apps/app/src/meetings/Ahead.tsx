import { useMemo, useState } from 'react';
import { View } from 'react-native';
import Svg, { Line } from 'react-native-svg';
import { estimateTextWidth } from '@almodeer/charts/geometry';
import { dayOf, minuteOf, type MeetingWords } from '@almodeer/i18n';
import { corner, corners, toneGround } from '@almodeer/tokens';
import { Target, Tile, Tool, useLook, Words } from '../kit';
import { useTiled } from '../kit/tiles/look';
import { ArrowLeftIcon, ArrowRightIcon } from '../ui/icons';
import { Measured } from '../ui/Measured';
import { daysAhead, isWide, itemsOf, layAhead, nextFrom, soonerFrom, type Ahead, type AheadItem, type LaidItem } from './daysAhead';
import type { MeetingsHome } from './types';

/** Two weeks of work. */
const DAYS = 10;
/** What the names of the days take, before the hours. */
const NAMES = { wide: 96, narrow: 62 };
/** The hours' own line. */
const HEAD = 28;

/** The days ahead on one drawing: a row a day and the hours along it, each meeting at its true time and length with its name beside it. */
export function AheadTile({ home, w }: { home: MeetingsHome; w: MeetingWords }) {
  const { today, zone, week } = home;
  const items = useMemo(() => itemsOf(home, { where: w.where, offered: w.ahead.offered, others: w.ahead.others }), [home, w]);
  const [from, setFrom] = useState(today);
  const ahead = useMemo(() => daysAhead(items, { from, count: DAYS, zone, week }), [items, from, zone, week]);
  const first = ahead.days[0]?.on ?? from;
  const last = ahead.days.at(-1)?.on ?? from;
  const sooner = from > today ? soonerFrom(from, today, DAYS, week) : null;
  return (
    <Tile size="full">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Words as="name" heading={2}>
            {w.ahead.title}
          </Words>
          <Words as="small" weight="400" tone="mute">
            {ahead.days.some((day) => day.items.length) ? w.days(first, last) : w.nothingBetween(first, last)}
          </Words>
        </View>
        <Tool icon={ArrowLeftIcon} directional label={w.ahead.sooner} off={!sooner} onPress={() => sooner && setFrom(sooner)} />
        <Tool icon={ArrowRightIcon} directional label={w.ahead.later} onPress={() => setFrom(nextFrom(ahead))} />
      </View>
      <Grid ahead={ahead} now={dayOf(home.now, zone) === today ? home.now : null} today={today} zone={zone} w={w} />
    </Tile>
  );
}

function Grid({ ahead, now, today, zone, w }: { ahead: Ahead; now: string | null; today: string; zone: string; w: MeetingWords }) {
  const { c, letters, rtl, scale } = useLook();
  const [whole, setWhole] = useState(0);
  const names = (isWide({ width: whole - NAMES.wide, scale }) ? NAMES.wide : NAMES.narrow) * Math.min(scale, 1.6);
  const width = Math.max(0, whole - names);
  const size = letters('note', { weight: '600' }).fontSize;
  const laid = useMemo(() => layAhead(ahead, { width, scale, widthOf: (text) => estimateTextWidth(text, size) }), [ahead, width, scale, size]);
  const head = HEAD * scale;
  const minute = now && minuteOf(now, zone);
  const nowX = minute && minute > ahead.from && minute < ahead.to ? ((minute - ahead.from) / (ahead.to - ahead.from)) * width : null;
  const row = laid.rows.find(({ on }) => on === today);
  return (
    <Measured onSize={(size) => setWhole(size.width)} style={{ marginTop: 14, height: whole ? head + laid.height : undefined }}>
      {whole ? (
        <>
          <View aria-hidden style={{ position: 'absolute', top: head - 6, bottom: 0, start: names, width, transform: rtl ? [{ scaleX: -1 }] : undefined }}>
            <Svg width={width} height={laid.height + 6} style={{ overflow: 'visible' }}>
              {laid.hours.map(({ at, x }) => (
                <Line key={at} x1={x} x2={x} y1={0} y2={laid.height + 6} stroke={c.hair} strokeWidth={1} />
              ))}
              {nowX !== null && row ? <Line x1={nowX} x2={nowX} y1={row.y + 6} y2={row.y + row.h + 6} stroke={c.today} strokeWidth={2} strokeLinecap="round" /> : null}
            </Svg>
          </View>
          <View aria-hidden style={{ position: 'absolute', top: 0, start: names, width }}>
            {laid.hours.map(({ at, x }, i) => {
              const last = i === laid.hours.length - 1 && x > width - 4;
              return (
                <View key={at} style={{ position: 'absolute', top: 0, start: last ? x - 60 * scale : x, width: 60 * scale, marginStart: i === 0 || last ? 0 : -30 * scale }}>
                  <Words as="small" weight="400" tone="mute" align={i === 0 ? 'start' : last ? 'end' : 'center'} figures>
                    {`${String(at / 60).padStart(2, '0')}:00`}
                  </Words>
                </View>
              );
            })}
          </View>
          <View role="list" aria-label={w.ahead.title}>
            {ahead.days.map((day, i) => {
              const { y, h, items } = laid.rows[i]!;
              const isToday = day.on === today;
              return (
                <View key={day.on} role="listitem" style={{ position: 'absolute', top: head + y, start: 0, end: 0, height: h }}>
                  <View style={{ position: 'absolute', top: 0, start: 0, width: names - 8, height: Math.min(h, day.items.length ? 56 * scale : h), justifyContent: 'center' }}>
                    <Words as="note" weight={day.items.length || isToday ? '600' : '400'} tone={isToday ? 'today' : day.items.length ? 'ink' : 'mute'} piece>
                      {`${w.shortWeekday(day.on)} ${w.number(Number(day.on.slice(8)))}`}
                    </Words>
                  </View>
                  {day.items.map((item, n) => (
                    <Meeting key={item.id} item={item} laid={items[n]!} names={names} top={y} w={w} />
                  ))}
                </View>
              );
            })}
          </View>
        </>
      ) : null}
    </Measured>
  );
}

/** A mark with its name. Both are one press, and are heard as one: the day, the time, what it is for. */
function Meeting({ item, laid: { mark, label }, names, top, w }: { item: AheadItem; laid: LaidItem; names: number; top: number; w: MeetingWords }) {
  const { c, appearance } = useLook();
  const { soft, track, timeInk } = useTiled();
  const under = label.side === 'under';
  const ground = { booked: appearance === 'dark' ? track : toneGround(appearance, 'time', 'card'), offered: undefined, others: soft }[item.is];
  const ink = item.is === 'booked' ? timeInk : item.is === 'offered' ? c.ink : c.mute;
  const from = Math.min(mark.x, label.x);
  const to = Math.max(mark.x + mark.w, label.x + label.w);
  const foot = under ? label.y + 46 : mark.y + mark.h;
  const time = w.clock(item.startsAt);
  return (
    <Target
      to={{ href: item.href }}
      aria-label={[w.whole(item.startsAt, item.endsAt), item.name, item.note].join('. ')}
      ring="none"
      style={{ position: 'absolute', top: (under ? label.y : mark.y) - top, start: names + from, width: to - from, height: under ? undefined : foot - mark.y }}
    >
      {({ hovered, focused }) => (
        <>
          <View
            aria-hidden
            style={[
              { position: 'absolute', top: mark.y - (under ? label.y : mark.y), start: mark.x - from, width: mark.w, height: mark.h, borderRadius: under ? mark.h / 2 : corners.field, ...corner, alignItems: 'center', justifyContent: 'center', backgroundColor: ground },
              item.is === 'offered' ? { borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.control } : null,
              focused ? { outlineStyle: 'solid', outlineWidth: 3, outlineColor: c.focus, outlineOffset: 2 } : null,
            ]}
          >
            {mark.says ? (
              <Words as="note" weight="600" figures piece style={{ color: ink }}>
                {time}
              </Words>
            ) : null}
          </View>
          <View aria-hidden style={under ? { paddingVertical: 2 } : { position: 'absolute', top: 0, height: mark.h, start: label.x - from, width: label.w, justifyContent: 'center' }}>
            <Words as="note" weight="600" record={1} align={label.side === 'before' ? 'end' : 'start'} tone={item.is === 'others' ? 'mute' : 'ink'} style={hovered ? { textDecorationLine: 'underline' } : null}>
              {item.name}
            </Words>
            <Words as="small" weight="400" tone="mute" align={label.side === 'before' ? 'end' : 'start'} record={1}>
              {mark.says ? item.note : `${time} · ${item.note}`}
            </Words>
          </View>
        </>
      )}
    </Target>
  );
}
