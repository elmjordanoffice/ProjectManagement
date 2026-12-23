/**
 * The budget's join with work in sprints (docs/delivery-and-agile.md section 17.9): a budget line
 * counting a phase that runs in sprints earns its budget at the phase's percent complete, its points
 * done of its scope (items, when any of its items has no estimate or the project counts items), as
 * the likely Schedule reads the phase (section 5.3). The phase counts as one piece of work of its own
 * duration; the items under it are not weighed by their own durations. When work is added to the
 * phase, its work done goes down: that is honest. `app.budget_totals` reads the same.
 */
import type { BudgetTask } from '../budget';
import { countUnit, wholeOf, type EstimateMode } from './model';

export interface BudgetTaskInSprints extends BudgetTask {
  /** A phase that runs in sprints. */
  inSprints: boolean;
  /** An epic groups items and is not itself work. */
  epic: boolean;
  estimateTenths: number | null;
  done: boolean;
}

/** The tasks the budget counts: each phase that runs in sprints as one task at its points done of its scope, in whole percent, without the items under it. */
export function budgetTasksWithSprints(tasks: readonly BudgetTaskInSprints[], estimates: EstimateMode): BudgetTask[] {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const phaseOf = (t: BudgetTaskInSprints): string | null => {
    const seen = new Set<string>();
    for (let at = t.parentId ? byId.get(t.parentId) : undefined; at && !seen.has(at.id); at = at.parentId ? byId.get(at.parentId) : undefined) {
      seen.add(at.id);
      if (at.inSprints) return at.id;
    }
    return null;
  };
  const under = new Map<string, BudgetTaskInSprints[]>();
  const inPhase = new Set<string>();
  for (const t of tasks) {
    const phase = phaseOf(t);
    if (phase === null) continue;
    inPhase.add(t.id);
    if (!t.epic) under.set(phase, [...(under.get(phase) ?? []), t]);
  }
  return tasks
    .filter((t) => !inPhase.has(t.id))
    .map((t) => {
      if (!t.inSprints) return { id: t.id, parentId: t.parentId, duration: t.duration, percentComplete: t.percentComplete };
      const items = under.get(t.id) ?? [];
      const unit = countUnit(items, estimates);
      const whole = wholeOf(items, unit);
      const percent = whole === 0 ? 0 : Math.round((100 * wholeOf(items.filter((i) => i.done), unit)) / whole);
      return { id: t.id, parentId: t.parentId, duration: t.duration, percentComplete: percent };
    });
}
