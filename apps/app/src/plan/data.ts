/**
 * The plan's data in the app: the scheduled plan from the server, kept live while it is open, and
 * the people who have it open. The schedule is computed by the server on every read; the app runs
 * the same engine only to preview a drag before it is saved.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { Calendar } from '@almodeer/schedule';
import { API_URL } from '../lib/config';
import { useChanges, useDrawn } from '../lib/instant/Provider';
import type { DrawnPlan } from '../lib/instant/types';
import { listen } from '../lib/stream';
import { useTRPC } from '../lib/trpc';
import { PLAN_ROLES } from '../shell/navOrder';
import { useSession } from '../state/session';
import { calendarOf } from './engine';
import { refreshFromPlan } from './refresh';

export type PlanSnapshot = DrawnPlan;
export type PlanTask = PlanSnapshot['tasks'][number];
export type PlanLink = PlanSnapshot['links'][number];
export type PlanPerson = PlanSnapshot['people'][number];

export { visibleRows, type PlanFilter } from './visibleRows';

export { calendarOf, inputFor, previewSchedule, type Preview } from './engine';

export { recordedProgress } from './recorded';

export interface Viewer {
  userId: string;
  name: string;
}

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

/** What is heard while the person's own change is on its way waits for it, this long at most. */
const QUIET_MS = 2_000;

/**
 * Keeps the plan current while it is open: the server says when it changed, and the plan, the
 * open task's comments and history, the workload, and the commitments, people prompts, meeting
 * briefs, contract dates, deliveries and outgoing documents composed from them are fetched again, as
 * are the plan set, the kickoff drafts and the readiness checklist, which share the channel. Returns
 * who else is looking.
 */
export function usePlanLive(): { viewers: Viewer[]; live: boolean } {
  const trpc = useTRPC();
  const qc = useQueryClient();
  const { project, org } = useSession();
  const sees = useSeesPlan();
  const [viewers, setViewers] = useState<Viewer[]>([]);
  const [live, setLive] = useState(false);
  const changes = useChanges();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!project || !sees) return;
    let ended = false;
    const refresh = () => {
      if (timer.current) clearTimeout(timer.current);
      const heardAt = Date.now();
      // Changes often come in bursts (a drag moves several tasks); fetch once after they settle. A change of the person's own
      // that is on its way is read again when it lands, so what is heard meanwhile waits for that and isn't fetched twice.
      timer.current = setTimeout(() => {
        void changes.quiet(QUIET_MS).then(() => {
          if (!ended && !changes.readSince(heardAt, refreshFromPlan)) void refreshFromPlan(qc, trpc);
        });
      }, 120);
    };
    const close = listen(`${API_URL}/api/projects/${project.id}/events?org=${org.id}`, {
      again: refresh,
      live: setLive,
      on: {
        plan: refresh,
        presence: (data) => {
          try {
            setViewers((JSON.parse(data) as { viewers: Viewer[] }).viewers);
          } catch {
            setViewers([]);
          }
        },
      },
    });
    return () => {
      ended = true;
      close();
      if (timer.current) clearTimeout(timer.current);
      setViewers([]);
    };
  }, [project, org.id, sees, qc, trpc, changes]);

  return { viewers, live };
}

export function useCalendar(snapshot: PlanSnapshot | undefined): Calendar | null {
  const weekdays = snapshot?.calendar.workingWeekdays.join(',');
  const holidays = snapshot?.calendar.holidays.join(',');
  // The calendar changes only when its days do, not every time the plan is fetched again.
  return useMemo(() => (snapshot ? calendarOf(snapshot) : null), [weekdays, holidays]);
}

/** "Layla H." for tight spaces. */
export function shortName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return name;
  return `${parts[0]} ${parts[parts.length - 1]!.charAt(0)}.`;
}
