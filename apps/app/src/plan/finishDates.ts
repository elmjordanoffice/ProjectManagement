/**
 * A milestone's dates from its row in the plan (docs/architecture.md section 3.19), kept apart from the hook in finish.ts so
 * they can be tested without a renderer.
 */
import { milestoneDates, type Finish, type MilestoneDates } from '@almodeer/domain';
import type { PlanSnapshot, PlanTask } from './data';

/** A milestone's dates from its row in the plan; `finish` is the project's own, which the key date reads. */
export function datesOf(
  task: Pick<PlanTask, 'id' | 'status' | 'doneOn' | 'deadlines' | 'expected' | 'atPace'> & Partial<Pick<PlanTask, 'delivered' | 'unlinked'>>,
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
      unlinked: task.unlinked,
      release: task.atPace,
      finish: plan.keyDate?.taskId === task.id ? finish : null,
    },
    plan.today,
  );
}

