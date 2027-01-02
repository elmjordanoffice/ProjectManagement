/**
 * The queries and shared steps of Plan → Backlog, Run → Sprint, the releases and the client's product
 * owner's backlog (docs/delivery-and-agile.md sections 6 to 9 and 13). The server decides who reads
 * what; these hooks ask only on a project whose work runs in sprints, so nobody waits on a refusal.
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { rereadCommitments } from '../commitments/reread';
import { useDrawn } from '../lib/instant/Provider';
import { whyRefused } from '../lib/readErrorText';
import { errorCode, useTRPC } from '../lib/trpc';
import { useAgileNav } from '../shell/nav';
import { useSession } from '../state/session';
import type { useTheme } from '../theme/ThemeProvider';

export type BacklogPage = AppRouterOutputs['backlog']['page'];
export type BacklogItem = BacklogPage['groups']['notInSprint'][number];
export type SharedBacklog = AppRouterOutputs['backlog']['shared'];
export type SharedItem = SharedBacklog['items'][number];
export type SprintPage = AppRouterOutputs['sprints']['current'];
export type BoardPage = AppRouterOutputs['sprints']['board'];
export type PlanningPage = AppRouterOutputs['sprints']['planning'];
export type CloseSheetPage = AppRouterOutputs['sprints']['closeSheet'];
export type ReleasePage = AppRouterOutputs['releases']['get'];
export type ItemPage = AppRouterOutputs['backlog']['item'];

/** Client and vendor representatives read the backlog shared with their party; everyone else who reads the plan, the whole backlog. */
export function useReadsShared(): boolean {
  const { projectRole } = useSession();
  return projectRole === 'client_rep' || projectRole === 'vendor_rep';
}

/** Whether the person reads the whole backlog: offered Backlog, and not only the items shared with their party. */
function useReadsBacklog(): boolean {
  const backlog = useAgileNav()?.backlog;
  return !!backlog && !backlog.sharedOnly;
}

/** Whether the person is offered Run → Sprint. */
function useReadsSprint(): boolean {
  return !!useAgileNav()?.sprint;
}

export function useBacklog() {
  const trpc = useTRPC();
  const { project } = useSession();
  const reads = useReadsBacklog();
  const select = useDrawn('backlog.page');
  return useQuery(trpc.backlog.page.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && reads, select }));
}

export function useSharedBacklog() {
  const trpc = useTRPC();
  const { project } = useSession();
  const shared = useAgileNav()?.backlog?.sharedOnly === true;
  const select = useDrawn('backlog.shared');
  return useQuery(trpc.backlog.shared.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && shared, select }));
}

export function useItem(taskId: string | null) {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(trpc.backlog.item.queryOptions({ projectId: project?.id ?? '', taskId: taskId ?? '' }, { enabled: !!project && !!taskId }));
}

export function useSprint() {
  const trpc = useTRPC();
  const { project } = useSession();
  const reads = useReadsSprint();
  return useQuery(trpc.sprints.current.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && reads }));
}

export function useBoard() {
  const trpc = useTRPC();
  const { project } = useSession();
  const reads = useReadsSprint();
  // Moves of this device that wait for the server are drawn in.
  const select = useDrawn('sprints.board');
  return useQuery(trpc.sprints.board.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && reads, select }));
}

export function usePlanning() {
  const trpc = useTRPC();
  const { project } = useSession();
  const reads = useReadsSprint();
  // An item just chosen or estimated here is drawn in before the server has it.
  const select = useDrawn('sprints.planning');
  return useQuery(trpc.sprints.planning.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && reads, select }));
}

export function useCloseSheet(enabled: boolean) {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(trpc.sprints.closeSheet.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && enabled }));
}

export function usePastSprint(number: number) {
  const trpc = useTRPC();
  const { project } = useSession();
  const reads = useReadsSprint();
  return useQuery(trpc.sprints.one.queryOptions({ projectId: project?.id ?? '', number }, { enabled: !!project && number > 0 && reads }));
}

export function useRelease(number: number) {
  const trpc = useTRPC();
  const { project } = useSession();
  const reads = useReadsBacklog();
  return useQuery(trpc.releases.get.queryOptions({ projectId: project?.id ?? '', number }, { enabled: !!project && number > 0 && reads }));
}

/**
 * Fetches every page of work in sprints again after a change, with the plan, the commitments and the change log that the same
 * rows show, and the ceremonies' records and the charts. Whoever pressed waits for those, so that the page shows the change by
 * the time it is said to be done. What no page of this work draws, Today and Status, is fetched beside, and nobody waits for it.
 */
export function useRefreshSprints() {
  const trpc = useTRPC();
  const client = useQueryClient();
  return () => {
    for (const f of [trpc.sprintMoments, trpc.since, trpc.status]) void client.invalidateQueries(f.pathFilter());
    return Promise.all([
      rereadCommitments(client, trpc),
      ...[
        trpc.backlog.pathFilter(),
        trpc.sprints.pathFilter(),
        trpc.flow.pathFilter(),
        trpc.releases.pathFilter(),
        trpc.plan.pathFilter(),
        trpc.changes.pathFilter(),
        trpc.acceptance.pathFilter(),
        trpc.standup.pathFilter(),
        trpc.sprintReview.pathFilter(),
        trpc.retrospective.pathFilter(),
        trpc.agileCharts.pathFilter(),
      ].map((f) => client.invalidateQueries(f)),
    ]);
  };
}

/** Why the server refused a step here, in the person's words. */
export function sprintsErrorText(t: Pick<ReturnType<typeof useTheme>, 'm'>, error: unknown): string {
  const code = errorCode(error);
  const own = t.m.sprints.errors as Record<string, string>;
  if (code && code in own) return own[code]!;
  if (code === 'CONFLICT') return own.changedElsewhere!;
  if (code === 'notAllowed' || code === 'FORBIDDEN') return t.m.common.notAllowed;
  if (code === 'NOT_FOUND' || code === 'notFound') return t.m.common.notFound;
  return whyRefused(t.m, error) ?? own.generic!;
}
