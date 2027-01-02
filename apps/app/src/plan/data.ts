/**
 * The plan's data in the app: the scheduled plan from the server. The schedule is computed by the server on every read; the app runs
 * the same engine only to preview a drag before it is saved.
 */
import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { Calendar } from '@almodeer/schedule';
import { useDrawn } from '../lib/instant/Provider';
import type { DrawnPlan } from '../lib/instant/types';
import { useTRPC } from '../lib/trpc';
import { PLAN_ROLES } from '../shell/navOrder';
import { useSession } from '../state/session';
import { calendarOf, type OfDays } from './engine';
import { refreshFromPlan } from './refresh';

export type PlanSnapshot = DrawnPlan;
export type PlanTask = PlanSnapshot['tasks'][number];
export type PlanLink = PlanSnapshot['links'][number];
export type PlanPerson = PlanSnapshot['people'][number];

export { visibleRows, type PlanFilter } from './visibleRows';

export { calendarOf, inputFor, previewSchedule, type Preview } from './engine';

export { recordedProgress } from './recorded';

/** Whether the person's project role sees the plan at all (the database enforces the same). */
export function useSeesPlan(): boolean {
  const { projectRole } = useSession();
  return projectRole !== null && PLAN_ROLES.includes(projectRole);
}

export function usePlan(enabled = true) {
  const trpc = useTRPC();
  const { project } = useSession();
  const sees = useSeesPlan();
  return useQuery(trpc.plan.get.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && sees && enabled, select: useDrawn('plan.get') }));
}

export { refreshFromPlan };

export function useCalendar(snapshot: OfDays | undefined): Calendar | null {
  const weekdays = snapshot?.calendar.workingWeekdays.join(',');
  const holidays = snapshot?.calendar.holidays.join(',');
  // The calendar changes only when its days do, not every time the plan is fetched again.
  return useMemo(() => (snapshot ? calendarOf(snapshot) : null), [weekdays, holidays]);
}
