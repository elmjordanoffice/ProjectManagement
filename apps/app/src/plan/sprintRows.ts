/**
 * Where work in sprints sits on Plan → Schedule (docs/delivery-and-agile.md sections 5.3 and 17.1),
 * kept free of components so it is checked on its own: which sprints the lane draws, where each opens,
 * where a sprint's row sits among a phone's rows, and which rows a manager may mark "Runs in sprints".
 */
import type { PlanSnapshot, PlanTask } from './data';

export type LaneSprint = NonNullable<PlanSnapshot['agile']>['sprints'][number];

/** The sprints the lane draws: every sprint but a cancelled one, which takes no days. */
export const laneSprints = (snapshot: Pick<PlanSnapshot, 'agile'>) => (snapshot.agile?.sprints ?? []).filter((s) => s.state !== 'cancelled');

/** Where a sprint opens: the running one on Run → Sprint, any other on its own page there. */
export function sprintHref(s: Pick<LaneSprint, 'number' | 'state'>): string {
  return s.state === 'active' ? '/run/sprint' : `/run/sprint/${s.number}`;
}

/**
 * Where each sprint sits among the outline's rows on a phone: a phase's own sprints just under the
 * phase, and the sprints of a project in Sprints, which sit in no phase, before the first top-level
 * row that starts after them, or at the end.
 */
export function sprintRowsAt(rows: readonly Pick<PlanTask, 'id' | 'parentId' | 'start' | 'inSprints'>[], sprints: readonly LaneSprint[]): Map<string, LaneSprint[]> {
  const at = new Map<string, LaneSprint[]>();
  const push = (key: string, s: LaneSprint) => at.set(key, [...(at.get(key) ?? []), s]);
  for (const s of sprints) {
    if (s.phaseId) {
      if (rows.some((r) => r.id === s.phaseId && r.inSprints)) push(`after:${s.phaseId}`, s);
      continue;
    }
    const next = rows.find((r) => r.parentId === null && r.start > s.startsOn);
    push(next ? `before:${next.id}` : 'end', s);
  }
  return at;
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
