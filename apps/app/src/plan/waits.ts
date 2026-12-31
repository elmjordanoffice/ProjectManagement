import { useState } from 'react';
import { itWaitsForText, unlinkedDates, unlinkedItsWords, unlinkedWords, waitForText } from '@almodeer/i18n';
import { useLook } from '../kit/look';
import { usePlanActions } from './actions';
import type { PlanSnapshot, PlanTask } from './data';
import { fittingWork, lastWork } from './lastWork';
import { useTaskSheet } from './TaskSheet';

/** What a page says of a milestone of the contract while no work leads to it, in the place of a day, and what whoever plans the work can do about it there. */
export interface Waits {
  taskId: string;
  name: string;
  /** "No work leads to go-live yet"; of any other, whose name stands beside it, "No work leads to it yet". */
  title: string;
  /** "The contract asks for 30 September. The work ends on 30 November if the rest goes to plan.", the second of go-live alone. */
  dates: string;
  /** "Make go-live wait for: Train the staff", linked in one press; null where no work is the one that fits, or the plan isn't the reader's to change. */
  wait: { words: string; onPress: () => Promise<void>; waiting: boolean; /** The same press for a page that says itself what it did, with the way back. Null where it was refused. */ quietly: () => Promise<{ words: string; step: () => void } | null> } | null;
  /** "Choose what go-live waits for", at the milestone's Order; or the way to add the first work. Null where the plan isn't the reader's to change. */
  way: { words: string; onPress: () => void } | { words: string; href: string } | null;
}

type Plan = Pick<PlanSnapshot, 'keyDate' | 'tasks' | 'links' | 'canEdit' | 'today'>;

/** The milestones of the contract that no work leads to, in the order they are due. */
export function unlinkedIn({ tasks }: Pick<Plan, 'tasks'>): PlanTask[] {
  const due = (task: PlanTask) => task.deadlines[0]?.date ?? '';
  return tasks.filter((task) => task.unlinked).sort((a, b) => due(a).localeCompare(due(b)) || a.row - b.row);
}

/** What is said of each of them, and done about it. `projectId`: the plan's own, on a page of several projects. */
function useWaitsOf(projectId: string | undefined): (plan: Plan, task: PlanTask) => Waits {
  const { locale } = useLook();
  const actions = usePlanActions();
  const sheet = useTaskSheet();
  const [waiting, setWaiting] = useState<string | null>(null);
  const link = async (predecessorId: string, successorId: string) => {
    setWaiting(successorId);
    await actions.addLink({ predecessorId, successorId });
    setWaiting(null);
  };
  return (plan, task) => {
    const { keyDate, tasks, canEdit } = plan;
    const { id, name, deadlines } = task;
    const goLive = keyDate?.unlinked && keyDate.taskId === id ? keyDate : null;
    const w = goLive ? unlinkedWords(locale) : { ...unlinkedItsWords(locale), add: unlinkedWords(locale).add };
    const fits = !canEdit ? null : goLive ? lastWork(plan) : fittingWork(plan, task);
    // With nothing to choose from, the way on is the first task.
    const work = goLive ? goLive.unlinked!.work : tasks.some((one) => !one.summary && !one.milestone);
    const contract = goLive ? { date: goLive.deadline, source: goLive.source } : deadlines[0] && { date: deadlines[0].date, source: deadlines[0].source };
    return {
      taskId: id,
      name,
      title: w.title,
      dates: unlinkedDates(locale, { contract: contract ? { ...contract, other: deadlines[1]?.date, off: task.off } : null, unlinked: goLive?.unlinked }, plan.today),
      wait: fits && {
        words: (goLive ? waitForText : itWaitsForText)(locale, fits.name),
        onPress: () => link(fits.id, id),
        waiting: waiting === id,
        quietly: async () => {
          const done = await actions.addLink({ predecessorId: fits.id, successorId: id }, true);
          return done && { words: done.words, step: done.saved.undo };
        },
      },
      way: !canEdit ? null : work ? { words: w.act, onPress: () => sheet.open(id, projectId, 'order') } : { words: w.add, href: '/plan/schedule?add=task' },
    };
  };
}

/** All of them. None while there is no plan to say so. */
export function useWaits(plan: Plan | undefined, projectId?: string): Waits[] {
  const of = useWaitsOf(projectId);
  return plan ? unlinkedIn(plan).map((task) => of(plan, task)) : [];
}

/** Go-live's own. Null once work leads to it. */
export function useGoLiveWaits(plan: Plan | undefined, projectId?: string): Waits | null {
  const of = useWaitsOf(projectId);
  const goLive = plan?.keyDate?.unlinked && plan.tasks.find(({ id }) => id === plan.keyDate!.taskId);
  return goLive ? of(plan, goLive) : null;
}
