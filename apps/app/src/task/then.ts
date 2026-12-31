/**
 * "Then, by the Schedule": what a day given for a piece of work does to the ones that wait for it. The day is held in the
 * plan's own engine with everything unfinished moved to after today, so nothing here has a rule of its own.
 */
import type { Calendar } from '@almodeer/schedule';
import type { PlanSnapshot } from '../plan/data';
import { fromToday } from '../plan/engine';

export interface Then {
  taskId: string;
  from: string;
  to: string;
  /** It has a length, so it has a day it begins as well. */
  long: boolean;
  /** Another piece it waits for, that ends later than the day given. */
  also: { taskId: string; on: string } | null;
}

/** The two that feel it first: the next piece of work, and the next date in the contract after it, or the next piece again. */
export function thenBy(snapshot: PlanSnapshot, calendar: Calendar, taskId: string, day: string): Then[] {
  const byId = new Map(snapshot.tasks.map((t) => [t.id, t]));
  const follow = new Map<string, string[]>();
  const before = new Map<string, string[]>();
  for (const l of snapshot.links) {
    if (byId.get(l.predecessorId)?.summary || byId.get(l.successorId)?.summary) continue;
    follow.set(l.predecessorId, [...(follow.get(l.predecessorId) ?? []), l.successorId]);
    before.set(l.successorId, [...(before.get(l.successorId) ?? []), l.predecessorId]);
  }
  const open = (id: string) => byId.get(id)?.status !== 'done' && !byId.get(id)?.delivered && byId.get(id)?.sprintDated === false;
  const direct = (follow.get(taskId) ?? []).filter(open);
  if (!direct.length) return [];
  const plan = new Map(fromToday(snapshot, calendar, { taskId, lands: day }).tasks.map((t) => [t.id, t]));
  const byDay = (ids: readonly string[]) => [...ids].filter((id) => plan.has(id)).sort((a, b) => plan.get(a)!.start.localeCompare(plan.get(b)!.start) || byId.get(a)!.row - byId.get(b)!.row);
  // Those that start once it has landed come before one that only leans on it and starts sooner, whatever the day.
  const next = byDay(direct).sort((a, b) => Number(plan.get(a)!.start <= day) - Number(plan.get(b)!.start <= day));
  // The nearest first: a step at a time, until one of a step has a date in the contract.
  const seen = new Set([taskId]);
  let owed: string | undefined;
  for (let at = [taskId]; at.length && !owed; ) {
    at = [...new Set(at.flatMap((id) => follow.get(id) ?? []))].filter((id) => !seen.has(id));
    for (const id of at) seen.add(id);
    owed = byDay(at.filter((id) => open(id) && byId.get(id)!.deadlines.length > 0))[0];
  }
  const shown = [next[0], owed === next[0] ? next[1] : (owed ?? next[1])].filter((id): id is string => id !== undefined);
  return shown.map((id) => {
    const at = plan.get(id)!;
    const others = (before.get(id) ?? []).filter((other) => other !== taskId && open(other) && (plan.get(other)?.finish ?? '') > day);
    const last = others.sort((a, b) => plan.get(b)!.finish.localeCompare(plan.get(a)!.finish))[0];
    return { taskId: id, from: at.start, to: at.finish, long: !byId.get(id)!.milestone, also: last && id === shown[0] ? { taskId: last, on: plan.get(last)!.finish } : null };
  });
}
