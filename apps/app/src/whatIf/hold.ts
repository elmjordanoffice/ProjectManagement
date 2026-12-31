/**
 * What the drawing under a change's sentence shows, and what its handle sets (docs/ui/pages/workbench.md section 7): the
 * work on its days over where the plan has it, and on it the one figure of the change. A hand, a key and the two buttons
 * of a phone all set the same value here; the drawing's own geometry is packages/charts/src/draw/bench/whatIf.ts.
 */
import type { WhatIfChange, WhatIfPlan, WhatIfResult } from '@almodeer/domain';
import { dayNumber, isoOfDay, type TryData, type TryRow } from '@almodeer/charts';
import type { Calendar } from '@almodeer/schedule';
import { calendarOf, costRoom, roundStep } from './changes';

export interface Hold {
  id: 'share' | 'days' | 'on' | 'offFrom' | 'offTo' | 'amount';
  /** What it counts: a share, working days, a day of the calendar, or money in minor units. */
  value: number;
  min: number;
  max: number;
  /** One press of an arrow or of a phone's button, and with Shift. */
  step: number;
  fine: number;
  /** Where the drawing has a value, and what a place on it is worth. */
  placeOf: (value: number) => number;
  valueAt: (place: number) => number;
  set: (value: number) => WhatIfChange;
}

export interface Tried extends Omit<TryData, 'nameWidth' | 'holds'> {
  holds: readonly (Hold & { row: string; from: number; to: number; at: number; aside?: -1 | 1 })[];
}

const DAY = 1;
const WEEK = 7 * DAY;
/** The furthest a day can be put. */
const FAR = 730;

export const clamped = (hold: Pick<Hold, 'min' | 'max'>, value: number): number => Math.min(hold.max, Math.max(hold.min, value));

/** The next value one step on, on the step's own marks: from 52 by fives to 55, never to 57. */
export function stepped(hold: Pick<Hold, 'min' | 'max' | 'value' | 'fine'>, by: number): number {
  const size = Math.abs(by);
  const to = size > hold.fine ? (by > 0 ? Math.floor(hold.value / size) + 1 : Math.ceil(hold.value / size) - 1) * size : hold.value + by;
  return clamped(hold, to);
}

/** The day a task reaches a share, if it goes to plan from what is done today: all of it is the working day after its last. */
export function reaches({ today, start, finish }: { today: string; start: string; finish: string }, done: number, share: number, cal: Calendar): string {
  const from = start > today ? start : today;
  const left = Math.max(1, cal.workdaysBetween(from, finish) + 1);
  return share <= done ? from : cal.addWorkdays(from, Math.ceil((left * (share - done)) / (100 - done)));
}

/**
 * Where a task ends for each length it is given, from the day the result has it end on for `days`. Under way, what is left of
 * its length goes on from today, so it ends where its bar does and not where its length alone would put it.
 */
function endsBy({ percentComplete: done }: { percentComplete: number }, { start, finish }: { start: string; finish: string }, days: number, today: string, cal: Calendar): (days: number) => number {
  const end = (length: number): string => {
    const all = cal.addWorkdays(start, length - 1);
    if (done <= 0 || done >= 100 || start >= today) return all;
    const left = cal.addWorkdays(cal.addWorkdays(today, 0), Math.max(1, Math.ceil((length * (100 - done)) / 100)) - 1);
    return left > all ? left : all;
  };
  const held = cal.workdaysBetween(end(days), finish);
  return (length) => dayNumber(cal.addWorkdays(end(Math.max(1, length)), held)) + 1;
}

/** The length that ends nearest a place: the one it has where that ends there, for a day more or less may end on the same day. */
function nearest(placeOf: (days: number) => number, has: number, max: number, place: number): number {
  if (placeOf(has) === place) return has;
  let [low, high] = [1, max];
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (placeOf(middle) < place) low = middle + 1;
    else high = middle;
  }
  return low > 1 && place - placeOf(low - 1) < placeOf(low) - place ? low - 1 : low;
}

const bar = (kind: 'now' | 'was', from: string, finish: string, done?: number) => ({ kind, from: dayNumber(from), to: dayNumber(finish) + 1, ...(done === undefined ? {} : { done }) });

/**
 * The change as a drawing with handles; null where it has none: the days of a week are pressed one by one. A phone gives what
 * is past less room. `worked`: what the result was worked out for, where the hand has gone on from it. The work under the
 * handle goes along with it then, as far from it as it was.
 */
export function tryOf(change: WhatIfChange, plan: WhatIfPlan, result: Pick<WhatIfResult, 'tasks' | 'key'>, { phone = false, worked = change }: { phone?: boolean; worked?: WhatIfChange } = {}): Tried | null {
  const cal = calendarOf(plan);
  const today = dayNumber(plan.today);
  const rowOf = (taskId: string | null | undefined) => result.tasks.find((t) => t.taskId === taskId);
  /** The days that are drawn: a stretch before today and all that is to come, and further back where a handle can go there. */
  const frame = (days: readonly number[], reach = today): Pick<Tried, 'from' | 'to' | 'today'> => {
    const to = Math.max(today + 4 * WEEK, ...days);
    const span = to - today;
    const first = Math.min(today, ...days);
    const back = today - Math.max(WEEK, Math.round(span * (phone ? 0.17 : 0.35)));
    return { from: reach < back ? first - 3 : Math.max(first - 3, back), to: to + Math.max(5, Math.round(span * 0.06)), today };
  };
  /** The work the change is about, over where the plan has it while it moves. */
  const moved = (id: string, taskId: string | null | undefined): TryRow | null => {
    const t = rowOf(taskId);
    if (!t) return null;
    const same = t.start === t.asIsStart && t.finish === t.asIsFinish;
    const began = plan.schedule.tasks.find((x) => x.id === taskId)!.percentComplete > 0 && dayNumber(t.start) < today;
    return { id, bars: [...(same ? [] : [bar('was', t.asIsStart, t.asIsFinish)]), bar('now', t.start, t.finish, began ? today : undefined)], said: 'under' };
  };
  const daysOf = (rows: readonly TryRow[]) => rows.flatMap((row) => row.bars.flatMap((b) => [b.from, b.to]));
  const along = (row: TryRow, go: (bar: TryRow['bars'][number]) => { from: number; to: number }): TryRow =>
    worked === change ? row : { ...row, bars: row.bars.map((b) => (b.kind === 'now' ? { ...b, ...go(b) } : b)) };
  /** A handle on a day of the calendar. */
  const dayHold = (id: Hold['id'], row: string, on: string, first: number, last: number, set: (on: string) => WhatIfChange, aside?: -1 | 1): Tried['holds'][number] => {
    const value = Math.max(first, dayNumber(on));
    const after = aside === 1 ? 1 : 0;
    return {
      id,
      row,
      value,
      min: first,
      max: today + FAR,
      step: 1,
      fine: 1,
      placeOf: (day) => day + after,
      valueAt: (place) => Math.round(place) - after,
      set: (day) => set(isoOfDay(day)),
      from: first + after,
      to: last,
      at: value + after,
      ...(aside ? { aside } : {}),
    };
  };
  /** So far a handle's own drawing goes: some weeks past the day it is on. */
  const window = (on: string, ...others: number[]) => Math.max(today + 10 * WEEK, dayNumber(on) + 5 * WEEK, ...others);

  switch (change.kind) {
    case 'overlap': {
      const link = plan.schedule.links.find((l) => l.id === change.linkId);
      const [first, second] = [rowOf(change.fromTaskId), moved('task', link?.successorId)];
      const from = plan.schedule.tasks.find((t) => t.id === change.fromTaskId);
      if (!first || !second || !from) return null;
      const done = Math.min(100, from.percentComplete);
      const begun = Math.max(today, dayNumber(first.start));
      const end = dayNumber(first.finish) + 1;
      const value = Math.max(done, change.percent);
      const placeOf = (share: number) => (done >= 100 ? end : begun + ((share - done) / (100 - done)) * (end - begun));
      const task = rowOf(link!.successorId)!;
      return {
        ...frame([dayNumber(first.start), end, dayNumber(task.asIsStart), dayNumber(task.asIsFinish) + 1]),
        rows: [{ id: 'from', bars: [bar('now', first.start, first.finish, done > 0 ? today : undefined)], said: 'beside' }, second],
        holds: done >= 100 || end <= begun ? [] : [{ id: 'share', row: 'from', value, min: done, max: 100, step: 5, fine: 1, placeOf, valueAt: (place) => done + ((place - begun) / (end - begun)) * (100 - done), set: (percent) => ({ ...change, percent: Math.round(percent) }), from: begun, to: end, at: placeOf(value) }],
        tie: { hold: 'share', row: 'task' },
        line: null,
      };
    }
    case 'duration': {
      const has = moved('task', change.taskId);
      const task = plan.schedule.tasks.find((t) => t.id === change.taskId);
      const t = rowOf(change.taskId);
      if (!has || !task || !t) return null;
      const max = Math.max(task.duration * 3, task.duration + 20, change.days);
      const placeOf = endsBy(task, t, worked.kind === 'duration' ? worked.days : change.days, plan.today, cal);
      const by = worked.kind === 'duration' ? placeOf(change.days) - placeOf(worked.days) : 0;
      const row = along(has, ({ from, to }) => ({ from, to: Math.max(from + 1, to + by) }));
      const far = placeOf(Math.max(task.duration + 20, Math.round(change.days * 1.4)));
      return {
        ...frame([...daysOf([row]), far], placeOf(1)),
        rows: [row],
        holds: [{ id: 'days', row: 'task', value: change.days, min: 1, max, step: 1, fine: 1, placeOf, valueAt: (place) => nearest(placeOf, change.days, max, Math.round(place)), set: (days) => ({ ...change, days }), from: placeOf(1), to: far, at: placeOf(change.days) }],
        tie: null,
        line: null,
      };
    }
    case 'start': {
      const has = moved('task', change.taskId);
      if (!has) return null;
      const last = window(change.on);
      const [on, was] = [change.on, worked.kind === 'start' ? worked.on : change.on].map((day) => dayNumber(cal.addWorkdays(day, 0)));
      // Where the work before it holds it longer than the day asked for, it goes along only once the hand is past that.
      const row = along(has, ({ from, to }) => {
        const at = from > was! ? Math.max(from, on!) : on!;
        return { from: at, to: at + to - from };
      });
      return { ...frame([...daysOf([row]), last]), rows: [row], holds: [dayHold('on', 'task', change.on, today, last, (on) => ({ ...change, on }))], tie: null, line: null };
    }
    case 'assumption': {
      const entry = plan.assumptions.find((x) => x.id === change.entryId);
      const has = moved('task', entry?.taskId);
      const t = rowOf(entry?.taskId);
      if (!has || !t) return null;
      const placeOf = (days: number) => dayNumber(cal.addWorkdays(t.asIsFinish, days)) + 1;
      const by = worked.kind === 'assumption' ? placeOf(change.days) - placeOf(worked.days) : 0;
      const row = along(has, ({ from, to }) => ({ from, to: Math.max(from + 1, to + by) }));
      const far = placeOf(Math.max(30, Math.round(change.days * 1.4)));
      return {
        ...frame([...daysOf([row]), far], placeOf(1)),
        rows: [row],
        holds: [{ id: 'days', row: 'task', value: change.days, min: 1, max: 365, step: 1, fine: 1, placeOf, valueAt: (place) => cal.workdaysBetween(t.asIsFinish, isoOfDay(Math.round(place) - 1)), set: (days) => ({ ...change, days }), from: placeOf(1), to: far, at: placeOf(change.days) }],
        tie: null,
        line: null,
      };
    }
    case 'dependency':
    case 'duty': {
      const entry = change.kind === 'dependency' ? plan.dependencies.find((x) => x.id === change.entryId) : null;
      const taskId = change.kind === 'dependency' ? entry?.taskId : change.taskId;
      const row = moved('task', taskId);
      if (!row) return null;
      const last = window(change.on);
      const needed = entry?.neededBy ? dayNumber(entry.neededBy) : null;
      return {
        ...frame([...daysOf([row]), last, ...(needed === null ? [] : [needed])]),
        rows: [{ id: 'arrives', bars: [], arrives: { at: dayNumber(change.on), needed }, said: 'beside' }, row],
        holds: [dayHold('on', 'arrives', change.on, today, last, (on) => ({ ...change, on }))],
        tie: { hold: 'on', row: 'task' },
        line: null,
      };
    }
    case 'daysOff': {
      const [from, to] = [dayNumber(change.from), dayNumber(change.to)];
      const last = window(change.to);
      return {
        ...frame([from, last]),
        rows: [{ id: 'off', bars: [{ kind: 'off', from, to: to + 1 }], said: 'under' }],
        holds: [
          dayHold('offFrom', 'off', change.from, today, last, (on) => ({ ...change, from: on, to: change.to < on ? on : change.to }), -1),
          dayHold('offTo', 'off', change.to, today, last, (on) => ({ ...change, to: on, from: change.from > on ? on : change.from }), 1),
        ],
        tie: null,
        line: null,
      };
    }
    case 'defer': {
      const task = plan.schedule.tasks.find((t) => t.id === change.taskId);
      const was = rowOf(change.taskId);
      const line = dayNumber(result.key.dates.earliest);
      if (!task) return null;
      // Taken out of the work before go-live, it has no day of its own yet: it stands after the line for as long as it takes.
      const from = line + WEEK;
      const length = dayNumber(cal.addWorkdays(isoOfDay(from), Math.max(1, task.duration))) - from;
      const places = was ? [bar('was', was.asIsStart, was.asIsFinish)] : [];
      const rows: TryRow[] = [{ id: 'task', bars: [...places, { kind: 'now', from, to: from + length }], said: 'under' }];
      return { ...frame(daysOf(rows)), rows, holds: [], tie: null, line };
    }
    case 'cost': {
      const line = plan.lines.find((l) => l.id === change.lineId);
      if (!line) return null;
      const [planned, more] = [Number(line.plannedMinor), Number(change.amountMinor)];
      const most = Math.max(costRoom(line.plannedMinor), more * 1.5);
      const step = roundStep(most);
      return {
        from: 0,
        to: (planned + most) * 1.04,
        today: null,
        rows: [{ id: 'line', bars: [{ kind: 'now', from: 0, to: planned + more, done: planned }], said: 'under' }],
        holds: [{ id: 'amount', row: 'line', value: more, min: 1, max: 10 ** 15, step, fine: Math.max(1, step / 10), placeOf: (value) => planned + value, valueAt: (place) => Math.max(step, Math.round((place - planned) / step) * step), set: (value) => ({ ...change, amountMinor: String(Math.round(value)) }), from: planned, to: planned + most, at: planned + more }],
        tie: null,
        line: null,
      };
    }
    case 'weekdays':
      return null;
  }
}
