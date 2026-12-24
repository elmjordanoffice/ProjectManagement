import { round } from '../../geometry';
import { monthStarts } from '../../time';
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

/** The day at `x` from the reading side. */
export function dayOnRuler(x: number, room: Pick<WorkRoom, 'width' | 'scale'>, data: Pick<RulerData, 'today' | 'first' | 'last' | 'value'>): number {
  return withinRuler(rulerCentre(room, data) + Math.round((x - room.width / 2) / rulerPitch(room.scale)), data);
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
  const { width: w, scale: k, small: s } = room;
  const size = sizeIn(room);
  const pitch = rulerPitch(k);
  const middle = w / 2;
  const centre = rulerCentre(room, data);
  const at = (day: number) => middle + (day - centre) * pitch;
  // Large text gives the dates that matter a line of their own under today's word, whatever is in view, so that the
  // ruler never changes its height while the days are moved.
  const lines = k >= 1.5 && data.notes.length > 0 ? 2 : 1;
  const y = lines * s + 8 + 34;
  const reach = Math.ceil(middle / pitch) + 1;
  const days = Array.from({ length: reach * 2 + 1 }, (_, i) => centre - reach + i).filter((day) => day >= Math.min(data.today, data.first ?? data.today) && day <= data.last && at(day) >= 1 && at(day) <= w - 1);
  const shapes: Shape[] = [];
  const places: WorkPlace[] = [];
  const opens = weekStart(data.today, data.isOff);
  const numbers: number[] = [];
  for (const day of days) {
    if (day === data.today) shapes.push({ d: down(at(day), y - 34, y), line: 'today', width: 2.5, round: true });
    else shapes.push(ticks(1, at(day) - 1, y, data.notes.includes(day) ? { kind: 'past' } : { kind: 'plan', off: () => data.isOff(day) }));
    if (day !== data.today && weekday(day) === opens && at(day) > 11 * k && at(day) < w - 11 * k) numbers.push(day);
  }
  places.push(...numbers.map((day): WorkPlace => ({ key: `day:${day}`, s: at(day), y: y + 7, w: 40 * k, a: 'mid', silent: true })));

  // The month in view is always named at the start, so a day's number is never read without its month.
  const first = days[0] ?? centre;
  const names = [first, ...monthStarts(first, days[days.length - 1] ?? centre)];
  const months = names.filter((day, i) => {
    const wide = size(monthKey(day)).width;
    return at(day) + wide <= w && (i > 0 || names[1] === undefined || at(day) + wide + 8 <= at(names[1]));
  });
  places.push(...months.map((day): WorkPlace => ({ key: monthKey(day), s: Math.max(0, at(day)), y: y + 9 + s, w: 70 * k, silent: true })));

  // Today's word and the dates that matter share one line, each as near its own day as the one before it allows.
  const free = [0, 0];
  const heads = [...(days.includes(data.today) ? [{ key: 'today', day: data.today }] : []), ...data.notes.map((day, i) => ({ key: `note:${i}`, day })).filter(({ day }) => days.includes(day))].sort((a, b) => a.day - b.day);
  for (const { key, day } of heads) {
    const { width } = size(key);
    const line = key === 'today' ? 0 : lines - 1;
    const s0 = Math.max(free[line]!, Math.min(at(day), w - width));
    // Where there is no room left its day still stands taller, and the words are said by the slider.
    if (s0 + width > w) continue;
    places.push({ key, s: Math.max(0, s0), y: line * s, w: Math.min(w, 320 * k) });
    free[line] = s0 + width + 10;
  }
  return { height: y + 9 + 2 * s, shapes, hand: data.value === null ? null : { d: down(middle, y - 34, y + 2), line: 'ink', width: 4, round: true }, places, numbers, months };
}

