import { most } from '@almodeer/tokens';
import { diamond, touching } from '../marks';
import { across, dashes, dayScale, type Shape } from '../shapes';
import { monthAxis, sizeIn, todayMark, type WorkPlace, type WorkRoom } from './room';

/**
 * What the contract promised and where each date lands: a row a date, its words over its own line, and one calendar for
 * all of them, so the length of every slip can be compared. The contract's diamond is whole, or two while it gives two
 * dates; the days between it and the landing are red and dashed; a date that was met stands solid on its day. One that was
 * delivered and waits stands on its day as an outline, with ink from the date promised: how late it was is over.
 */
export interface SlipsRow {
  id: string;
  due: number;
  or: number | null;
  /** Where it lands; null where the reader reads no forecast, or there is none. */
  lands: number | null;
  met: number | null;
  /** The day it was delivered, while it waits to be accepted. Then it lands nowhere. */
  delivered?: number | null;
}

export interface SlipsData {
  today: number;
  rows: readonly SlipsRow[];
  monthName: (day: number) => string;
}

export interface SlipsLaid {
  height: number;
  under: Shape[];
  over: Shape[];
  places: WorkPlace[];
  /** How many rows are left for the list. */
  left: number;
}

const MARK = 6.5;
/** Days of room before the first mark and after the last. */
const BEFORE = 8;
const AFTER = 6;

export function laySlips(room: WorkRoom, { today, rows: all, monthName }: SlipsData): SlipsLaid {
  const { width, scale: k, small, note } = room;
  const size = sizeIn(room);
  // The line that says the rest takes a row's place, so one row alone is never left out; what is still open stays first.
  const kept = new Set(all.length <= most.phoneRows + 1 ? all : [...all.filter((r) => r.met === null), ...all.filter((r) => r.met !== null)].slice(0, most.phoneRows));
  const rows = all.filter((r) => kept.has(r));
  if (!rows.length) return { height: 0, under: [], over: [], places: [], left: 0 };
  const first = Math.min(today, ...rows.map((r) => Math.min(r.due, r.met ?? r.delivered ?? r.due))) - BEFORE;
  const last = Math.max(today, ...rows.map((r) => Math.max(r.due, r.or ?? r.due, r.met ?? r.delivered ?? r.lands ?? r.due))) + AFTER;
  const days = dayScale(first, last, 4, width - 10);
  const now = days.at(today);
  const under: Shape[] = [];
  const over: Shape[] = [];
  const places: WorkPlace[] = [];
  let y = small + 12;
  for (const row of rows) {
    places.push({ key: `row:${row.id}`, s: 0, y, w: width });
    y += size(`row:${row.id}`).height + 14;
    under.push({ d: across(4, width - 4, y), line: 'hair', width: 1 });
    over.push(todayMark(room, now, y - 9, y + 9).shape);
    const due = days.at(row.due);
    const second = row.or === null ? null : days.at(row.or);
    // Two dates of one promise are drawn smaller where they would touch.
    const r = second !== null && touching(due, second, MARK) ? 5 : MARK;
    const promised = [due, ...(second === null || touching(due, second, 2) ? [] : [second])];
    if (row.met !== null) {
      const met = days.at(row.met);
      over.push(...promised.filter((x) => !touching(x, met, r)).flatMap((x) => diamond('promised', x, y, { r })), ...diamond('met', met, y, { r: MARK }));
    } else if (row.delivered != null) {
      const on = days.at(row.delivered);
      const from = second !== null && row.delivered > row.or! ? second : due;
      if (on - from > 2 * r) over.push({ d: across(from + r, on - r, y), line: 'ink', width: 3 });
      over.push(...promised.filter((x) => !touching(x, on, r)).flatMap((x) => diamond('promised', x, y, { r })), ...diamond('promised', on, y, { r: MARK }));
    } else {
      if (row.lands !== null) {
        const lands = days.at(row.lands);
        const late = row.lands > row.due;
        if (late) over.push(...dashes(Math.max(row.due < today ? now + 4 : 0, (row.or !== null && row.lands > row.or ? second! : due) + 10), lands - 10, y, [6, 4], { line: 'late', width: 3 }));
        if (!promised.some((x) => touching(x, lands, 4))) over.push(...diamond('forecast', lands, y, { r: MARK, tone: late ? 'late' : 'ink' }));
      }
      over.push(...promised.flatMap((x) => diamond('promised', x, y, { r })));
    }
    y += 26;
  }
  const left = all.length - rows.length;
  y -= 4;
  const axis = monthAxis(room, days, first, last, y, monthName, { edge: width });
  under.push(...axis.shapes);
  places.push(...axis.places, { ...todayMark(room, now, 0, 0, { wordY: 0 }).place, silent: true });
  y += Math.max(small, 15 * k) + 2;
  if (left > 0) {
    places.push({ key: 'more', s: 0, y: y + 10, w: width });
    y += 10 + Math.max(44, note);
  }
  return { height: y, under, over, places, left };
}
