/**
 * A milestone's dates from its row in the plan, and the track that draws them (docs/architecture.md section
 * 3.19), kept apart from the hook in finish.ts so they can be tested without a renderer.
 */
import { milestoneDates, type Finish, type MilestoneDates } from '@almodeer/domain';
import type { PlanSnapshot, PlanTask } from './data';
import type { TrackMilestone } from '../visuals';

/** A milestone's dates from its row in the plan; `finish` is the project's own, which the key date reads. */
export function datesOf(
  task: Pick<PlanTask, 'id' | 'status' | 'doneOn' | 'deadlines' | 'expected' | 'atPace'> & Partial<Pick<PlanTask, 'delivered'>>,
  plan: Pick<PlanSnapshot, 'today'> & { keyDate: { taskId: string } | null },
  finish: Finish | null,
): MilestoneDates {
  return milestoneDates(
    {
      done: task.status === 'done',
      doneOn: task.doneOn,
      deliveredOn: task.delivered?.on,
      deliveredTo: task.delivered?.to,
      due: task.deadlines[0]?.date ?? null,
      source: task.deadlines[0]?.source ?? null,
      other: task.deadlines[1] ?? null,
      moved: task.expected,
      release: task.atPace,
      finish: plan.keyDate?.taskId === task.id ? finish : null,
    },
    plan.today,
  );
}

/**
 * Milestones for a track that draws when things are expected: a done one on the day it was done, one delivered
 * and waiting for its party on the day it was delivered, an open
 * one on the day it is expected if the rest goes to plan, or at the pace so far when that is all there is.
 * One with no such day keeps `date: null`: it is counted, and never drawn on a planned or a due day.
 */
export function expectedTrack(milestones: readonly (MilestoneDates & { id: string; name: string; key: boolean })[]): TrackMilestone[] {
  return milestones.map((m) => ({
    id: m.id,
    name: m.name,
    date: m.done ? m.doneOn : (m.delivered?.on ?? m.restToPlan ?? m.atPace),
    due: m.due,
    other: m.other,
    restToPlan: m.restToPlan,
    atPace: m.atPace,
    done: m.done,
    delivered: m.delivered ?? null,
    late: m.late,
    expectedAfter: m.after,
    key: m.key,
  }));
}

/**
 * The colour of the project's finish, beside words that say the same: green while every date it is expected
 * on keeps the contract date, amber once one of them is after it, red when the contract date has passed or
 * was missed, and grey when there is no date to judge by. The untouched plan has no say in it.
 */
export function finishTone(f: Finish): 'green' | 'amber' | 'red' | 'grey' {
  const contract = f.contract?.date ?? null;
  if (contract === null) return 'grey';
  if (f.finished) return f.finished.on === null ? 'grey' : f.finished.on > contract ? 'red' : 'green';
  // Delivered and waiting for its party, it is judged by the day it was delivered, whatever today is (E168).
  if (f.delivered) return f.delivered.on > contract ? 'red' : 'green';
  if (f.today > contract) return 'red';
  const expected = [f.restToPlan?.on, f.atPace?.on].filter((d): d is string => !!d);
  if (expected.length === 0) return 'grey';
  return expected.some((d) => d > contract) ? 'amber' : 'green';
}
