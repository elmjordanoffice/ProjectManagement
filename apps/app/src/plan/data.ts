/**
 * The plan's data in the app: the scheduled plan from the server, kept live while it is open, and
 * the people who have it open. The schedule is computed by the server on every read; the app runs
 * the same engine only to preview a drag before it is saved.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { createCalendar, schedule, type Calendar, type PlanTaskInput, type ScheduleResult } from '@almodeer/schedule';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { API_URL } from '../lib/config';
import { useTRPC } from '../lib/trpc';
import { PLAN_ROLES } from '../shell/nav';
import { useSession } from '../state/session';
import { isWeb } from '../ui';

export type PlanSnapshot = AppRouterOutputs['plan']['get'];
export type PlanTask = PlanSnapshot['tasks'][number];
export type PlanLink = PlanSnapshot['links'][number];
export type PlanPerson = PlanSnapshot['people'][number];
/** Which tasks the plan shows. */
export type PlanFilter = 'all' | 'mine' | 'late' | 'critical';

export interface Viewer {
  userId: string;
  name: string;
}

/** Whether the person's project role sees the plan at all (the database enforces the same). */
export function useSeesPlan(): boolean {
  const { projectRole } = useSession();
  return projectRole !== null && PLAN_ROLES.includes(projectRole);
}

export function usePlan() {
  const trpc = useTRPC();
  const { project } = useSession();
  const sees = useSeesPlan();
  return useQuery(trpc.plan.get.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && sees }));
}

/**
 * Fetches again everything read from the plan: the plan and the workload; the commitments, people
 * prompts and meeting briefs composed from it on every read; and the contract dates, deliveries,
 * payment requests and Deputy's log, because dates follow plan tasks, deliveries are recorded on
 * milestones, and the Overview's next step asks for an accepted milestone to be marked done.
 */
export function refreshFromPlan(qc: QueryClient, trpc: ReturnType<typeof useTRPC>): Promise<unknown> {
  return Promise.all([
    qc.invalidateQueries(trpc.plan.pathFilter()),
    qc.invalidateQueries(trpc.tasks.pathFilter()),
    qc.invalidateQueries(trpc.commitments.pathFilter()),
    qc.invalidateQueries(trpc.people.pathFilter()),
    qc.invalidateQueries(trpc.briefs.pathFilter()),
    qc.invalidateQueries(trpc.dates.pathFilter()),
    qc.invalidateQueries(trpc.acceptance.pathFilter()),
    qc.invalidateQueries(trpc.outgoing.pathFilter()),
    qc.invalidateQueries(trpc.contract.pathFilter()),
    qc.invalidateQueries(trpc.deputy.actions.pathFilter()),
  ]);
}

/** When the plan cannot stream changes (a native app without EventSource), it checks this often. */
const POLL_MS = 15_000;

/**
 * Keeps the plan current while it is open: the server says when it changed, and the plan, the
 * open task's comments and history, the workload, and the commitments, people prompts, meeting
 * briefs, contract dates, deliveries and outgoing documents composed from them are fetched again.
 * Returns who else is looking.
 */
export function usePlanLive(): { viewers: Viewer[]; live: boolean } {
  const trpc = useTRPC();
  const qc = useQueryClient();
  const { project, org } = useSession();
  const sees = useSeesPlan();
  const [viewers, setViewers] = useState<Viewer[]>([]);
  const [live, setLive] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!project || !sees) return;
    const refresh = () => {
      if (timer.current) clearTimeout(timer.current);
      // Changes often come in bursts (a drag moves several tasks); fetch once after they settle.
      timer.current = setTimeout(() => void refreshFromPlan(qc, trpc), 120);
    };
    if (typeof EventSource === 'undefined') {
      const poll = setInterval(refresh, POLL_MS);
      return () => clearInterval(poll);
    }
    const source = new EventSource(`${API_URL}/api/projects/${project.id}/events?org=${org.id}`, { withCredentials: true });
    source.addEventListener('ready', () => setLive(true));
    source.addEventListener('plan', refresh);
    source.addEventListener('presence', (event) => {
      try {
        setViewers((JSON.parse((event as MessageEvent<string>).data) as { viewers: Viewer[] }).viewers);
      } catch {
        setViewers([]);
      }
    });
    // The browser reconnects by itself; once back, anything missed is fetched again.
    source.addEventListener('error', () => setLive(false));
    source.addEventListener('open', refresh);
    return () => {
      source.close();
      if (timer.current) clearTimeout(timer.current);
      setLive(false);
      setViewers([]);
    };
  }, [project, org.id, sees, qc, trpc]);

  return { viewers, live: live && isWeb };
}

export function calendarOf(snapshot: Pick<PlanSnapshot, 'calendar'>): Calendar {
  return createCalendar({ workingWeekdays: snapshot.calendar.workingWeekdays, holidays: snapshot.calendar.holidays });
}

export function useCalendar(snapshot: PlanSnapshot | undefined): Calendar | null {
  const weekdays = snapshot?.calendar.workingWeekdays.join(',');
  const holidays = snapshot?.calendar.holidays.join(',');
  // The calendar changes only when its days do, not every time the plan is fetched again.
  return useMemo(() => (snapshot ? calendarOf(snapshot) : null), [weekdays, holidays]);
}

/** A change to try before saving it, to see where everything would land. */
export interface Preview {
  taskId: string;
  duration?: number;
  /** For an automatic task, the "start no earlier than" date a drag would set; for a manual task, its start. */
  start?: string;
}

/** The engine's input for the plan as it stands, with one change applied. */
export function inputFor(snapshot: PlanSnapshot, calendar: Calendar, preview?: Preview) {
  const tasks: PlanTaskInput[] = snapshot.tasks.map((t) => {
    const changed = preview?.taskId === t.id ? preview : undefined;
    const manual = t.mode === 'manual';
    return {
      id: t.id,
      parentId: t.parentId,
      order: t.row,
      duration: t.summary ? 0 : (changed?.duration ?? t.duration),
      mode: t.mode,
      start: manual ? (changed?.start ?? t.manualStart) : null,
      constraint: changed?.start && !manual ? { type: 'SNET', date: changed.start } : t.constraint,
      deadline: t.deadline,
      percentComplete: t.percentComplete,
    };
  });
  return {
    projectStart: snapshot.projectStart,
    calendar,
    statusDate: snapshot.today,
    tasks,
    links: snapshot.links.map((l) => ({ id: l.id, predecessorId: l.predecessorId, successorId: l.successorId, type: l.type, lag: { value: l.lag, unit: l.lagUnit } })),
  };
}

/** Where every task would be with the change; null when nothing is being tried. */
export function previewSchedule(snapshot: PlanSnapshot, calendar: Calendar, preview: Preview | null): ScheduleResult | null {
  if (!preview) return null;
  return schedule(inputFor(snapshot, calendar, preview));
}

export function peopleById(snapshot: PlanSnapshot): Map<string, PlanPerson> {
  return new Map(snapshot.people.map((p) => [p.id, p]));
}

/** "Layla H." for tight spaces. */
export function shortName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return name;
  return `${parts[0]} ${parts[parts.length - 1]!.charAt(0)}.`;
}

/** The rows to show: collapsed summaries hide what is under them; a filter keeps matches and their summaries. */
export function visibleRows(tasks: PlanTask[], collapsed: Set<string>, filter: PlanFilter, myPersonId: string | null): PlanTask[] {
  if (filter === 'all') {
    const hidden = new Set<string>();
    return tasks.filter((x) => {
      if (x.parentId && (collapsed.has(x.parentId) || hidden.has(x.parentId))) {
        hidden.add(x.id);
        return false;
      }
      return true;
    });
  }
  const matches = (x: PlanTask) =>
    !x.summary &&
    (filter === 'mine'
      ? !!myPersonId && x.assignees.some((a) => a.personId === myPersonId)
      : filter === 'late'
        ? x.progress === 'late' || x.progress === 'behind'
        : x.critical);
  const byId = new Map(tasks.map((x) => [x.id, x]));
  const keep = new Set<string>();
  for (const x of tasks) {
    if (!matches(x)) continue;
    keep.add(x.id);
    for (let p = x.parentId; p; p = byId.get(p)?.parentId ?? null) keep.add(p);
  }
  return tasks.filter((x) => keep.has(x.id));
}
