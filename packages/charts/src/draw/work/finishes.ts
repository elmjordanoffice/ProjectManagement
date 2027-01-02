import { marks, most } from '@almodeer/tokens';
import { estimateTextWidth } from '../../geometry';
import { isoOfDay, monthStarts } from '../../time';
import { contractDay, diamond, spanBar, touching } from '../marks';
import { across, dashes, dayScale, down, evenlyNamed, type Shape } from '../shapes';
import { sizeIn, todayMark, type WorkPlace, type WorkRoom } from './room';

/**
 * Several projects on one calendar, so the one that ends after its contract is seen without reading. Solid has happened,
 * the contract's day stands across its line with its date under it, and the way to a landing past it is red and dashed. A
 * project that went live after its date keeps the red of the days it took; one that was delivered and waits stops at that
 * day, in ink, with an outline. One that couldn't be read has its words and nothing drawn: an old line would say something
 * nobody knows today.
 */
export interface FinishesRow {
  id: string;
  /** Null where nobody has said when it starts. */
  start: number | null;
  /** The contract's date; null where there is none. */
  due: number | null;
  /** Where it is heading; null where nothing can be forecast yet, or the reader reads no forecast. */
  lands: number | null;
  /** The day it went live. */
  met: number | null;
  /** The day its last milestone was delivered, while that waits to be accepted. Then it is heading nowhere. */
  delivered?: number | null;
  /** It couldn't be read. */
  lost?: boolean;
}

export interface FinishesData {
  today: number;
  rows: readonly FinishesRow[];
  /** One project whose name stands over the drawing: it has the name's place as well. */
  alone?: boolean;
  /** A quarter's name as the axis writes it, with its year where the drawing begins and at the first one named in each year after. */
  quarterName: (day: number, year: boolean) => string;
}

export interface FinishesLaid {
  height: number;
  under: Shape[];
  over: Shape[];
  places: WorkPlace[];
  /** Where each project that was read stands, to be pressed. */
  rows: { id: string; y: number; h: number }[];
  left: number;
}

const BAR = 8;
const MARK = 6.5;
/** How far the contract's day stands over its line and under it. */
const REACH = 10;

export const finishesForm = ({ width, scale }: Pick<WorkRoom, 'width' | 'scale'>): 0 | 1 | 2 => (width / scale < 700 ? 0 : width / scale < 940 ? 1 : 2);

/** The key of a quarter's name, by its first day; with its year where it says it. */
export const quarterKey = (day: number, year: boolean): string => `quarter:${isoOfDay(day)}:${year ? 'year' : ''}`;

export function layFinishes(room: WorkRoom, { today, rows: all, alone = false, quarterName }: FinishesData): FinishesLaid {
  const { width, scale: k, small, note } = room;
  const size = sizeIn(room);
  const form = finishesForm(room);
  const cap = form === 0 ? most.phoneRows : most.rows;
  const rows = all.length <= cap + 1 ? all : all.slice(0, cap);
  const known = rows.filter((r) => !r.lost);
  const endOf = (r: FinishesRow) => Math.max(r.start ?? today, r.due ?? today, r.met ?? r.delivered ?? r.lands ?? r.due ?? today);
  const first = known.length ? Math.min(today, ...known.map((r) => Math.min(r.start ?? today, r.due ?? today, r.met ?? today))) : today - 1;
  const last = known.length ? Math.max(today, ...known.map(endOf)) + 12 : today + 1;
  const endW = form === 0 ? 0 : (form === 2 ? 250 : 200) * k;
  const nameW = alone ? 0 : endW;
  const days = dayScale(first, last, nameW + (form === 0 ? 2 : 8), width - endW - (form === 0 ? 8 : 20));
  const now = days.at(today);
  const top = small + 14;
  const under: Shape[] = [];
  const over: Shape[] = [];
  const lines: Shape[] = [];
  const places: WorkPlace[] = [];
  const pressed: FinishesLaid['rows'] = [];
  const middles: number[] = [];
  let y = top;

  for (const row of rows) {
    const name = `name:${row.id}`;
    if (row.lost) {
      const w = form === 0 ? width : width * 0.6;
      const at = form === 0 ? y : y + 8 * k;
      places.push({ key: name, s: 0, y: at, w });
      y = at + size(name).height + (form === 0 ? 26 : 14);
      continue;
    }
    // The contract's own day stands under its mark: the axis gives quarters, and a date is promised to a day.
    const dueKey = `due:${row.id}`;
    const dueW = size(dueKey).width;
    const due = row.due === null ? null : days.at(row.due);
    // It never lies across the line for today, which runs through every row but a phone's.
    const aside = due === null || form === 0 || Math.abs(due - now) >= dueW / 2 + 5 ? due : now + (due < now ? -1 : 1) * (dueW / 2 + 5);
    const dueS = aside === null ? 0 : Math.min(width - endW - dueW / 2, Math.max(nameW + dueW / 2, aside));
    const from = y;
    let middle: number;
    if (form === 0) {
      middle = y + (alone ? 0 : size(name).height) + 16;
      if (!alone) places.push({ key: name, s: 0, y, w: width });
      places.push({ key: `end:${row.id}`, s: 0, y: middle + 15 + (due === null ? 0 : small), w: width });
      y = middle + 15 + (due === null ? 0 : small) + size(`end:${row.id}`).height + 24;
    } else {
      const head = y + 8 * k;
      middle = head + 26 * k;
      if (!alone) places.push({ key: name, s: 0, y: head, w: nameW - 16 });
      places.push({ key: `end:${row.id}`, s: width - endW + 4, y: head, w: endW - 4 });
      y = head + Math.max(alone ? 0 : size(name).height, size(`end:${row.id}`).height, 26 * k + 11 + small) + 14 * k;
    }
    if (due !== null) places.push({ key: dueKey, s: dueS, y: middle + (form === 0 ? 13 : 11), w: 150 * k, a: 'mid' });
    pressed.push({ id: row.id, y: from, h: y - from - (form === 0 ? 14 : 6) });
    middles.push(middle);

    const start = row.start === null ? null : days.at(row.start);
    if (row.met !== null) {
      const met = days.at(row.met);
      const late = due !== null && row.met > row.due!;
      if (start !== null) lines.push(spanBar(start, late ? Math.max(start, due) : met, middle, { height: BAR }));
      if (late) lines.push(spanBar(due, met, middle, { height: BAR, tone: 'late' }));
      if (due !== null && !touching(due, met, 4)) lines.push(contractDay(due, middle, REACH));
      lines.push(...diamond('met', met, middle, { r: MARK }));
      continue;
    }
    if (row.delivered != null) {
      const on = days.at(row.delivered);
      if (start !== null) lines.push(spanBar(start, on, middle, { height: BAR }));
      if (due !== null && !touching(due, on, 4)) lines.push(contractDay(due, middle, REACH));
      lines.push(...diamond('promised', on, middle, { r: MARK }));
      continue;
    }
    const lands = row.lands === null ? null : days.at(row.lands);
    const late = lands !== null && row.due !== null && row.lands! > row.due;
    const close = lands !== null && due !== null && Math.abs(lands - due) < 2 * MARK + 2;
    const r = close ? 5 : MARK;
    // What is still planned runs from today to the first of its two marks.
    const next = Math.min(...[due, lands].filter((x): x is number => x !== null));
    if (Number.isFinite(next) && next - 9 > now) under.push({ d: across(now, next - 9, middle), line: 'planned', width: marks.line.contract });
    if (late) lines.push(...dashes(Math.max(due!, now) + 11, lands! - 11, middle, [7, 5], { line: 'late', width: 4 }));
    if (start !== null) lines.push(spanBar(start, now, middle, { height: BAR }));
    const oneMark = lands !== null && due !== null && touching(due, lands, 2);
    if (lands !== null && !oneMark) lines.push(...diamond('forecast', lands, middle, { r, tone: late ? 'late' : 'ink' }));
    if (due !== null) lines.push(contractDay(due, middle, REACH));
  }

  const left = all.length - rows.length;
  if (left > 0) {
    places.push({ key: 'more', s: 0, y: y - 6, w: width });
    y += Math.max(44, note);
  }
  const base = y - (form === 0 ? 8 : 4);
  if (!known.length) return { height: base, under, over, places, rows: pressed, left };

  const edge = form === 0 ? width : width - endW;
  const quarters = monthStarts(first - 1, last - 1).filter((day) => new Date(day * 86_400_000).getUTCMonth() % 3 === 0);
  const yearOf = (day: number) => new Date(day * 86_400_000).getUTCFullYear();
  const named = (day: number, before: number | undefined) => {
    const year = before === undefined || yearOf(day) !== yearOf(before);
    const key = quarterKey(day, year);
    return { day, key, x: days.at(day), w: room.sizeOf(key)?.width ?? estimateTextWidth(quarterName(day, year), 13 * k) };
  };
  const shown = evenlyNamed(quarters, named).filter((q) => q.x + 5 + q.w <= edge);
  for (const q of shown) {
    under.push({ d: down(q.x, base + 3, base + 15 * k), line: 'planned', width: 1 });
    if (form > 0) under.push({ d: down(q.x, top - 6, base + 3), line: 'hair', width: marks.line.hair });
    places.push({ key: q.key, s: q.x + 5, y: base, w: 130 * k, silent: true });
  }
  if (form === 0) {
    over.push(...middles.map((m) => todayMark(room, now, m - 11, m + 11).shape));
    places.push({ ...todayMark(room, now, 0, 0, { wordY: 0 }).place, silent: true });
  } else {
    const line = todayMark(room, now, top - 6, base - 4, { wordY: 0 });
    over.push(line.shape);
    places.push({ ...line.place, silent: true });
  }
  return { height: base + small + 2, under, over: [...over, ...lines], places, rows: pressed, left };
}
