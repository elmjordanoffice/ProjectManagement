import { contractDay, diamond } from '../marks';
import { across, dashes, dayScale, down, type Shape } from '../shapes';
import type { WorkPlace, WorkRoom } from '../work';
import { monthKey } from '../work/room';
import { ganttAxis } from './gantt';

/**
 * Will it be ready in time? Releases on one line of time (docs/delivery-and-agile.md section 8.4): the post is the day its
 * milestone is due, the dashes from today are the work still to come, and the diamond at their end is the day it is likely
 * done. What of the dashes lies past the post is red. The likely day is said over the line and the due one under it, so the
 * two never run into each other however close the days are.
 */

export interface DueRow {
  id: string;
  due: number | null;
  /** The day it is likely done; nothing while that can't be said yet, or once it was handed over. */
  likely: number | null;
  delivered: number | null;
}

export interface DuesData {
  today: number;
  rows: readonly DueRow[];
  nameWidth: (day: number, year: boolean) => number;
}

export interface DuesLayout {
  height: number;
  under: Shape[];
  over: Shape[];
  /** `today`, `month:<day>`, `basis` (what the likely days rest on) while there are any, and for each row `name:`, `at:` (its likely day, or the day it was handed over), `due:` and `none:` (why it has no such day) before its id. */
  places: WorkPlace[];
  /** Where each row stands, for what is pressed. */
  rows: { id: string; y: number; height: number }[];
}

/** The width beside the line where the names stand, and the width under which they stand over it. */
const NAMES = 230;
const NARROW = 620;
const PAD = 14;
/** From the line to the words over and under it. */
const CLEAR = 10;

/** The days the line has to hold: from the first of a month to a while past the last of them. */
export function duesSpan(today: number, rows: readonly DueRow[]): { from: number; to: number } {
  const days = [today, ...rows.flatMap(({ due, likely, delivered }) => [due, likely, delivered].filter((day): day is number => day !== null))];
  const first = new Date(Math.min(...days) * 86_400_000).toISOString().slice(0, 8);
  return { from: Date.parse(`${first}01T00:00:00Z`) / 86_400_000, to: Math.max(today + 42, ...days) + 14 };
}

export function layDues(room: WorkRoom, { today, rows, nameWidth }: DuesData): DuesLayout {
  const { width, small, sizeOf } = room;
  const beside = width >= NARROW && room.scale < 1.6;
  const start = beside ? NAMES : 0;
  const { from, to } = duesSpan(today, rows);
  const scale = dayScale(from, to, start + 8, width - 8);
  const middle = (day: number) => scale.at(day) + scale.per / 2;
  const size = (key: string, or: number, lines = 1) => sizeOf(key) ?? { width: or, height: small * lines };
  const under: Shape[] = [];
  const over: Shape[] = [];
  const places: WorkPlace[] = [];
  const now = scale.at(today);
  // On a phone what the days rest on has a line of its own, over today's.
  const based = rows.some(({ likely }) => likely !== null);
  const head = based && !beside ? size('basis', 160).height + 4 : 0;
  // Beside the line it has the names' width, and with large letters stands on two lines there.
  const top = Math.max(head + small * 2 + 6, based && beside ? small + size('basis', 160).height + 5 : 0);

  /** Words at a mark: at its middle, kept in the drawing and on the mark's own side of today. */
  const put = (key: string, x: number, y: number, or: number): void => {
    const { width: wide } = size(key, or);
    const [least, most] = x >= now ? [now + 8, width - wide] : [start, now - 8 - wide];
    places.push({ key, s: Math.max(start, Math.min(Math.max(x - wide / 2, least), Math.max(most, start))), y, w: width - start });
  };

  let y = top;
  const placed = rows.map((row) => {
    const name = size(`name:${row.id}`, 200, 2);
    const said = row.delivered ?? row.likely;
    // Over the line stands the day, or why there is none yet; under it the day it is due.
    const upper = `${said === null ? 'none' : 'at'}:${row.id}`;
    const [above, below] = [size(upper, 140).height, row.due === null ? 0 : size(`due:${row.id}`, 140).height];
    const marks = above + below + 2 * CLEAR + 4;
    const height = Math.ceil(PAD * 2 + (beside ? Math.max(name.height, marks) : name.height + 10 + marks));
    const line = beside ? y + PAD + Math.max(0, (height - 2 * PAD - marks) / 2) + above + CLEAR + 2 : y + PAD + name.height + 10 + above + CLEAR + 2;
    places.push(beside ? { key: `name:${row.id}`, s: 0, y: y + height / 2, w: NAMES - 24, mid: true, silent: true } : { key: `name:${row.id}`, s: 0, y: y + PAD, w: width, silent: true });
    const [post, end] = [row.due === null ? null : middle(row.due), said === null ? null : middle(said)];
    if (post !== null) {
      over.push(contractDay(post, line - 1, 12));
      put(`due:${row.id}`, post, line + CLEAR + 3, 140);
    }
    if (row.delivered !== null) over.push(...diamond('met', end!, line, { r: 7 }));
    else if (end !== null) {
      const late = row.due !== null && row.likely! > row.due;
      const stop = end - 10;
      const cut = late ? Math.min(Math.max(post!, now), stop) : stop;
      if (cut - now > 8) under.push(...dashes(now + 3, cut - (late ? 3 : 0), line, [6, 5], { line: 'ink', width: 2 }));
      if (late && stop - cut > 6) under.push(...dashes(cut + 3, stop, line, [6, 5], { line: 'late', width: 2 }));
      over.push(...diamond('forecast', end, line, { r: 7, tone: late ? 'late' : 'ink' }));
    }
    put(upper, end ?? now, line - CLEAR - 2 - above, 140);
    under.push({ d: across(0, width, y + height), line: 'hair', width: 1 });
    const laid = { id: row.id, y, height, line };
    y += height;
    return laid;
  });

  const { lines, names } = ganttAxis(scale, from, to, false, nameWidth);
  under.unshift(...lines.map(({ x }): Shape => ({ d: down(x, top, y), line: 'hair', width: 1 })), { d: across(0, width, top), line: 'planned', width: 1 });
  places.push(...names.filter(({ day, x, year }) => (day !== from || nameWidth(day, year) < 30 * scale.per) && (now < x || now > x + nameWidth(day, year) + 4)).map(({ x, day, year, room: w }): WorkPlace => ({ key: monthKey(day, year), s: x + 4, y: head + small + 1, w, silent: true })));
  if (based) places.push({ key: 'basis', s: 0, y: beside ? small + 1 : 0, w: beside ? NAMES - 24 : width });
  // Where the names stand over the line, today passes under them.
  const passed = beside ? [[head + small + 2, y] as const] : [[head + small + 2, top] as const, ...placed.map(({ line, y: from, height }) => [line - 13, from + height] as const)];
  over.push(...passed.map(([a, b]): Shape => ({ d: down(now, a, b), line: 'today', width: 2 })));
  const word = size('today', 40).width;
  places.push({ key: 'today', s: Math.min(Math.max(start, now - word / 2), width - word), y: head, w: 80 * room.scale, silent: true });
  return { height: y + 1, under, over, places, rows: placed.map(({ id, y, height }) => ({ id, y, height })) };
}
