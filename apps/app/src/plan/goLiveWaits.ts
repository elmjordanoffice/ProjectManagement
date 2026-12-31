import { useState } from 'react';
import { unlinkedDates, unlinkedWords, waitForText } from '@almodeer/i18n';
import { useLook } from '../kit/look';
import { usePlanActions } from './actions';
import type { PlanSnapshot } from './data';
import { lastWork } from './lastWork';
import { useTaskSheet } from './TaskSheet';

/** What a page says of go-live while no work leads to it, in the place of a day, and what whoever plans the work can do about it there. */
export interface GoLiveWaits {
  /** "No work leads to go-live yet". */
  title: string;
  /** "The contract asks for 30 September 2027. The work ends on 30 November 2027 if the rest goes to plan." */
  dates: string;
  /** "Make go-live wait for: Train the staff", linked in one press; null where the plan holds no such work, or isn't the reader's to change. */
  wait: { words: string; onPress: () => Promise<void>; waiting: boolean } | null;
  /** "Choose what go-live waits for", at the milestone's Order; or the way to add the first work. Null where the plan isn't the reader's to change. */
  way: { words: string; onPress: () => void } | { words: string; href: string } | null;
}

/** Null once work leads to go-live, and while there is no plan to say so. `projectId`: the plan's own, on a page of several projects. */
export function useGoLiveWaits(plan: Pick<PlanSnapshot, 'keyDate' | 'tasks' | 'links' | 'canEdit'> | undefined, projectId?: string): GoLiveWaits | null {
  const { locale } = useLook();
  const actions = usePlanActions();
  const sheet = useTaskSheet();
  const [waiting, setWaiting] = useState(false);
  const { keyDate, tasks, canEdit } = plan ?? {};
  if (!plan || !keyDate?.unlinked) return null;
  const w = unlinkedWords(locale);
  const { taskId, unlinked } = keyDate;
  const last = canEdit ? lastWork(plan) : null;
  const link = async (predecessorId: string) => {
    setWaiting(true);
    await actions.addLink({ predecessorId, successorId: taskId });
    setWaiting(false);
  };
  return {
    title: w.title,
    dates: unlinkedDates(locale, { contract: { date: keyDate.deadline, source: keyDate.source, other: tasks!.find(({ id }) => id === taskId)?.deadlines[1]?.date }, unlinked }),
    wait: last && { words: waitForText(locale, last.name), onPress: () => link(last.id), waiting },
    way: !canEdit ? null : unlinked.work ? { words: w.act, onPress: () => sheet.open(taskId, projectId, 'order') } : { words: w.add, href: '/plan/schedule?add=task' },
  };
}
