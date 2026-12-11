/**
 * The queries and shared steps of Report → Reports and a report's page (docs/reports-and-sponsor.md
 * sections 12.1 to 12.5 and 12.8 to 12.10). The server decides who may read what: the managers read
 * every report; everyone else the sent reports shared with them.
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { freshen } from '../lib/freshen';
import { errorCode, useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import type { useTheme } from '../theme/ThemeProvider';

export type ReportsList = AppRouterOutputs['reports']['list'];
export type ReportListRow = ReportsList['reports'][number];
export type ReportRule = ReportsList['rules'][number];
export type ReportPage = AppRouterOutputs['reports']['get'];
export type ManagedReport = Extract<ReportPage, { view: 'manager' }>;
export type LaidReport = ManagedReport['laid'][number];
export type LaidBlock = LaidReport['blocks'][number];
export type LaidFigure = LaidBlock['figures'][number];
export type ReportWords = NonNullable<NonNullable<ManagedReport['words']['en']>>;
export type ReportsView = 'drafts' | 'scheduled' | 'sent';

/** Whether Report → Reports is offered: always to the managers, and to everyone else once a report has been sent or shared to them. */
export function useReportsReach() {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(trpc.reports.reach.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project }));
}

export function useReportsList(view: ReportsView, enabled = true) {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(trpc.reports.list.queryOptions({ projectId: project?.id ?? '', view }, { enabled: !!project && enabled }));
}

export function useReport(id: string | undefined, locale: 'en' | 'ar') {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(
    trpc.reports.get.queryOptions(
      { projectId: project?.id ?? '', id: id ?? '', locale },
      {
        enabled: !!project && !!id,
        placeholderData: (prev) => prev,
        // While Deputy drafts the words, the page looks again until they arrive.
        refetchInterval: (q) => (q.state.data?.view === 'manager' && q.state.data.drafting ? 2000 : false),
      },
    ),
  );
}

export function useReportLive(id: string | undefined, locale: 'en' | 'ar', enabled: boolean) {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(trpc.reports.live.queryOptions({ projectId: project?.id ?? '', id: id ?? '', locale }, { enabled: !!project && !!id && enabled }));
}

/** Everything a change to a report shows in: its page, the lists, Documents and readiness. */
export function useRefreshReports(): () => Promise<unknown> {
  const qc = useQueryClient();
  const trpc = useTRPC();
  return () => freshen(qc, [trpc.reports.pathFilter(), trpc.outgoing.pathFilter(), trpc.readiness.pathFilter(), trpc.deputy.pathFilter()]);
}

/** The words for a refusal of a report step, by the code the server returns. */
export function reportsErrorText(t: ReturnType<typeof useTheme>, error: unknown): string {
  const code = errorCode(error);
  const errors = t.m.reports.errors as Record<string, string>;
  if (code && code in errors) return errors[code]!;
  if (code === 'FORBIDDEN') return errors.notAllowed!;
  if (code === 'NOT_FOUND') return errors.notFound!;
  if (code === 'CONFLICT') return errors.changedElsewhere!;
  return errors.generic!;
}
