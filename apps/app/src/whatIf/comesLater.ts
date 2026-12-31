/**
 * What the time an answer takes does to the work that waits for it, worked out here on What if's own copy of the plan
 * (docs/foresight.md section 6): what we wait for arriving on the day it is needed, and as late as it came last time.
 */
import { addCalendarDays, calendarDaysBetween, workOutPlanAsIs, workOutScenario, type WhatIfPlan } from '@almodeer/domain';

export interface Landing {
  /** The day it comes. */
  comes: string;
  /** The first and the last day of the work, and its length in working days. */
  work: readonly [string, string];
  days: number;
}

export interface ComesLater {
  task: { id: string; name: string };
  neededBy: string;
  inTime: Landing;
  /** With the wait: as long as it took on an earlier project, or a week where nothing records that (`supposed`). */
  again: (Landing & { waited: number; supposed: boolean }) | null;
  /** Go-live as the plan has it, and with the wait. */
  goLive: { from: string; to: string } | null;
}

const WEEK = 7;

/** Null where the entry holds back no work with a length, or its day has passed. */
export function comesLater(plan: WhatIfPlan, entryId: string, late: string | null): ComesLater | null {
  const waited = plan.dependencies.find((d) => d.id === entryId);
  const task = plan.schedule.tasks.find((t) => t.id === waited?.taskId);
  const neededBy = waited?.neededBy;
  if (!task || !neededBy || neededBy < plan.today || !task.duration || task.status === 'done') return null;
  const off = new Set(plan.schedule.calendar.holidays);
  const worked = (day: string) => plan.schedule.calendar.workingWeekdays.includes(new Date(`${day}T00:00:00Z`).getUTCDay() as 0) && !off.has(day);
  const asIs = workOutPlanAsIs(plan);
  const land = (on: string) => {
    const result = workOutScenario(plan, [{ kind: 'dependency', entryId, on }], 'plan', asIs, { chances: false });
    const at = result.tasks.find((t) => t.taskId === task.id);
    if (!at) return null;
    const length = calendarDaysBetween(at.start, at.finish) + 1;
    const days = Array.from({ length }, (_, i) => new Date(Date.parse(`${at.start}T00:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10)).filter(worked).length;
    return { comes: on, work: [at.start, at.finish] as const, days, goLive: result.key.taskId ? result.key.dates.earliest : null };
  };
  const first = land(neededBy);
  if (!first?.days) return null;
  const { goLive: from, ...inTime } = first;
  const known = late && late > neededBy ? late : null;
  const last = land(known ?? addCalendarDays(neededBy, WEEK));
  if (!last) return { task: { id: task.id, name: task.name }, neededBy, inTime, again: null, goLive: null };
  const { goLive: to, ...again } = last;
  return { task: { id: task.id, name: task.name }, neededBy, inTime, again: { ...again, waited: calendarDaysBetween(neededBy, again.comes), supposed: !known }, goLive: from && to ? { from, to } : null };
}
