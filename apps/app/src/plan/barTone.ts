/**
 * How a task is drawn on the timeline and marked in the task list (docs/design-system.md section
 * 14.2, replacing UX-21's colours). The chart is where a project manager looks for trouble, so a bar
 * says its state with the shared colour roles: what remains in ink-muted and what is done in ink;
 * behind on its own work, an amber end; late, a red end with a hatched stretch from its finish to
 * today. Critical work, while the critical path is shown, is outlined in ink, because red is kept for
 * late. A milestone's diamond is ink, and red only while it is late or past its deadline.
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
