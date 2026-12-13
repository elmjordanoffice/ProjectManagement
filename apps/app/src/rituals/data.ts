/**
 * The ceremonies' and the agile charts' data (docs/delivery-and-agile.md sections 10 to 12): the
 * queries each screen reads, refreshed together after any change, and a refusal in the person's words.
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { isolate, sprintName, type Locale, type Messages } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { errorCode, useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';

export type BurndownView = NonNullable<AppRouterOutputs['agileCharts']['burndown']>;
export type ReleasesView = AppRouterOutputs['agileCharts']['releases'];
export type ReleaseCardView = ReleasesView['releases'][number];
export type StandupCardView = NonNullable<AppRouterOutputs['standup']['mine']>;
export type StandupSummaryView = AppRouterOutputs['standup']['summary'];
export type StandupTeamView = AppRouterOutputs['standup']['team'];
export type ReviewView = AppRouterOutputs['sprintReview']['get'];
export type RetroView = AppRouterOutputs['retrospective']['get'];
export type MomentsView = AppRouterOutputs['sprintMoments']['today'];
export type SprintsView = AppRouterOutputs['agileCharts']['sprints'];

/** A sprint by its own name, isolated in Arabic, or "Sprint {n}" in the reader's language. */
export function sprintLabel(locale: Locale, sprint: { number: number; name: string | null }): string {
  if (!sprint.name) return sprintName(locale, sprint.number);
  return locale === 'ar' ? isolate(sprint.name) : sprint.name;
}

export function useProjectId(): string {
  return useSession().project?.id ?? '';
}

export function useBurndown(number: number | null, enabled = true) {
  const trpc = useTRPC();
  const projectId = useProjectId();
  return useQuery(trpc.agileCharts.burndown.queryOptions({ projectId, number }, { enabled: !!projectId && enabled }));
}

export function useSprints(number: number | null, enabled = true) {
  const trpc = useTRPC();
  const projectId = useProjectId();
  return useQuery(trpc.agileCharts.sprints.queryOptions({ projectId, number }, { enabled: !!projectId && enabled }));
}

export function useReleases(enabled = true) {
  const trpc = useTRPC();
  const projectId = useProjectId();
  return useQuery(trpc.agileCharts.releases.queryOptions({ projectId }, { enabled: !!projectId && enabled }));
}

/** Everything the ceremonies show, refreshed after a change: the cards on Today, the stand-up, the review, the retrospective and the charts. */
export function useRefreshRituals(): () => Promise<void> {
  const trpc = useTRPC();
  const qc = useQueryClient();
  return async () => {
    await Promise.all([
      qc.invalidateQueries(trpc.standup.pathFilter()),
      qc.invalidateQueries(trpc.sprintReview.pathFilter()),
      qc.invalidateQueries(trpc.retrospective.pathFilter()),
      qc.invalidateQueries(trpc.sprintMoments.pathFilter()),
      qc.invalidateQueries(trpc.agileCharts.pathFilter()),
      qc.invalidateQueries(trpc.since.pathFilter()),
      qc.invalidateQueries(trpc.status.pathFilter()),
    ]);
  };
}

/** A refusal in words: the ceremonies' own, or the common ones. */
export function ritualsErrorText(m: Messages, error: unknown): string {
  const code = errorCode(error);
  if (code === 'notAllowed' || code === 'FORBIDDEN') return m.common.notAllowed;
  if (code === 'notFound' || code === 'NOT_FOUND') return m.common.notFound;
  const own = m.rituals.errors as Record<string, string>;
  return (code && own[code]) || m.rituals.errors.failed;
}
