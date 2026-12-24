/**
 * The status, its note and Today's warning, Report → Health and the confidence trend, the sponsor's
 * home and comments (docs/reports-and-sponsor.md sections 4 to 11). The server runs the status rule
 * before every read and decides who reads what; these hooks ask only when the person's role can be
 * answered, so nobody waits on a refusal.
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';

export type StatusView = AppRouterOutputs['status']['read'];
export type ReasonView = StatusView['reasons'][number];
export type ForecastView = NonNullable<StatusView['forecast']>;
export type StatusNote = AppRouterOutputs['status']['notes'][number];
export type Warning = NonNullable<AppRouterOutputs['status']['warning']>;
export type Health = AppRouterOutputs['status']['health'];
export type HealthRing = Health['rings'][number];
export type Trend = AppRouterOutputs['status']['trend'];
export type ReportHomeFacts = AppRouterOutputs['status']['reportHome'];
export type SponsorHome = AppRouterOutputs['sponsor']['home'];
export type SponsorMilestone = SponsorHome['milestones'][number];
export type SponsorAsk = SponsorHome['asks'][number];
export type BudgetSummary = NonNullable<AppRouterOutputs['budget']['forecast']>;
/** A comment nobody has written yet, and whom it would answer. */
export const NOTHING_SAID: { body: string; to: string | null } = { body: '', to: null };
export type CommentThread = AppRouterOutputs['comments']['list'];

/** The project manager and the co-manager. */
export function useManages(): boolean {
  const { projectRole } = useSession();
  return projectRole === 'manager' || projectRole === 'co_manager';
}

/** Who reads the status on our side: everyone but a client's or vendor's representative. */
export function readsStatus(role: string | null, orgRole: string): boolean {
  return orgRole !== 'guest' && role !== 'client_rep' && role !== 'vendor_rep';
}

export function useStatus(projectId?: string) {
  const trpc = useTRPC();
  const { project, projectRole, orgRole } = useSession();
  const id = projectId ?? project?.id ?? '';
  return useQuery(trpc.status.read.queryOptions({ projectId: id }, { enabled: !!id && readsStatus(projectRole, orgRole) }));
}

export function useStatusNotes(projectId: string, enabled: boolean) {
  const trpc = useTRPC();
  return useQuery(trpc.status.notes.queryOptions({ projectId }, { enabled: !!projectId && enabled }));
}

export function useHealth(enabled = true) {
  const trpc = useTRPC();
  const { project } = useSession();
  const manages = useManages();
  return useQuery(trpc.status.health.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && manages && enabled }));
}

/** The change in the status that is coming, for the managers. */
export function useWarning() {
  const trpc = useTRPC();
  const { project } = useSession();
  const manages = useManages();
  return useQuery(trpc.status.warning.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && manages }));
}

export function useTrend() {
  const trpc = useTRPC();
  const { project } = useSession();
  const manages = useManages();
  return useQuery(trpc.status.trend.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && manages }));
}

export function useReportHomeFacts() {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(trpc.status.reportHome.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project }));
}

/** One project's home as the sponsor reads it: the sponsor's own, or the managers' preview of it. */
export function useSponsorHome(projectId: string | null) {
  const trpc = useTRPC();
  return useQuery(trpc.sponsor.home.queryOptions({ projectId: projectId ?? '' }, { enabled: !!projectId }));
}

/**
 * The one of the sponsor's projects that is open at /sponsor: the one its link names, or the only one. With none chosen
 * /sponsor is every project of theirs, which belongs to no one project.
 */
export function useSponsorChoice(): { sponsor: boolean; chosen: string | null } {
  const { project, projectRole, projects } = useSession();
  const params = useLocalSearchParams<{ project?: string }>();
  const theirs = projects.filter((p) => p.myRole === 'sponsor');
  const live = theirs.filter((p) => !p.archivedOn);
  // One that is archived opens when it is asked for, or when there is no other.
  const only = live.length === 1 ? live[0]! : live.length ? null : (theirs.find((p) => p.id === project?.id) ?? theirs[0]);
  const chosen = theirs.find((p) => p.id === params.project) ?? only;
  return { sponsor: project !== null && projectRole === 'sponsor', chosen: chosen?.id ?? null };
}

export function useBudgetSummary() {
  const trpc = useTRPC();
  const { project } = useSession();
  const manages = useManages();
  return useQuery(trpc.budget.forecast.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && manages }));
}

export function useComments(subject: { projectId: string; subjectType: 'status_snapshot' | 'register_entry' | 'decision' | 'report'; subjectId: string } | null) {
  const trpc = useTRPC();
  return useQuery(trpc.comments.list.queryOptions(subject ?? { projectId: '', subjectType: 'status_snapshot', subjectId: '' }, { enabled: !!subject?.subjectId }));
}

/** Fetches the status, the sponsor's home and the comments again after a change to any of them. */
export function useRefreshStatus() {
  const trpc = useTRPC();
  const qc = useQueryClient();
  return () => Promise.all([qc.invalidateQueries(trpc.status.pathFilter()), qc.invalidateQueries(trpc.sponsor.pathFilter()), qc.invalidateQueries(trpc.comments.pathFilter())]);
}
