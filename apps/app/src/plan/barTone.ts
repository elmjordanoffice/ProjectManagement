/**
 * How a task is drawn on the timeline and marked in the task list (UX-21). The chart is where a
 * project manager looks for trouble, so a bar says its state: done in green, behind on its own work
 * in amber, red only on the critical path while it is shown, the plan's blue otherwise. A late bar
 * keeps its colour and gains a red end, with a hatched stretch from its finish to today showing how
 * late it is. A milestone's diamond is red only while it is late or past its deadline; a critical
 * one is drawn in ink, and in red only while the critical path is shown.
 */
import type { PlanTask } from './data';
import { behindOwnWork } from '../tasks/groups';

export type BarTone = 'done' | 'critical' | 'behind' | 'plan';
export type MilestoneTone = 'done' | 'late' | 'critical' | 'plain';

type Drawn = Pick<PlanTask, 'status' | 'critical' | 'summary' | 'progress' | 'waitingOn'>;

export function barTone(task: Drawn, showCritical: boolean): BarTone {
  if (task.status === 'done') return 'done';
  if (showCritical && task.critical && !task.summary) return 'critical';
  if (behindOwnWork(task)) return 'behind';
  return 'plan';
}

export function milestoneTone(task: Drawn & Pick<PlanTask, 'deadlineMissed'>, showCritical: boolean): MilestoneTone {
  if (task.status === 'done') return 'done';
  if (task.progress === 'late' || task.deadlineMissed) return 'late';
  if (showCritical && task.critical) return 'critical';
  return 'plain';
}

/**
 * The stretch a late task has run past its finish, up to today: what the hatching covers. Null for a
 * task that is not late, a summary (its phase's own tasks show it) or a milestone (its diamond does).
 */
export function lateStretch(task: Pick<PlanTask, 'progress' | 'summary' | 'milestone' | 'finish'>, today: string): { from: string; to: string } | null {
  if (task.progress !== 'late' || task.summary || task.milestone || task.finish >= today) return null;
  return { from: task.finish, to: today };
}
