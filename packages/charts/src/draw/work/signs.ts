import { marks } from '@almodeer/tokens';
import { across, box, dayScale, down, type Shape } from '../shapes';
import { diamond, spanBar, stone, ticks } from '../marks';
import { canCount, monthAxis, sizeIn, todayMark, type WorkPlace, type WorkRoom } from './room';
import type { SpansLaid } from './spans';

/** A piece of work, its date, and the first sign that something was wrong with it. */
export interface SignsRow {
  id: string;
  /** The day it was due, or the day it came. */
  due: number;
  /** The day of its first sign; null where none came. */
  sign: number | null;
  /** The day up to which it is known to have gone on late without a sign; null for what had one, and for what came rather than was due. */
  late: number | null;
  milestone: boolean;
  /** It is still not done. */
  open: boolean;
}

export interface SignsData {
  rows: readonly SignsRow[];
  from: number;
  to: number;
  /** Null once today is too far from what is looked back on. */
  today: number | null;
  monthName: (day: number) => string;
}

export interface SignsLaid {
  height: number;
  /** What words may cover: the bands, and the lines between the rows. */
  under: Shape[];
  over: Shape[];
  places: WorkPlace[];
}

/** How long before its date a sign still leaves time to act: the band before each date. */
export const SIGN_BAND = 14;

/** From this wide a name stands beside its line, and not over it. */
const BESIDE = 700;
/** Half of the band, of a date's tick and of today's, and the days lost standing in the middle of them. */
const HALF = { band: 9, date: 11, lost: 9 } as const;

/** The days between two marks, a red tick each, clear of both. */
function lostBetween(from: number, to: number, days: number, y: number): Shape[] {
  const pitch = (to - from) / (days + 1);
  if (canCount(days, pitch)) return [ticks(days, from + pitch - marks.tick.width / 2, y + HALF.lost - 1, { tone: 'late', pitch })];
  return to - from > 6 ? [spanBar(from + 3, to - 3, y, { tone: 'late', height: marks.bar.thick })] : [];
}

/**
 * When the first sign of each thing came, against its own date (docs/ui/pages/sheets-states.md section 6): the two weeks
 * before a date as a band, the date as a tick or a diamond, and the sign as an amber stone where it came. Days past the
 * date are red ticks: up to the sign, or, where none came, up to the last day it is known to have been late. The keys of
 * its words: `today`, `month:<day>`, and for each row `name:<id>` and `sign:<id>`, which says so where there was no sign.
 */
export function laySigns(room: WorkRoom, { rows, from, to, today, monthName }: SignsData): SignsLaid {
  const { width: w, scale: k, small } = room;
  const size = sizeIn(room);
  const beside = w / k >= BESIDE;
  const nameW = beside ? Math.min(340 * k, w * 0.34) : w;
  const start = beside ? nameW + 28 : 2;
  const end = w - 10;
  const days = dayScale(from, Math.max(to, from + 1), start, end);
  const xt = today === null ? null : days.at(today);
  const under: Shape[] = [];
  const over: Shape[] = [];
  const places: WorkPlace[] = [];
  const top = today === null ? 0 : small + (beside ? 10 : 12);
  let y = top;
  rows.forEach((row, i) => {
    if (i) under.push({ d: across(0, w, y), line: 'hair', width: marks.line.hair });
    const name = size(`name:${row.id}`);
    const said = size(`sign:${row.id}`);
    const due = days.at(row.due);
    const sign = row.sign === null ? null : days.at(row.sign);
    // A stone on the date itself, or a day from it, stands just clear of the date's own mark.
    const clear = row.milestone ? 17 : 11;
    const at = sign === null ? null : Math.abs(sign - due) >= clear ? sign : row.sign! < row.due ? due - clear : Math.min(end - 2, due + clear);
    // Its words end where its last mark does.
    const last = at === null ? days.at(row.late ?? row.due) : at + 9;
    let middle: number;
    if (beside) {
      // They stand over the marks, inside the picture and clear of today's line.
      const lines = said.height ? said.height + 6 : 0;
      middle = y + Math.max(16 + lines + HALF.date, 14 + name.height / 2, 30 * k);
      places.push({ key: `name:${row.id}`, s: 0, y: middle, w: nameW, mid: true });
      const edge = xt !== null && last > xt - 8 && last <= xt + 9 ? xt - 8 : Math.min(w, last);
      places.push({ key: `sign:${row.id}`, s: Math.max(start + said.width, edge), y: middle - HALF.date - 6 - said.height, w: w - start, a: 'end' });
      y = middle + Math.max(14 + name.height / 2, 14 + HALF.date, 30 * k);
    } else {
      places.push({ key: `name:${row.id}`, s: 0, y: y + 10, w });
      const head = y + 10 + name.height;
      places.push({ key: `sign:${row.id}`, s: 0, y: head + 2, w });
      middle = head + (said.height ? said.height + 2 : 0) + 10 + HALF.date;
      y = middle + HALF.date + 12;
    }
    const band = Math.max(start, days.at(row.due - SIGN_BAND));
    if (due - band > 1) under.push({ d: box(band, middle - HALF.band, due - band, HALF.band * 2, 5), fill: 'fill' });
    const lost = row.sign !== null && row.sign > row.due ? { to: at! - 9, days: row.sign - row.due } : row.late !== null && row.late > row.due ? { to: last, days: row.late - row.due } : null;
    if (lost) over.push(...lostBetween(due + (row.milestone ? 7 : 0), lost.to, lost.days, middle));
    if (row.milestone) over.push(...diamond(row.open ? 'promised' : 'met', due, middle, { r: 7 }));
    else over.push({ d: down(due, middle - HALF.date, middle + HALF.date), line: 'ink', width: 2.5, round: true });
    if (at !== null) over.push(stone('risk', at, middle + 7, 1.1));
    // Under names that take the whole width, today stands in each row's own lane.
    if (!beside && xt !== null) over.push(todayMark(room, xt, middle - 16, middle + 16).shape);
  });
  const base = y + 4;
  const months = monthAxis(room, days, from, Math.max(to, from + 1), base, monthName, { edge: w });
  if (xt !== null) {
    const line = todayMark(room, xt, small + 4, base - 2, { wordY: 0 });
    if (beside) over.push(line.shape);
    places.push(line.place);
  }
  return { height: base + small + 4, under, over: [...months.shapes, ...over], places: [...places, ...months.places] };
}

export interface ReachData {
  start: number;
  due: number;
  /** The day it was reached, after its date. */
  on?: number;
  today?: number;
}

/**
 * One milestone: on its way to its date, or reached after it with a red tick a day. The keys of its words: `today`, and
 * `due` and `on` under their own marks.
 */
export function layReach(room: WorkRoom, { start, due, on, today }: ReachData): SpansLaid {
  const { width: w, small } = room;
  const size = sizeIn(room);
  const days = dayScale(start, Math.max(due, on ?? due, today ?? due, start + 1), 1, w - 9);
  const y = (today === undefined ? 0 : small + 4) + 16;
  const xd = days.at(due);
  const shapes: Shape[] = [];
  const places: WorkPlace[] = [];
  const under = y + HALF.date + 6;
  const inside = (x: number, wide: number) => Math.max(0, Math.min(x - wide / 2, w - wide));
  const put = (key: string, x: number, top: number) => places.push({ key, s: inside(x, size(key).width), y: top, w });
  let second = 0;
  if (on === undefined) {
    const now = days.at(Math.min(due, Math.max(start, today ?? start)));
    if (now > 2) shapes.push(spanBar(1, now, y, { height: marks.bar.thick }));
    if (xd - 10 > now + 3) shapes.push({ d: across(now + 3, xd - 10, y), line: 'planned', width: marks.line.contract });
    shapes.push(...diamond('promised', xd, y, { r: 7 }));
  } else {
    const x = days.at(on);
    if (due > start) shapes.push(spanBar(1, xd, y, { height: marks.bar.thick }));
    shapes.push(...lostBetween(xd, x - 8, on - due, y), { d: down(xd, y - HALF.date, y + HALF.date), line: 'ink', width: 2.5, round: true }, ...diamond('met', x, y, { r: 7 }));
    // Where its two dates stand close, the later has a line of its own.
    if (inside(xd, size('due').width) + size('due').width + 8 > inside(x, size('on').width)) second = size('due').height + 2;
    put('on', x, under + second);
  }
  put('due', xd, under);
  if (today !== undefined) {
    const line = todayMark(room, days.at(today), small + 4, y + HALF.date, { wordY: 0 });
    shapes.push(line.shape);
    places.push(line.place);
  }
  return { height: under + second + Math.max(size('due').height, size('on').height, small), shapes, places };
}
