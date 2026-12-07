/**
 * Time blocks for a day or a week (docs/design-system.md section 14.4, the two-week strip): day
 * columns in the reading direction, the hours of the working day as rows, widened to fit anything
 * outside them, each timed item a block at its time and length, and dated items without a time
 * (contract dates) in a row of their own above the hours.
 */
import { mirrorSpan, round } from './geometry';
import { MARK, type Dir } from './sizes';
import { dayNumber } from './time';

export interface TimeEvent {
  id: string;
  /** ISO date. */
  date: string;
  /** Minutes from midnight; without a start the item belongs to the whole day. */
  start?: number | null;
  end?: number | null;
}

export interface DayWindow {
  start: number;
  end: number;
}

export interface PlacedBlock {
  id: string;
  /** The day's column, in reading order. */
  day: number;
  allDay: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Side by side with the blocks it overlaps: its lane, and how many lanes share the time. */
  lane: number;
  lanes: number;
}

export interface TimeBlocksLayout {
  width: number;
  height: number;
  window: DayWindow;
  /** Where the hour labels sit, on the start side. */
  gutter: { x: number; width: number };
  columns: { date: string; x: number; width: number; today: boolean }[];
  hours: { minutes: number; y: number }[];
  allDayHeight: number;
  blocks: PlacedBlock[];
  /** The current time in today's column, when today is shown and the time is inside the window. */
  now: { x: number; y: number; width: number } | null;
}

const DEFAULT_LENGTH = 30;

function endOf(e: TimeEvent): number {
  const start = e.start ?? 0;
  return e.end != null && e.end > start ? e.end : start + DEFAULT_LENGTH;
}

/** The working day, widened to whole hours to fit every timed item. */
export function dayWindow(events: readonly TimeEvent[], workday: DayWindow): DayWindow {
  const timed = events.filter((e) => e.start != null);
  const start = Math.min(workday.start, ...timed.map((e) => Math.floor(e.start! / 60) * 60));
  const end = Math.max(workday.end, ...timed.map((e) => Math.ceil(endOf(e) / 60) * 60));
  return { start: Math.max(0, start), end: Math.min(24 * 60, end) };
}

/**
 * Lanes for overlapping items, so none covers another. An item is as tall as its time, but never
 * shorter than `minMinutes`, and overlap is judged on the height it is drawn at.
 */
export function assignLanes(events: readonly TimeEvent[], minMinutes: number): Map<string, { lane: number; lanes: number }> {
  const out = new Map<string, { lane: number; lanes: number }>();
  const sorted = [...events].sort((a, b) => a.start! - b.start! || endOf(b) - endOf(a));
  let cluster: { id: string; lane: number }[] = [];
  let laneEnds: number[] = [];
  let clusterEnd = -Infinity;
  const close = () => {
    for (const c of cluster) out.set(c.id, { lane: c.lane, lanes: laneEnds.length });
    cluster = [];
    laneEnds = [];
  };
  for (const e of sorted) {
    const start = e.start!;
    const drawnEnd = Math.max(endOf(e), start + minMinutes);
    if (start >= clusterEnd) close();
    let lane = laneEnds.findIndex((end) => end <= start);
    if (lane < 0) {
      lane = laneEnds.length;
      laneEnds.push(drawnEnd);
    } else laneEnds[lane] = drawnEnd;
    cluster.push({ id: e.id, lane });
    clusterEnd = Math.max(clusterEnd, drawnEnd);
  }
  close();
  return out;
}

export function layoutTimeBlocks({
  days,
  events,
  workday,
  width,
  hourHeight,
  minBlock = MARK.rowTouch,
  allDayRow = 28,
  gutter = 44,
  gap = MARK.gap,
  today,
  now,
  dir = 'ltr',
}: {
  /** ISO dates, one column each, in reading order. */
  days: readonly string[];
  events: readonly TimeEvent[];
  workday: DayWindow;
  width: number;
  hourHeight: number;
  /** The shortest a block is drawn: 44 on touch, 36 with a pointer. */
  minBlock?: number;
  allDayRow?: number;
  gutter?: number;
  gap?: number;
  today?: string | null;
  /** The current time in minutes from midnight. */
  now?: number | null;
  dir?: Dir;
}): TimeBlocksLayout {
  const index = new Map(days.map((d, i) => [dayNumber(d), i]));
  const shown = events.filter((e) => index.has(dayNumber(e.date)));
  const timed = shown.filter((e) => e.start != null);
  const window = dayWindow(timed, workday);
  const perMinute = hourHeight / 60;
  const columnWidth = days.length > 0 ? Math.max(0, (width - gutter) / days.length) : 0;
  const columnX = (i: number) => mirrorSpan(gutter + i * columnWidth, columnWidth, width, dir);
  const allDayByDay = days.map((d) => shown.filter((e) => e.start == null && dayNumber(e.date) === dayNumber(d)));
  const allDayRows = Math.max(0, ...allDayByDay.map((list) => list.length));
  const allDayHeight = allDayRows > 0 ? allDayRows * allDayRow + gap * allDayRows : 0;
  const blocks: PlacedBlock[] = [];
  allDayByDay.forEach((list, day) => {
    list.forEach((e, row) => {
      blocks.push({
        id: e.id,
        day,
        allDay: true,
        x: round(columnX(day) + gap / 2),
        y: round(row * (allDayRow + gap)),
        width: round(Math.max(0, columnWidth - gap)),
        height: allDayRow,
        lane: 0,
        lanes: 1,
      });
    });
  });
  days.forEach((d, day) => {
    const list = timed.filter((e) => dayNumber(e.date) === dayNumber(d));
    const lanes = assignLanes(list, minBlock / perMinute);
    for (const e of list) {
      const { lane, lanes: count } = lanes.get(e.id)!;
      const laneWidth = Math.max(0, (columnWidth - gap) / count);
      const along = gap / 2 + lane * laneWidth;
      const w = Math.max(0, laneWidth - (count > 1 ? gap : 0));
      const x = dir === 'rtl' ? columnX(day) + columnWidth - along - w : columnX(day) + along;
      blocks.push({
        id: e.id,
        day,
        allDay: false,
        x: round(x),
        y: round(allDayHeight + (e.start! - window.start) * perMinute),
        width: round(w),
        height: round(Math.max(minBlock, (endOf(e) - e.start!) * perMinute)),
        lane,
        lanes: count,
      });
    }
  });
  const hours: { minutes: number; y: number }[] = [];
  for (let m = Math.ceil(window.start / 60) * 60; m <= window.end; m += 60) hours.push({ minutes: m, y: round(allDayHeight + (m - window.start) * perMinute) });
  const todayIndex = today ? index.get(dayNumber(today)) : undefined;
  const nowInside = now != null && now >= window.start && now <= window.end;
  return {
    width,
    height: round(allDayHeight + (window.end - window.start) * perMinute),
    window,
    gutter: { x: dir === 'rtl' ? round(width - gutter) : 0, width: gutter },
    columns: days.map((date, i) => ({ date, x: round(columnX(i)), width: round(columnWidth), today: i === todayIndex })),
    hours,
    allDayHeight,
    blocks,
    now: todayIndex !== undefined && nowInside ? { x: round(columnX(todayIndex)), y: round(allDayHeight + (now - window.start) * perMinute), width: round(columnWidth) } : null,
  };
}

/** The phone drawing: no grid, the items of each day as rows, whole-day items first, then by time. */
export function groupByDay<T extends TimeEvent>(days: readonly string[], events: readonly T[]): { date: string; events: T[] }[] {
  return days.map((date) => ({
    date,
    events: events
      .filter((e) => dayNumber(e.date) === dayNumber(date))
      .sort((a, b) => (a.start ?? -1) - (b.start ?? -1)),
  }));
}
