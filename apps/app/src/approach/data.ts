/** How the work runs on the open project (docs/delivery-and-agile.md sections 4.4 and 5), and what refreshes when it changes. */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import { PLAN_ROLES } from '../shell/navOrder';

export type ApproachView = AppRouterOutputs['approach']['get'];

const POLL_MS = 2000;

/** The approach, its settings and, for the managers while it is not chosen, Deputy's suggestion; refreshed while a suggestion is on its way. */
export function useApproach() {
  const trpc = useTRPC();
  const { project, projectRole } = useSession();
  const reads = !!project && projectRole !== null && PLAN_ROLES.includes(projectRole);
  return useQuery(
    trpc.approach.get.queryOptions(
      { projectId: project?.id ?? '' },
      { enabled: reads, refetchInterval: (q) => (q.state.data?.suggestion?.pending ? POLL_MS : false) },
    ),
  );
}

/** Choosing or changing how the work runs changes the project's pages, its status rule and its settings, so each is read again. */
export function useRefreshApproach() {
  const trpc = useTRPC();
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries(trpc.approach.pathFilter()),
      qc.invalidateQueries(trpc.projects.pathFilter()),
      qc.invalidateQueries(trpc.status.pathFilter()),
      qc.invalidateQueries(trpc.deputy.pathFilter()),
    ]);
}
