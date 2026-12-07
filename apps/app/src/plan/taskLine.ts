/**
 * The task panel's first line: the task's state and the facts behind it in one plain sentence, in
 * place of a pile of labels (UX-46). "Late: due 10 Feb, 50% done, owner says at risk." Its dot
 * takes the state's colour from the one map of status colours (docs/design-system.md, 3.2).
 */
import { formatPercent, interpolate, type Locale, type Messages } from '@almodeer/i18n';
import type { Confidence } from '@almodeer/domain';
import type { PlanTask } from './data';
import { day } from './format';
import { PROGRESS_TONE } from '../ui/statusColours';

export { PROGRESS_TONE };

/** What the commitment the task is adds: its agreed date and its owners' latest word. */
export interface LineCommitment {
  due: string;
  dueSource: 'deadline' | 'baseline' | 'plan';
  kept: boolean;
  confidence: Confidence | null;
  confidenceOn: string | null;
  expectedOn: string | null;
  stale: boolean;
  owners: number;
}

type LineTask = Pick<PlanTask, 'status' | 'progress' | 'summary' | 'milestone' | 'percentComplete' | 'deadline' | 'finish' | 'waitingOn'>;

export function taskLine(locale: Locale, m: Messages, task: LineTask, c: LineCommitment | null): { tone: (typeof PROGRESS_TONE)[keyof typeof PROGRESS_TONE]; text: string } {
  const w = m.task.line;
  const date = (iso: string) => day(locale, iso, 'short');
  if (task.status === 'done') return { tone: PROGRESS_TONE.done, text: interpolate(w.doneOn, { date: date(task.finish) }) };
  // Waiting on unfinished work is not the owners' delay, so it is not called behind (UX-13).
  const held = task.progress === 'behind' && task.waitingOn.length > 0;
  const state = held ? m.tasks.waiting : m.plan.progress[task.progress];
  const facts: string[] = [];
  // The agreed date when there is one: the commitment's, or the task's own deadline; else the plan's.
  const agreed = c && c.dueSource !== 'plan' ? c.due : task.deadline;
  facts.push(agreed ? interpolate(w.due, { date: date(agreed) }) : interpolate(w.planned, { date: date(task.finish) }));
  if (!task.milestone) facts.push(interpolate(w.percent, { percent: formatPercent(locale, task.percentComplete / 100) }));
  if (c && !c.kept && !task.summary) {
    if (c.expectedOn) facts.push(interpolate(w.ownerExpects, { date: date(c.expectedOn) }));
    else if (!c.confidence) facts.push(w.noCheckin);
    else if (c.stale && c.confidenceOn) facts.push(interpolate(w.ownerSaid, { level: w.levels[c.confidence], date: date(c.confidenceOn) }));
    else facts.push(interpolate(c.owners > 1 ? w.ownersSay : w.ownerSays, { level: w.levels[c.confidence] }));
  }
  return { tone: held ? 'grey' : PROGRESS_TONE[task.progress], text: `${state}: ${facts.join(w.join)}` };
}
