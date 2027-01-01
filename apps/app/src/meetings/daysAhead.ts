/**
 * The days ahead, a row a day with the hours along it (docs/ui/pages/meetings.md): which days stand there, where each meeting lies
 * on its day, and where its name has room. It is worked out here and drawn in `Ahead.tsx`.
 */
import { dayOf, dayOfWeek, minuteOf } from '@almodeer/i18n';
import type { MeetingsHome } from './types';

export interface AheadItem {
  id: string;
  name: string;
  startsAt: string;
  endsAt: string;
  /** Booked, on offer and not booked yet, or booked without the reader. */
  is: 'booked' | 'offered' | 'others';
  href: string;
  /** What is said under its name. */
  note: string;
}

export interface AheadDay {
  on: string;
  /** Days off lie between it and the one before. */
  after: boolean;
  items: (AheadItem & { from: number; to: number })[];
}

export interface Ahead {
  days: AheadDay[];
  /** Whole hours, in minutes since midnight, that every row runs over. */
  from: number;
  to: number;
}

const DAY = 86_400_000;
export const plusDays = (on: string, n: number): string => new Date(Date.parse(on) + n * DAY).toISOString().slice(0, 10);
const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/** Every item of the home page that lies ahead. */
export function itemsOf(home: MeetingsHome, say: { where: (m: MeetingsHome['coming'][number]) => string; offered: string; others: string }): AheadItem[] {
  return [
    ...home.coming.filter((m) => m.status === 'scheduled').map((m): AheadItem => ({ id: m.id, name: m.purpose, startsAt: m.startsAt, endsAt: m.endsAt, is: m.mine ? 'booked' : 'others', href: `/run/meetings/${m.id}`, note: m.mine ? say.where(m) : say.others })),
    ...home.arranging.flatMap((p) => p.offers.map((o): AheadItem => ({ id: o.id, name: p.purpose, startsAt: o.startsAt, endsAt: o.endsAt, is: 'offered', href: `/run/meetings/proposal/${p.id}`, note: say.offered }))),
  ];
}

/** The first `count` working days from a day on, and any day off that something lies on. */
export function daysAhead(items: readonly AheadItem[], { from, count, zone, week }: { from: string; count: number; zone: string; week: MeetingsHome['week'] }): Ahead {
  const byDay = new Map<string, AheadDay['items']>();
  for (const item of items) {
    const on = dayOf(item.startsAt, zone);
    const start = minuteOf(item.startsAt, zone);
    // One that runs past midnight ends with its day here; its page says the whole of it.
    const end = dayOf(item.endsAt, zone) === on ? minuteOf(item.endsAt, zone) : 24 * 60;
    byDay.set(on, [...(byDay.get(on) ?? []), { ...item, from: start, to: end }]);
  }
  const days: AheadDay[] = [];
  let working = 0;
  let skipped = false;
  for (let on = from; working < count; on = plusDays(on, 1)) {
    const works = week.days.includes(dayOfWeek(on));
    const held = byDay.get(on);
    if (!works && !held) {
      skipped = days.length > 0;
      // A week without a single working day would never end.
      if (!week.days.length) break;
      continue;
    }
    days.push({ on, after: skipped, items: [...(held ?? [])].sort((a, b) => a.from - b.from || a.to - b.to) });
    skipped = false;
    if (works) working += 1;
  }
  const all = days.flatMap((d) => d.items);
  const first = Math.min(minutes(week.from), ...all.map((i) => i.from));
  const last = Math.max(minutes(week.to), ...all.map((i) => i.to));
  return { days, from: Math.floor(first / 60) * 60, to: Math.ceil(last / 60) * 60 };
}

/** Where the next days begin: the day after the last one shown. */
export const nextFrom = ({ days }: Ahead): string => plusDays(days.at(-1)!.on, 1);

/** The first day of the `count` working days that end before `from`, and never before today. */
export function soonerFrom(from: string, today: string, count: number, week: MeetingsHome['week']): string {
  let on = from;
  for (let working = 0; working < count && on > today; ) {
    on = plusDays(on, -1);
    if (week.days.includes(dayOfWeek(on))) working += 1;
  }
  return on < today ? today : on;
}

/* ---------------------------------------------------------------- where everything lies */

export interface Laid {
  height: number;
  hours: { at: number; x: number }[];
  rows: { on: string; y: number; h: number; items: LaidItem[] }[];
}
export interface LaidItem {
  id: string;
  /** The mark, at its true place and length. */
  mark: { x: number; w: number; y: number; h: number; /** The hour it begins has room in it. */ says: boolean };
  /** Its name, after the mark or before it. In a narrow drawing it stands under it, over the whole width. */
  label: { x: number; w: number; y: number; side: 'after' | 'before' | 'under' };
}

export interface Room {
  /** Of the hours alone, without the column of days. */
  width: number;
  /** The reader's text size. */
  scale: number;
  /** How wide a name is when it is written out. */
  widthOf: (text: string) => number;
}

/** From this much on, names stand beside their marks. */
const WIDE = 620;
const EMPTY = 32;
const LANE = 52;
const AIR = 6;
const GAP = 10;
/** The least and the most of a name beside its mark. */
const LEAST = 150;
const MOST = 420;
/** What the hour needs inside a mark. */
const HOUR = 52;
/** Between two weeks. */
export const WEEK = 18;
const THIN = { mark: 16, label: 46 };

export const isWide = ({ width, scale }: Pick<Room, 'width' | 'scale'>): boolean => width / scale >= WIDE;

export function layAhead({ days, from, to }: Ahead, room: Room): Laid {
  const { width, scale, widthOf } = room;
  const wide = isWide(room);
  const x = (at: number) => ((at - from) / (to - from)) * width;
  const whole = (to - from) / 60;
  // An hour's name needs about 44 beside the next one.
  const every = [1, 2, 3, 4].find((n) => (width / whole) * n >= 46 * scale) ?? 6;
  const hours = Array.from({ length: Math.floor(whole / every) + 1 }, (_, i) => ({ at: from + i * every * 60, x: x(from + i * every * 60) }));
  let y = 0;
  const rows = days.map(({ on, after, items }) => {
    if (after) y += WEEK;
    const top = y;
    let h = EMPTY * scale;
    let laid: LaidItem[] = [];
    if (items.length && wide) {
      const lanes: number[] = [];
      laid = items.map((item) => {
        const [start, end] = [x(item.from), Math.max(x(item.to), x(item.from) + 12)];
        const wants = Math.min(MOST * scale, Math.max(widthOf(item.name), widthOf(item.note)) + 4);
        const [behind, ahead] = [width - end - GAP, start - GAP];
        const side = behind >= Math.min(wants, LEAST * scale) || behind >= ahead ? ('after' as const) : ('before' as const);
        const w = Math.max(0, Math.min(wants, side === 'after' ? behind : ahead));
        const [s, e] = side === 'after' ? [start, end + GAP + w] : [start - GAP - w, end];
        let lane = lanes.findIndex((taken) => taken + 16 <= s);
        if (lane < 0) lane = lanes.push(0) - 1;
        lanes[lane] = e;
        const at = top + AIR + lane * LANE * scale;
        const tall = (LANE - 8) * scale;
        return { id: item.id, mark: { x: start, w: end - start, y: at, h: tall, says: end - start >= HOUR * scale }, label: { x: side === 'after' ? end + GAP : start - GAP - w, w, y: at, side } };
      });
      h = lanes.length * LANE * scale + AIR * 2 - 8;
    } else if (items.length) {
      const base = top + AIR + THIN.mark + 8;
      laid = items.map((item, i) => ({ id: item.id, mark: { x: x(item.from), w: Math.max(6, x(item.to) - x(item.from)), y: top + AIR, h: THIN.mark, says: false }, label: { x: 0, w: width, y: base + i * THIN.label * scale, side: 'under' } }));
      h = AIR * 2 + THIN.mark + 8 + items.length * THIN.label * scale;
    }
    y += h;
    return { on, y: top, h, items: laid };
  });
  return { height: y, hours, rows };
}
