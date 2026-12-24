import { doneOfText, pluralise, type Locale, type Messages } from '@almodeer/i18n';
import type { PlanSnapshot, PlanTask } from '../plan/data';
import { releaseLabel, sprintLabel } from '../sprints/words';

/** On a project that runs sprints, what a row says of its kind, its sprint and its size (docs/delivery-and-agile.md section 17.1). */
export function sprintDetail(locale: Locale, m: Messages, { agile }: Pick<PlanSnapshot, 'agile'>, task: PlanTask): string | null {
  if (!agile) return null;
  // A release shows on the milestone it delivers.
  const release = task.milestone ? agile.releases.find((r) => r.milestoneId === task.id) : undefined;
  if (release) return `${releaseLabel(locale, release)} · ${doneOfText(locale, release.unit, release.done, release.scope)}`;
  if (task.inSprints) return pluralise(locale, m.agilePlan.schedule.block, task.plannedSprints ?? 0);
  if (!task.sprintDated && task.kind === 'task') return null;
  const sprint = agile.sprints.find((x) => x.id === task.sprintId);
  return [
    m.agile.kinds[task.kind],
    sprint ? sprintLabel(locale, sprint) : null,
    task.estimate !== null && task.kind !== 'epic' ? pluralise(locale, m.agile.phrases.points, task.estimate) : null,
    task.notInSprint ? pluralise(locale, m.agilePlan.schedule.epicLeft, task.notInSprint) : null,
  ]
    .filter(Boolean)
    .join(' · ');
}
