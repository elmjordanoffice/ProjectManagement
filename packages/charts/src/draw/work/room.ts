import { marks } from '@almodeer/tokens';
import { estimateTextWidth } from '../../geometry';
import { isoOfDay, monthStarts } from '../../time';
import { countable, spanBar, ticks, type MarkTone } from '../marks';
import { across, down, type DayScale, type Shape } from '../shapes';

/**
 * What the drawings of people and work share: the room they are given, the places of their words, the axis of months,
 * the today line and the days of a span. Every place is counted from the reading side (`Shape`).
 */

/** What a drawing knows before it is laid out. Words that haven't been measured yet count as nothing, and the drawing is laid out again once they have. */
export interface WorkRoom {
  width: number;
  /** The reader's text size, 1 being the usual. */
  scale: number;
  /** One line of the note style and one of the small, as tall as the reader has them. */
  note: number;
  small: number;
  /** How large a label's words came out, by its key. */
  sizeOf: (key: string) => { width: number; height: number } | undefined;
}

/** Where some words stand. Whoever draws them has the words, by the key. */
export interface WorkPlace {
  key: string;
  /** Where they are held, from the reading side, and from the top. */
  s: number;
  y: number;
  /** The width they may take. */
  w: number;
  /** Where `s` falls in that width. */
  a?: 'start' | 'mid' | 'end';
  /** `y` is their middle, however many lines they take. */
  mid?: boolean;
  /** For the eye alone: the picture's sentence has it. */
  silent?: boolean;
}

export const sizeIn = (room: WorkRoom) => (key: string) => room.sizeOf(key) ?? { width: 0, height: 0 };

export const thin = { line: 'planned', width: marks.line.contract } as const;

/** The least that still tells one tick from the next. */
const CLOSEST = 3;

/**
 * The days of a span from `x`, standing on the line `y`: a tick a day while they can be counted, a bar of the same
 * length past that. So whatever the number, what is drawn is as long as the days it says, at `per` a day.
 */
export function daysOf(count: number, x: number, y: number, { per, tone = 'ink', off }: { per: number; tone?: MarkTone; off?: (index: number) => boolean }): Shape[] {
  if (count <= 0) return [];
  if (!countable(count) || per < CLOSEST) return [spanBar(x, x + count * per, y - marks.tick.tall / 2, { tone, height: marks.bar.thick })];
  return [ticks(count, x, y, { tone, pitch: per, ...(off ? { off } : {}) })];
}

/** Whether days stand far enough apart to be counted, at `per` a day. */
export const canCount = (count: number, per: number): boolean => countable(count) && per >= CLOSEST;

export interface Months {
  /** What a label may cover. */
  shapes: Shape[];
  places: WorkPlace[];
}

/** The key of a month's name, by its first day. */
export const monthKey = (day: number): string => `month:${isoOfDay(day)}`;

/**
 * The one axis of a drawing: a strip at `y`, a line of small words tall. Every month has a tick with its name beside it
 * while all of them have room; else every second one is marked and named, or every third, always evenly, and none is
 * marked without its name. `lines` is the height that month lines start from: only a drawing whose words stand in
 * columns of their own asks for them, because a line never runs through a word.
 */
export function monthAxis(room: WorkRoom, days: DayScale, from: number, to: number, y: number, monthName: (day: number) => string, { edge = Infinity, lines }: { edge?: number; lines?: number } = {}): Months {
  // A calendar that opens on the first of a month names that month too.
  const all = monthStarts(from - 1, to - 1).map((day) => ({ day, x: days.at(day), w: room.sizeOf(monthKey(day))?.width ?? estimateTextWidth(monthName(day), 13 * room.scale) }));
  const fits = (each: number) => all.every((m, i) => i % each !== 0 || i + each >= all.length || m.x + 5 + m.w + 8 <= all[i + each]!.x);
  const each = [1, 2, 3, 4].find(fits) ?? 6;
  const shown = all.filter((m, i) => i % each === 0 && m.x + 5 + m.w <= edge);
  return {
    shapes: shown.flatMap((m) => [
      { d: down(m.x, y + 3, y + 15 * room.scale), line: 'planned', width: 1 } as const,
      ...(lines === undefined ? [] : [{ d: down(m.x, lines, y + 3), line: 'hair', width: marks.line.hair } as const]),
    ]),
    places: shown.map((m) => ({ key: monthKey(m.day), s: m.x + 5, y, w: 130 * room.scale, silent: true })),
  };
}

const todayLine = { line: 'today', width: 2, round: true } as const;

/** Today: a blue line with its word at its head. It stops short of the axis, so it never crosses a month's name. */
export function todayMark(room: WorkRoom, x: number, top: number, bottom: number, { a = 'mid', wordY = Math.max(0, top - room.small - 4) }: { a?: 'start' | 'mid' | 'end'; wordY?: number } = {}): { shape: Shape; place: WorkPlace } {
  // The word stands wholly inside the drawing, whichever edge the line is near.
  const half = (room.sizeOf('today')?.width ?? 0) / 2;
  const side = a === 'mid' && x - half < 0 ? 'start' : a === 'mid' && x + half > room.width ? 'end' : a;
  return { shape: { d: down(x, top, bottom), ...todayLine }, place: { key: 'today', s: side === 'start' ? Math.max(0, x - 1) : side === 'end' ? Math.min(room.width, x + 1) : x, y: wordY, w: 80 * room.scale, a: side } };
}

/**
 * On a phone the names stand across the whole width, so today is a tick at the head, under its word, and one at the
 * axis: a line cut at every row would read as a forecast. The rows start 10 under the word. Where a month's name
 * stands in its way, the tick at the axis stops above it.
 */
export function todayEnds(room: WorkRoom, x: number, base: number, months: readonly WorkPlace[]): { shapes: Shape[]; place: WorkPlace } {
  const head = todayMark(room, x, room.small + 3, room.small + 8, { wordY: 0 });
  const met = months.some((m) => x > m.s - 5 && x < m.s + m.w - 5);
  return { shapes: [head.shape, { d: down(x, base - 5, met ? base - 1 : base + 15 * room.scale), ...todayLine }], place: head.place };
}

/** A wait that was lived through: one grey bar, the same mark wherever a wait is drawn. */
export function livedBar(from: number, to: number, y: number): Shape {
  const { d } = spanBar(from, to, y, { height: marks.bar.thick });
  return { d, fill: 'planned' };
}

/**
 * The rows a drawing shows: all of them up to `most`; past it, those that move go-live before the rest, in their own
 * order, and how many are left for the list.
 */
export function fewRows<R extends { drives?: boolean | undefined }>(rows: readonly R[], cap: { all: number; kept: number }): { shown: R[]; left: number } {
  if (rows.length <= cap.all) return { shown: [...rows], left: 0 };
  const kept = new Set([...rows.filter((r) => r.drives), ...rows.filter((r) => !r.drives)].slice(0, cap.kept));
  return { shown: rows.filter((r) => kept.has(r)), left: rows.length - kept.size };
}

/** A dotted line where something was planned. With no room for it, it is a line of no length. */
export const trace = (from: number, to: number, y: number): Shape => ({ d: across(from, Math.max(from, to), y), ...thin, dash: '1.5 3' });

/** A dashed line that begins and ends with a whole dash: a crumb of one reads as a mark of its own. */
export function dashes(from: number, to: number, y: number, tone: MarkTone): Shape {
  const [on, off] = [4, 3];
  const length = Math.max(0, to - from);
  const count = Math.max(1, Math.round((length + off) / (on + off)));
  const k = length / (count * (on + off) - off);
  return { d: across(from, from + length, y), line: tone, width: 1.5, dash: `${(on * k).toFixed(3)} ${(off * k).toFixed(3)}` };
}

/** Words hung on marks that stand close: each as near its own mark as the one before it allows, and all of them inside the drawing. `ats` are their middles. */
export function apart(ats: readonly number[], widths: readonly number[], width: number, gap = 8): number[] {
  const out = ats.map((x, i) => Math.max(x, widths[i]! / 2));
  for (let i = 1; i < out.length; i += 1) out[i] = Math.max(out[i]!, out[i - 1]! + (widths[i - 1]! + widths[i]!) / 2 + gap);
  let edge = width;
  for (let i = out.length - 1; i >= 0; i -= 1) {
    out[i] = Math.min(out[i]!, edge - widths[i]! / 2);
    edge = out[i]! - widths[i]! / 2 - gap;
  }
  return out;
}
