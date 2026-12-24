/**
 * What a change to the project's start or its working days moves, worked out from the plan before it is saved: the same
 * working-out as What if (packages/domain/src/whatIf.ts), of the same plan with the change in it. Kept free of components so
 * that it is checked on its own.
 */
import { addCalendarDays, calendarDaysBetween, workOutPlanAsIs, workOutScenario, type WhatIfPlan } from '@almodeer/domain';

/** The change being looked at: a start, or the weekdays and holidays as they would be. */
export interface Trying {
  startsOn?: string;
  calendar?: { workingWeekdays: readonly number[]; holidays: readonly string[] };
}

/** One milestone that moves: its day in the contract (two where the contract gives two), the day it lands now, and with the change. */
export interface Move {
  id: string;
  name: string;
  due: { on: string; or?: string };
  now: string;
  then: string;
  /** Calendar days past the contract's last date with the change; none when it lands within it. */
  late: number;
}

export interface Moves {
  rows: Move[];
  /** How many calendar days later they land, fewer than none where sooner: of all of them, or of `most` where they differ. */
  by: number;
  /** The one that moves furthest, the last of them, where they don't all move alike. */
  most: Move | null;
  /** Where the work finishes with the change, for a plan none of whose milestones has a contract date. */
  finish: string | null;
}

export function whatMoves(plan: WhatIfPlan, { startsOn, calendar }: Trying): Moves {
  const asIs = workOutPlanAsIs(plan);
  const changed = { ...plan, schedule: { ...plan.schedule, startsOn: startsOn ?? plan.schedule.startsOn, calendar: calendar ?? plan.schedule.calendar } };
  const { key, milestones } = workOutScenario(changed, [], 'plan', asIs, { chances: false });
  const rows = milestones
    .filter((m) => !m.done && !m.deliveredOn && m.dates.earliest !== m.asIs.earliest)
    .map((m): Move => {
      const last = m.other && m.other.date > m.deadline ? m.other.date : m.deadline;
      return { id: m.taskId, name: m.name, due: { on: m.deadline, ...(m.other ? { or: m.other.date } : null) }, now: m.asIs.earliest, then: m.dates.earliest, late: Math.max(0, calendarDaysBetween(last, m.dates.earliest)) };
    });
  const by = (m: Move) => calendarDaysBetween(m.now, m.then);
  if (rows.length) {
    const furthest = rows.reduce((a, b) => (Math.abs(by(b)) >= Math.abs(by(a)) ? b : a));
    return { rows, by: by(furthest), most: rows.every((m) => by(m) === by(furthest)) ? null : furthest, finish: null };
  }
  const moved = milestones.length === 0 && key.dates.earliest !== key.asIs.earliest;
  return { rows, by: moved ? calendarDaysBetween(key.asIs.earliest, key.dates.earliest) : 0, most: null, finish: moved ? key.dates.earliest : null };
}

/** Where the project's key milestone lands as the plan stands, if the rest goes to plan. */
export function landsOn(plan: WhatIfPlan): { name: string; on: string } | null {
  const { name, asIs } = workOutScenario(plan, [], 'plan', workOutPlanAsIs(plan), { chances: false }).key;
  return name ? { name, on: asIs.earliest } : null;
}

/** A year, the longest a holiday may last. */
const LONGEST = 366;

/** Every day of a holiday, from its first to its last. */
export const daysOff = (from: string, to: string): string[] => Array.from({ length: Math.min(LONGEST, calendarDaysBetween(from, to) + 1) }, (_, i) => addCalendarDays(from, i));

export type HolidayProblem = 'order' | 'long' | 'already';

/** Why some days can't be added as a holiday: nothing would change, or they are no span of days. */
export function holidayProblem(from: string, to: string, { workingWeekdays, holidays }: { workingWeekdays: readonly number[]; holidays: readonly string[] }): HolidayProblem | null {
  if (to < from) return 'order';
  if (calendarDaysBetween(from, to) >= LONGEST) return 'long';
  const works = (day: string) => workingWeekdays.includes(new Date(`${day}T00:00:00Z`).getUTCDay()) && !holidays.includes(day);
  return daysOff(from, to).some(works) ? null : 'already';
}

export interface Holiday {
  from: string;
  to: string;
  days: string[];
}

/** The holidays as a person entered them: days that follow each other, with nothing but days off between, are one. */
export function holidaysOf({ workingWeekdays, holidays }: { workingWeekdays: readonly number[]; holidays: readonly string[] }): Holiday[] {
  const all: Holiday[] = [];
  const works = (day: string) => workingWeekdays.includes(new Date(`${day}T00:00:00Z`).getUTCDay());
  for (const day of [...new Set(holidays)].sort()) {
    const last = all.at(-1);
    let next = last ? addCalendarDays(last.to, 1) : day;
    while (last && next < day && !works(next)) next = addCalendarDays(next, 1);
    if (last && next === day) {
      last.to = day;
      last.days.push(day);
    } else all.push({ from: day, to: day, days: [day] });
  }
  return all;
}
