/**
 * The task panel's first line: the task's state and the facts behind it in one plain sentence, in
 * place of a pile of labels (UX-46). "Late: due 10 Feb, 50% done, owner says at risk." Its dot
 * takes the state's colour from the one map of status colours (docs/design-system.md, 3.2).
 */
import { doneText, formatPercent, interpolate, type Locale, type Messages } from '@almodeer/i18n';
import type { Confidence } from '@almodeer/domain';
import type { PlanSnapshot, PlanTask } from './data';
import { agreedDate } from './due';
import { day } from './format';
import { PROGRESS_TONE } from '../ui/statusColours';

export { PROGRESS_TONE };

/** What the commitment the task is adds: its owners' latest word. */
export interface LineCommitment {
  kept: boolean;
  confidence: Confidence | null;
  confidenceOn: string | null;
  expectedOn: string | null;
  stale: boolean;
  owners: number;
}

type LineTask = Pick<PlanTask, 'id' | 'status' | 'progress' | 'summary' | 'milestone' | 'percentComplete' | 'due' | 'dueSource' | 'finish' | 'doneOn' | 'waitingOn'>;

export function taskLine(locale: Locale, m: Messages, plan: Pick<PlanSnapshot, 'today' | 'keyDate'>, task: LineTask, c: LineCommitment | null): { tone: (typeof PROGRESS_TONE)[keyof typeof PROGRESS_TONE]; text: string } {
  const w = m.task.line;
  const date = (iso: string) => day(locale, iso, 'short');
  if (task.status === 'done') return { tone: PROGRESS_TONE.done, text: task.doneOn ? interpolate(w.doneOn, { date: date(task.doneOn) }) : doneText(locale, null) };
  // Waiting on unfinished work is not the owners' delay, so it is not called behind (UX-13).
  const held = task.progress === 'behind' && task.waitingOn.length > 0;
  const state = held ? m.tasks.waiting : m.plan.progress[task.progress];
  const facts: string[] = [];
  // The agreed date when there is one, else the plan's: a planned day that has passed is said as what it
  // was, and the key date's never, since its own line says when it is expected.
  const agreed = agreedDate(task);
  if (agreed) facts.push(interpolate(w.due, { date: date(agreed) }));
  else if (task.id !== plan.keyDate?.taskId) facts.push(interpolate(task.finish < plan.today ? w.wasPlanned : w.planned, { date: date(task.finish) }));
  if (!task.milestone) facts.push(interpolate(w.percent, { percent: formatPercent(locale, task.percentComplete / 100) }));
  if (c && !c.kept && !task.summary) {
    if (c.expectedOn) facts.push(interpolate(w.ownerExpects, { date: date(c.expectedOn) }));
    else if (!c.confidence) facts.push(w.noCheckin);
    else if (c.stale && c.confidenceOn) facts.push(interpolate(w.ownerSaid, { level: w.levels[c.confidence], date: date(c.confidenceOn) }));
    else facts.push(interpolate(c.owners > 1 ? w.ownersSay : w.ownerSays, { level: w.levels[c.confidence] }));
  }
  return { tone: held ? 'grey' : PROGRESS_TONE[task.progress], text: `${state}: ${facts.join(w.join)}` };
}
