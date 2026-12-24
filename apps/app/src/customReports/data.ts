/**
 * The queries of custom reports (docs/reports-and-sponsor.md section 12.11). The server decides who
 * may read what: these hooks ask only for a role on our side of the project, which is the only one
 * custom reports serve, so nobody waits on a refusal.
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { ProjectRole } from '@almodeer/domain';
import type { ReportQueryDraft } from '@almodeer/domain';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { useTRPC } from '../lib/trpc';
import { CUSTOM_PAGE } from '../reports/page/hrefs';
import { useSession } from '../state/session';

/** Where a kept report opens. */
export const savedReportHref = (id: string) => `${CUSTOM_PAGE}/${id}`;

export type SavedList = AppRouterOutputs['customReports']['saved'];
export type SavedReport = SavedList['reports'][number];
export type OpenedReport = AppRouterOutputs['customReports']['open'];
export type DeputyAnswer = AppRouterOutputs['customReports']['answer'];

/** Our side of the project: the managers create and save; team members and the sponsor run what is saved. */
const OUR_SIDE: readonly ProjectRole[] = ['manager', 'co_manager', 'team', 'sponsor'];

export function useReadsCustomReports(): boolean {
  const { projectRole } = useSession();
  return projectRole !== null && OUR_SIDE.includes(projectRole);
}

export function useCatalogue() {
  const trpc = useTRPC();
  const { project } = useSession();
  const reads = useReadsCustomReports();
  return useQuery(trpc.customReports.catalogue.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && reads }));
}

/** Runs a description under the reader's own access; nothing is asked until there is one. */
export function useRun(query: ReportQueryDraft | null) {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(trpc.customReports.run.queryOptions({ projectId: project?.id ?? '', query }, { enabled: !!project && query !== null }));
}

/** Deputy's answer to a question, asked again while Deputy is still reading it. */
export function useAnswer(askId: string | null) {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(
    trpc.customReports.answer.queryOptions(
      { projectId: project?.id ?? '', askId: askId ?? '' },
      { enabled: !!project && askId !== null, refetchInterval: (q) => (q.state.data?.state === 'working' ? 800 : false) },
    ),
  );
}

export function useSaved() {
  const trpc = useTRPC();
  const { project } = useSession();
  const reads = useReadsCustomReports();
  return useQuery(trpc.customReports.saved.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && reads }));
}

/** A saved report, run again each time it is opened. */
export function useOpened(id: string) {
  const trpc = useTRPC();
  const { project } = useSession();
  const reads = useReadsCustomReports();
  return useQuery(trpc.customReports.open.queryOptions({ projectId: project?.id ?? '', id }, { enabled: !!project && reads && id !== '', refetchOnMount: 'always' }));
}

/** Fetches the saved reports again after one is saved, renamed or removed. */
export function useRefreshSaved() {
  const trpc = useTRPC();
  const client = useQueryClient();
  return () => Promise.all([client.invalidateQueries(trpc.customReports.saved.pathFilter()), client.invalidateQueries(trpc.customReports.open.pathFilter()), client.invalidateQueries(trpc.deputy.pathFilter())]);
}
