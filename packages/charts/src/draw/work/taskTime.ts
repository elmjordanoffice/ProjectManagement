import { marks } from '@almodeer/tokens';
import { diamond, spanBar, ticks } from '../marks';
import { across, dashes, dayScale, down, type Shape } from '../shapes';
import { canCount, sizeIn, todayMark, type WorkPlace, type WorkRoom } from './room';

export interface TaskTimeData {
  today: number;
  /** The day it began, or is planned to. */
  from: number;
  started: boolean;
  /** The date it is held to. */
  due: number;
  /** The later of two dates that the contract holds and nobody has settled. */
  or?: number | undefined;
  /** Where the plan ends it. */
  to: number;
  /** The day it was done. */
  done?: number | undefined;
  /** The day a milestone was delivered, while it waits for its party: it is still open, and nothing about it is late. */
  delivered?: number | undefined;
  /** The day its owner gave for it. */
  lands?: number | undefined;
  /** A milestone has a date and no length. */
  milestone?: boolean;
}

export interface TaskTimeLaid {
  height: number;
  shapes: Shape[];
  places: WorkPlace[];
}

/** The bar's middle over the line the days stand on, how far the due date's tick and today's reach over that line and under it, and the air under them. */
const MIDDLE = 4;
const REACH = { due: 18, today: 22, under: 6, foot: 11 } as const;
const GAP = 8;

/** The days lost, a red tick each, spread evenly between the day it was due and the day the counting stops, so that none lies on either line. */
function lost(from: number, to: number, days: number, y: number): Shape[] {
  const pitch = (to - from) / (days + 1);
  if (canCount(days, pitch)) return [ticks(days, from + pitch - marks.tick.width / 2, y, { tone: 'late', pitch })];
  return [spanBar(from + 3, to - 3, y - MIDDLE, { tone: 'late', height: marks.bar.thick })];
}

/**
 * One task in time (docs/ui/pages/sheets-states.md section 1). What has happened is solid; a red tick stands for every
 * day past its date; what is planned is an outline, and the day its owner gave a dashed landing. Each word stands under
 * the mark it names. The keys of its words: `today`, `from`, `due`, `to` where the plan ends on another day than its
 * date, `lands`, and `delivered`.
 */
export function layTaskTime(room: WorkRoom, data: TaskTimeData): TaskTimeLaid {
  const { width: w, small: s } = room;
  const size = sizeIn(room);
  const { today, from, due, or, to, done, delivered, started, milestone = false } = data;
  const lands = delivered === undefined ? data.lands : undefined;
  const last = or ?? due;
  const late = done === undefined && delivered === undefined && today > due;
  const y = s + 26;
  const all = [...(delivered === undefined ? [from, to] : [delivered]), due, last, ...(done === undefined ? [today] : [done]), ...(lands === undefined ? [] : [lands])];
  const first = Math.min(...all);
  const edge = lands !== undefined || milestone ? 10 : 4;
  const days = dayScale(first, Math.max(...all, first + 1), milestone ? 10 : 4, w - edge);
  const [x1, xd, xe, xt] = [days.at(from), days.at(due), days.at(to), days.at(today)];
  const shapes: Shape[] = [];
  const over: Shape[] = [];
  const places: WorkPlace[] = [];

  const plan = (a: number, b: number) => {
    if (b > a) shapes.push(spanBar(a, b, y - MIDDLE, { kind: 'plan', height: 10 }));
  };
  const lived = (a: number, b: number) => {
    if (b > a) shapes.push(spanBar(a, b, y - MIDDLE, { height: marks.bar.thick }));
  };
  if (milestone) {
    if (done === undefined && delivered === undefined && lands === undefined && !late) shapes.push({ d: across(xt + 4, xd - 10, y - MIDDLE), line: 'planned', width: 1 });
  } else if (done !== undefined) {
    lived(x1, Math.max(x1 + 1.5, days.at(done)));
  } else if (started) {
    lived(x1, Math.min(late ? xd : xt, xt));
    plan(Math.max(x1, xt), xe);
  } else {
    plan(x1, late ? Math.min(xe, xd) : xe);
    if (late) plan(xt, xe);
  }
  if (late) shapes.push(...lost(xd + (milestone ? 7 : 0), xt, today - due, y));

  // Once it is delivered the diamond stands on that day, and its date is a tick beside it.
  const stone = (at: number): Shape[] => (delivered === undefined ? diamond(done === undefined ? 'promised' : 'met', at, y - MIDDLE, { r: 7 }) : [{ d: down(at, y - REACH.due, y + REACH.under), line: 'ink', width: 2, round: true }]);
  if (milestone) over.push(...stone(xd));
  else over.push({ d: down(xd, y - REACH.due, y + REACH.under), line: 'ink', width: 2, round: true });
  if (or !== undefined) {
    const x = days.at(or);
    over.push(...(milestone ? stone(x) : [{ d: down(x, y - REACH.due, y + REACH.under), line: 'ink', width: 2, round: true } as const]));
  }

  const put = (key: string, at: number, top: number, a: 'start' | 'end' = 'start') => places.push({ key, s: at, y: top, w, a });
  // The word of today stands at the head, wholly inside.
  let head: readonly [number, number] | null = null;
  if (done === undefined) {
    const mark = todayMark(room, xt, y - REACH.today, y + REACH.under, { wordY: 0 });
    over.push({ ...mark.shape, width: 2.5 });
    places.push(mark.place);
    const wide = size('today').width;
    const { s: at, a } = mark.place;
    const left = a === 'end' ? at - wide : a === 'start' ? at : at - wide / 2;
    head = [left - GAP, left + wide + GAP];
  }
  if (lands !== undefined && done === undefined) {
    const tone = lands > last ? 'late' : 'ink';
    const x = Math.max(days.at(lands), Math.min(w - edge, xt + 13));
    const run = (a: number, b: number, line: 'late' | 'ink') => over.push(...dashes(a, b, y - MIDDLE, [5, 4], { line, width: 2.5 }));
    // Nothing is late before its date, so the way there is red only past it.
    const turn = tone === 'late' && last > today ? days.at(last) : null;
    if (turn !== null) run(xt + 4, turn - (milestone ? 10 : 4), 'ink');
    run(turn === null ? xt + 4 : turn + (milestone ? 10 : 4), x - 11, tone);
    over.push(...diamond('forecast', x, y - MIDDLE, { r: 7.5, tone }));
  }

  if (delivered !== undefined) {
    const x = days.at(delivered);
    // Clear of its date, where it was delivered on that day or just beside it.
    over.push(...diamond('promised', delivered === due ? x : x < xd ? Math.min(x, xd - 11) : Math.max(x, xd + 11), y - MIDDLE, { r: 7 }));
  }

  /** What stands under the days, line by line: each as far up as those before it leave room. */
  const lines: { taken: [number, number][]; height: number }[] = [];
  const under: { key: string; at: number; line: number; a: 'start' | 'end' }[] = [];
  const fits = (line: number, a: number, b: number) => (lines[line]?.taken ?? []).every(([c, d]) => b + GAP <= c || a >= d + GAP);
  const stand = (key: string, left: number, a: 'start' | 'end' = 'start') => {
    const { width, height } = size(key);
    let line = 0;
    while (!fits(line, left, left + width)) line += 1;
    const into = (lines[line] ??= { taken: [], height: 0 });
    into.taken.push([left, left + width]);
    into.height = Math.max(into.height, height || s);
    under.push({ key, at: a === 'end' ? left + width : left, line, a });
  };

  const dueWide = size('due').width;
  const inside = (at: number, wide: number) => Math.max(0, Math.min(at, w - wide));
  const mid = inside((xd + days.at(last)) / 2 - dueWide / 2, dueWide);
  const fromWide = size('from').width;
  const apart = done === undefined && to !== due && to !== last && !milestone;
  // Where the plan ends on another day, that day takes the end of the line under the bar, and the date stands over its own tick.
  if (apart && (!head || mid + dueWide <= head[0] || mid >= head[1])) put('due', mid, 0);
  else {
    // The date stands under its tick, or begins at it where the start's own words are in the way.
    const clear = fromWide + GAP;
    stand('due', milestone || clear <= mid || clear > xd - 3 ? mid : inside(xd - 3, dueWide));
  }
  if (lands !== undefined && done === undefined) stand('lands', w - size('lands').width, 'end');
  if (apart && lands === undefined) {
    const wide = size('to').width;
    stand('to', inside(xe - wide, wide), 'end');
  }
  if (delivered !== undefined) stand('delivered', inside(days.at(delivered) - size('delivered').width / 2, size('delivered').width));
  // The start is said where it doesn't meet the date: the days of the task have it as well.
  if (!milestone && from <= due && fits(0, 0, fromWide)) stand('from', 0);

  const foot = y + REACH.foot;
  const tops = lines.map((_, i) => foot + lines.slice(0, i).reduce((sum, line) => sum + line.height + 2, 0));
  for (const { key, at, line, a } of under) put(key, at, tops[line]!, a);
  return { height: foot + lines.reduce((sum, line) => sum + line.height + 2, 0), shapes: [...shapes, ...over], places };
}
