import { round } from '../../geometry';
import { dayNumber, monthStarts } from '../../time';
import { ticks } from '../marks';
import { down, type Shape } from '../shapes';
import { monthKey, sizeIn, type WorkPlace, type WorkRoom } from './room';

export interface RulerData {
  today: number;
  /** The first day that can be given: tomorrow, unless it is said. The ruler begins at today, or there where that is earlier. */
  first?: number;
  last: number;
  /** The day under the mark; null while none is given, and the ruler then rests with today at its start. */
  value: number | null;
  isOff: (day: number) => boolean;
  /** Dates the app holds. */
  notes: readonly number[];
}

/** While the days move under the mark: the one in the middle, which may be a part of a day, and how many days more are laid past each end, ready to come in. */
export interface RulerMoving {
  centre: number;
  more: number;
}
/** Some words of the ruler and how strongly they are seen, from 0 to 1: as they come in or go out at an end they do so over the width of a day. */
export interface RulerWord extends WorkPlace {
  seen: number;
}

/**
 * The day ruler (docs/ui/house-style.md 6.3): the days move under one mark. The keys of its words: `today`, `day:<n>`
 * for the first day of each working week, `note:<i>` by its place in `notes`, and the months.
 */
export interface RulerLaid {
  height: number;
  shapes: Shape[];
  /** The mark the days move under, where a day is given. */
  hand: Shape | null;
  places: WorkPlace[];
  numbers: number[];
  months: number[];
}

/** A day's width: 12, and wider once the reader's text is past 1.25, so that its numbers still have room. */
export const rulerPitch = (scale: number): number => round(12 * Math.max(1, scale * 0.8));

/** The day in the middle of the ruler. */
export function rulerCentre(room: Pick<WorkRoom, 'width' | 'scale'>, data: Pick<RulerData, 'today' | 'value'>): number {
  return data.value ?? data.today + Math.floor((room.width / 2 - 2) / rulerPitch(room.scale));
}

/** The first day that can be given is tomorrow. */
export const withinRuler = (day: number, data: Pick<RulerData, 'today' | 'first' | 'last'>): number => Math.max(data.first ?? data.today + 1, Math.min(data.last, day));

/** The day at `x` from the reading side. The one in the middle may be a part of a day, while they are on their way. */
export function dayOnRuler(x: number, room: Pick<WorkRoom, 'width' | 'scale'>, data: Pick<RulerData, 'today' | 'first' | 'last' | 'value'>): number {
  return withinRuler(Math.round(rulerCentre(room, data) + (x - room.width / 2) / rulerPitch(room.scale)), data);
}

/** The day a working week starts on, 0 being Sunday: the first working day after a day off, as most of the coming weeks have it. */
export function weekStart(today: number, isOff: (day: number) => boolean): number {
  const works = Array.from({ length: 7 }, (_, i) => {
    const first = today + ((i - weekday(today) + 7) % 7);
    return [0, 1, 2, 3, 4, 5, 6].filter((week) => !isOff(first + week * 7)).length > 3;
  });
  const start = works.findIndex((on, i) => on && !works[(i + 6) % 7]);
  return Math.max(0, start);
}

const weekday = (day: number): number => new Date(day * 86_400_000).getUTCDay();

export function layRuler(room: WorkRoom, data: RulerData): RulerLaid {
  const { width: w, small: s } = room;
  const centre = rulerCentre(room, data);
  const words = rulerWords(room, data, { centre, more: 0 }).filter(({ seen }) => seen === 1);
  const days = (kind: string) => words.filter(({ key }) => key.startsWith(kind)).map(({ key }) => key.slice(kind.length));
  const y = lineOf(room, data);
  return {
    height: y + 9 + 2 * s,
    shapes: rulerDays(room, data, { centre, more: 0 }),
    hand: data.value === null ? null : { d: down(w / 2, y - 34, y + 2), line: 'ink', width: 4, round: true },
    places: words.map(({ seen: _, ...place }) => place),
    numbers: days('day:').map(Number),
    months: days('month:').map(dayNumber),
  };
}

/** Large text gives the dates that matter a line of their own under today's word, whatever is in view, so that the ruler never changes its height while the days are moved. */
const linesOf = (room: WorkRoom, data: RulerData) => (room.scale >= 1.5 && data.notes.length > 0 ? 2 : 1);
/** The line the days stand on. */
const lineOf = (room: WorkRoom, data: RulerData) => linesOf(room, data) * room.small + 8 + 34;
/** The day the ruler begins with. */
const beginOf = (data: RulerData) => Math.min(data.today, data.first ?? data.today);
/** Where a day stands. */
const placeIn = (room: WorkRoom, centre: number) => (day: number) => room.width / 2 + (day - centre) * rulerPitch(room.scale);

/** The days themselves, from one end to the other and `more` past each. */
export function rulerDays(room: WorkRoom, data: RulerData, { centre, more }: RulerMoving): Shape[] {
  const at = placeIn(room, centre);
  const y = lineOf(room, data);
  const past = more * rulerPitch(room.scale);
  const reach = Math.ceil(room.width / 2 / rulerPitch(room.scale)) + 1 + more;
  const middle = Math.round(centre);
  return Array.from({ length: reach * 2 + 1 }, (_, i) => middle - reach + i)
    .filter((day) => day >= beginOf(data) && day <= data.last && at(day) >= 1 - past && at(day) <= room.width - 1 + past)
    .map((day) => (day === data.today ? { d: down(at(day), y - 34, y), line: 'today', width: 2.5, round: true } : ticks(1, at(day) - 1, y, data.notes.includes(day) ? { kind: 'past' } : { kind: 'plan', off: () => data.isOff(day) })));
}

const between = (n: number) => Math.min(1, Math.max(0, n));

/**
 * The words of the days in view and of `more` past each end. With a whole day in the middle each of them is there or it isn't.
 * On the way from one day to the next they follow the days, but for the month in view, which waits at the start for the next one.
 */
export function rulerWords(room: WorkRoom, data: RulerData, { centre, more }: RulerMoving): RulerWord[] {
  const { width: w, scale: k, small: s } = room;
  const size = sizeIn(room);
  const pitch = rulerPitch(k);
  const at = placeIn(room, centre);
  const y = lineOf(room, data);
  // Where days stand while one of them is in the middle: the nearest of these places inside an end, and the one outside it.
  const inside = (x: number) => w / 2 + Math.ceil((x - w / 2) / pitch - 1e-6) * pitch;
  const from = (x: number, least: number) => between(round((x - inside(least)) / pitch + 1));
  const upTo = (x: number, most: number) => from(w - x, w - most);
  const reach = Math.ceil(w / 2 / pitch) + 1 + more;
  const [first, last] = [Math.max(beginOf(data), Math.round(centre) - reach), Math.min(data.last, Math.round(centre) + reach)];
  const words: RulerWord[] = [];

  const opens = weekStart(data.today, data.isOff);
  const edge = 11 * k + 1e-3;
  for (let day = first + ((opens - weekday(first) + 7) % 7); day <= last; day += 7)
    if (day !== data.today) words.push({ key: `day:${day}`, s: at(day), y: y + 7, w: 40 * k, a: 'mid', silent: true, seen: from(at(day), edge) * upTo(at(day), w - edge) });

  // The month in view is always named at the start, so a day's number is never read without its month.
  const start = inside(1);
  const months = [monthStarts(first - 31, first).at(-1)!, ...monthStarts(first, last)];
  for (const [i, month] of months.entries()) {
    const key = monthKey(month);
    const { width } = size(key);
    const own = at(Math.max(month, beginOf(data)));
    const place = Math.max(start, own);
    const next = months[i + 1] === undefined ? Infinity : at(months[i + 1]!);
    const room = own >= start ? Number(next > w - 1 || place + width + 8 <= next) : from(next, place + width + 8);
    words.push({ key, s: place, y: y + 9 + s, w: 70 * k, silent: true, seen: room * upTo(place, Math.min(w - 1, w - width)) });
  }

  // Today's word and the dates that matter share one line, each as near its own day as the one before it allows.
  const heads = [{ key: 'today', day: data.today }, ...data.notes.map((day, i) => ({ key: `note:${i}`, day }))].filter(({ day }) => day >= first && day <= last).sort((a, b) => a.day - b.day);
  /** Where a line is free from: `past` the place of this day, as much of it as is still seen. */
  const taken: ({ day: number; past: number; seen: number } | null)[] = [null, null];
  for (const { key, day } of heads) {
    const { width } = size(key);
    const line = key === 'today' ? 0 : linesOf(room, data) - 1;
    const before = taken[line];
    const own = Math.min(at(day), w - width);
    const free = before ? (at(before.day) + before.past) * before.seen : 0;
    // Where there is no room left its day still stands taller, and the words are said by the slider.
    const fits = before ? upTo(at(before.day), w - width - before.past) : 1;
    const seen = from(at(day), 1) * upTo(at(day), w - 1) * fits;
    words.push({ key, s: Math.max(0, own, free), y: line * s, w: Math.min(w, 320 * k), seen });
    if (seen > 0) taken[line] = before && free > own ? { ...before, past: before.past + width + 10 } : { day, past: own - at(day) + width + 10, seen };
  }
  return words;
}

