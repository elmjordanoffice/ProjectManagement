/**
 * The queries and shared steps of Plan → Backlog, Run → Sprint, the releases and the client's product
 * owner's backlog (docs/delivery-and-agile.md sections 6 to 9 and 13). The server decides who reads
 * what; these hooks ask only on a project whose work runs in sprints, so nobody waits on a refusal.
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { errorCode, useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import type { useTheme } from '../theme/ThemeProvider';

export type BacklogPage = AppRouterOutputs['backlog']['page'];
export type BacklogItem = BacklogPage['groups']['notInSprint'][number];
export type SharedBacklog = AppRouterOutputs['backlog']['shared'];
export type SharedItem = SharedBacklog['items'][number];
export type SprintPage = AppRouterOutputs['sprints']['current'];
export type BoardPage = AppRouterOutputs['sprints']['board'];
export type BoardColumnView = BoardPage['columns'][number];
export type PlanningPage = AppRouterOutputs['sprints']['planning'];
export type CloseSheetPage = AppRouterOutputs['sprints']['closeSheet'];
export type ReleasePage = AppRouterOutputs['releases']['get'];
export type ItemPage = AppRouterOutputs['backlog']['item'];

/** Whether the person is offered Plan → Backlog and Run → Sprint on the current project. */
export function useSprintsReach() {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(trpc.backlog.reach.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project }));
}

/** Client and vendor representatives read the backlog shared with their party; everyone else who reads the plan, the whole backlog. */
export function useReadsShared(): boolean {
  const { projectRole } = useSession();
  return projectRole === 'client_rep' || projectRole === 'vendor_rep';
}

export function useBacklog() {
  const trpc = useTRPC();
  const { project } = useSession();
  const reach = useSprintsReach();
  return useQuery(trpc.backlog.page.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && reach.data?.sprints === true }));
}

export function useSharedBacklog() {
  const trpc = useTRPC();
  const { project } = useSession();
  const reach = useSprintsReach();
  return useQuery(trpc.backlog.shared.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && reach.data?.shared === true }));
}

export function useItem(taskId: string | null) {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(trpc.backlog.item.queryOptions({ projectId: project?.id ?? '', taskId: taskId ?? '' }, { enabled: !!project && !!taskId }));
}

export function useSprint() {
  const trpc = useTRPC();
  const { project } = useSession();
  const reach = useSprintsReach();
  return useQuery(trpc.sprints.current.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && reach.data?.sprints === true }));
}

export function useBoard() {
  const trpc = useTRPC();
  const { project } = useSession();
  const reach = useSprintsReach();
  return useQuery(trpc.sprints.board.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && reach.data?.sprints === true }));
}

export function usePlanning() {
  const trpc = useTRPC();
  const { project } = useSession();
  const reach = useSprintsReach();
  return useQuery(trpc.sprints.planning.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && reach.data?.sprints === true }));
}

export function useCloseSheet(enabled: boolean) {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(trpc.sprints.closeSheet.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && enabled }));
}

export function usePastSprint(number: number) {
  const trpc = useTRPC();
  const { project } = useSession();
  const reach = useSprintsReach();
  return useQuery(trpc.sprints.one.queryOptions({ projectId: project?.id ?? '', number }, { enabled: !!project && number > 0 && reach.data?.sprints === true }));
}

export function useRelease(number: number) {
  const trpc = useTRPC();
  const { project } = useSession();
  const reach = useSprintsReach();
  return useQuery(trpc.releases.get.queryOptions({ projectId: project?.id ?? '', number }, { enabled: !!project && number > 0 && reach.data?.sprints === true }));
}

/** Fetches every page of work in sprints again after a change, with the plan and the change log that the same rows show. */
export function useRefreshSprints() {
  const trpc = useTRPC();
  const client = useQueryClient();
  return () =>
    Promise.all(
      [trpc.backlog.pathFilter(), trpc.sprints.pathFilter(), trpc.releases.pathFilter(), trpc.plan.pathFilter(), trpc.changes.pathFilter(), trpc.acceptance.pathFilter()].map((f) =>
        client.invalidateQueries(f),
      ),
    );
}

/** Why the server refused a step here, in the person's words. */
export function sprintsErrorText(t: ReturnType<typeof useTheme>, error: unknown): string {
  const code = errorCode(error);
  const own = t.m.sprints.errors as Record<string, string>;
  if (code && code in own) return own[code]!;
  if (code === 'CONFLICT') return own.changedElsewhere!;
  if (code === 'notAllowed' || code === 'FORBIDDEN') return t.m.common.notAllowed;
  if (code === 'NOT_FOUND' || code === 'notFound') return t.m.common.notFound;
  return own.generic!;
}
