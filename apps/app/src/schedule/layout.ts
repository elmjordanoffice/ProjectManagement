/** Where everything of the Schedule's drawing stands, worked out for all its rows before any is drawn. */
import { dayScale, ganttAxis, ganttRange, ganttUntil, ganttWords, type DayScale, type GanttAxis, type GanttMarks, type GanttReading, type GanttTold, type GanttWords, type Shape } from '@almodeer/charts';
import { keepTogether, type SayPart } from '@almodeer/i18n';
import { barMarks } from './barMarks';
import { linesIn, type Faces } from './type';
import type { Saying, ScheduleRow } from './work';

export type Zoom = 'fit' | 'months' | 'weeks';

/** Text from this size on leaves a phone's bar room for less. */
export const LARGE = 1.4;
/** Points to a day. */
const PER: Record<Exclude<Zoom, 'fit'>, number> = { months: 5.2, weeks: 13 };
/** Before the first day of what is seen, once the drawing opens at today. */
export const BEFORE_TODAY = 160;

export interface Ground {
  scale: DayScale;
  from: number;
  to: number;
  width: number;
  today: number;
  /** Where the contract's day ends and today begins, as lines down the drawing. */
  contractX: number | null;
  todayX: number;
  axis: GanttAxis;
}

const perOf = (zoom: Zoom): number => (zoom === 'fit' ? 0 : PER[zoom]);

/** The first day of the drawing and the one it ends before, once every row has room for what it must say. */
export function rangeOf(days: readonly number[], today: number, contract: number | null, room: number, zoom: Zoom, told: readonly GanttTold[]): readonly [from: number, to: number] {
  const range = ganttRange(contract === null ? days : [...days, contract], today);
  return [range[0], ganttUntil(range, told, room, perOf(zoom))];
}

export function groundOf([from, to]: readonly [from: number, to: number], today: number, contract: number | null, room: number, zoom: Zoom, nameWidth: (day: number, year: boolean) => number): Ground {
  const width = Math.round(Math.max(room, perOf(zoom) * (to - from)));
  const scale = dayScale(from, to, 0, width);
  return { scale, from, to, width, today, contractX: contract === null ? null : scale.at(contract + 1), todayX: scale.at(today), axis: ganttAxis(scale, from, to, zoom === 'weeks', nameWidth) };
}

/** Where the drawing stands when it opens: at its start while all of it is seen, else a little before today. */
export const opensAt = (ground: Ground, zoom: Zoom): number => (zoom === 'fit' ? 0 : Math.max(0, ground.todayX - BEFORE_TODAY));

export interface Drawn {
  marks: GanttMarks;
  /** What stands on a day of its own whatever the bar does: the contract's date, or the plan's own. */
  stays: Shape[];
  words: (GanttWords & { parts: SayPart[] }) | null;
}

export interface Drawing {
  ground: Ground;
  height: number;
  reading: GanttReading;
  path: boolean;
  baseline: boolean;
  faces: Faces;
  /** What a row can say, from its whole to its least. */
  sayings: (row: ScheduleRow) => Saying[];
}

const wideIn = (faces: Faces, parts: readonly SayPart[]) => parts.reduce((sum, part) => sum + faces.wide(part.words, 'small', part.weight ?? '400'), 0) + 6;

/** The days a row's marks take and the least it must say, from which the drawing knows how far to go on. Null where it must say nothing. */
export function toldOf(row: ScheduleRow, { reading, today, faces, sayings }: Pick<Drawing, 'reading' | 'faces' | 'sayings'> & { today: number }): GanttTold | null {
  const { from, to, now, began, dues, own, late, done, kind } = row.work;
  if (kind === 'phase' || done) return null;
  const least = sayings(row).findLast((one) => one.state);
  if (!least) return null;
  const next = reading === 'today' ? now : null;
  const owed = [...dues, ...(own === null ? [] : [own])];
  return { from: Math.min(from, began ?? from, ...owed), to: Math.max((next?.[1] ?? to) + 1, late && !next ? today : 0, ...owed.map((day) => day + 1)), width: wideIn(faces, least.parts) };
}

/** One row of the drawing. */
export function drawRow(row: ScheduleRow, { ground, height, reading, path, baseline, faces, sayings }: Drawing): Drawn {
  const { scale, width, contractX, todayX, today } = ground;
  const { marks, stays } = barMarks(row.work, row.task.proposed ?? false, scale, height / 2, { reading, today, path, baseline, reach: Math.min(9, height / 4) });
  // On two lines "9 days late" goes to the second whole, after its date.
  const says = sayings(row).map((one) => ({ ...one, parts: one.parts.map((part) => (part.tone === 'lateInk' ? { ...part, words: part.words.replaceAll(' ', '\u00A0') } : part)) }));
  if (!says.length) return { marks, stays, words: null };
  const wide = (text: string) => faces.wide(text, 'small', '600');
  const line = faces.of('small', '500', faces.locale).lineHeight;
  const tall = height >= line * 2 + 6;
  const measured = says.map(({ parts, state }) => {
    const whole = wideIn(faces, parts);
    if (!tall || !state) return { width: whole, narrow: whole, state };
    const text = keepTogether(parts.map((part) => part.words).join(''));
    const least = Math.max(...text.split(' ').map(wide)) + 6;
    const pair = [whole * 0.58, whole * 0.66, whole * 0.75].find((w) => w >= least && linesIn(text, w - 6, wide) <= 2);
    return { width: whole, narrow: pair ?? whole, state };
  });
  const put = ganttWords(measured, marks, { width, keep: contractX === null ? [todayX] : [todayX, contractX], tall });
  return { marks, stays, words: put ? { ...put, parts: says[put.say]!.parts } : null };
}

/** The pane of names is as wide as the longest of them and no narrower than `least`, so that none is cut where there is room; past `most` they take two lines. */
export function paneOf(rows: readonly ScheduleRow[], faces: Faces, { least, most, before, indent }: { least: number; most: number; before: number; indent: (row: ScheduleRow) => number }): number {
  const longest = Math.max(
    least,
    ...rows.map((row) => faces.wide(row.task.name, 'note', row.phase ? '600' : '500') + indent(row) + (row.phase ? 20 + 96 : before + (row.task.commentCount ? 38 : 0))),
  );
  return Math.min(Math.round(most), Math.ceil(longest) + 18);
}
