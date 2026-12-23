/**
 * Where work in sprints sits on Plan → Schedule (docs/delivery-and-agile.md sections 5.3 and 17.1),
 * kept free of components so it is checked on its own: which sprints the lane draws, where each opens, and
 * which rows a manager may mark "Runs in sprints".
 */
import type { PlanSnapshot, PlanTask } from './data';

export type LaneSprint = NonNullable<PlanSnapshot['agile']>['sprints'][number];

/** The sprints the lane draws: every sprint but a cancelled one, which takes no days. */
export const laneSprints = (snapshot: Pick<PlanSnapshot, 'agile'>) => (snapshot.agile?.sprints ?? []).filter((s) => s.state !== 'cancelled');

/** Where a sprint opens: the running one on Run → Sprint, any other on its own page there. */
export function sprintHref(s: Pick<LaneSprint, 'number' | 'state'>): string {
  return s.state === 'active' ? '/run/sprint' : `/run/sprint/${s.number}`;
}

/** A row the managers may mark "Runs in sprints": a top-level row that is not a milestone, of a Mixed project, while it holds nothing or already runs in sprints. */
export function offersSprints(snapshot: Pick<PlanSnapshot, 'canEdit' | 'agile' | 'tasks'>, task: Pick<PlanTask, 'id' | 'parentId' | 'milestone' | 'inSprints'>): boolean {
  if (!snapshot.canEdit || snapshot.agile?.approach !== 'hybrid' || task.parentId !== null || task.milestone) return false;
  return task.inSprints || !snapshot.tasks.some((x) => x.parentId === task.id);
}

/**
 * Where "Add sprints until {date}" starts, as sprints.addUntil lays them: the week after the last
 * sprint laid out while it is still to end, else the first week that begins on or after today.
 */
export function nextSprintStart(lastEndsOn: string | null, today: string): 'afterLast' | 'afterLastEnded' | 'first' {
  if (!lastEndsOn) return 'first';
  return lastEndsOn >= today ? 'afterLast' : 'afterLastEnded';
}
