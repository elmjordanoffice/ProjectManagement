/**
 * The plan set's data in the app: the list of plans, one plan with its second opinion, the kickoff
 * drafts and readiness. While Deputy drafts or reviews, the open page asks again every two seconds;
 * when that work ends, everything that depends on it is fetched again.
 */
import { useEffect, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { Messages } from '@almodeer/i18n';
import type { PlanKind } from '@almodeer/domain';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { errorCode, useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import { isRunning } from './status';

export type PlanList = AppRouterOutputs['plans']['list'];
export type VisiblePlanList = Extract<PlanList, { visible: true }>;
export type PlanItem = VisiblePlanList['plans'][number];
export type PlanPage = AppRouterOutputs['plans']['get'];
export type PlanVersion = NonNullable<PlanPage['version']>;
export type Point = PlanPage['points'][number];
export type Review = NonNullable<PlanPage['review']>;
export type PlanPerson = PlanPage['people'][number];
export type KickoffState = AppRouterOutputs['kickoff']['state'];
export type KickoffDrafts = Extract<KickoffState, { visible: true }>['drafts'];

const POLL_MS = 2000;

export { isRunning };

/** Fetches everything the plan set feeds once Deputy's work on it stops running. */
function useRefreshWhenSettled(running: boolean) {
  const trpc = useTRPC();
  const qc = useQueryClient();
  const was = useRef(running);
  useEffect(() => {
    if (was.current && !running) {
      void qc.invalidateQueries(trpc.plans.pathFilter());
      void qc.invalidateQueries(trpc.kickoff.pathFilter());
      void qc.invalidateQueries(trpc.readiness.pathFilter());
    }
    was.current = running;
  }, [running, qc, trpc]);
}

const listRunning = (d: PlanList | undefined) => Boolean(d?.visible && d.plans.some((p) => isRunning(p.draftRun?.status) || isRunning(p.review?.status)));

export function usePlanList() {
  const trpc = useTRPC();
  const { project } = useSession();
  const query = useQuery(
    trpc.plans.list.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project, refetchInterval: (q) => (listRunning(q.state.data) ? POLL_MS : false) }),
  );
  useRefreshWhenSettled(listRunning(query.data));
  return query;
}

const pageRunning = (d: PlanPage | undefined) => Boolean(d && (isRunning(d.draftRun?.status) || isRunning(d.review?.status)));

/** One plan. A plan drawn from a register is composed in `language` when nothing fixes its language yet. */
export function usePlanPage(kind: PlanKind, versionId: string | undefined, language: 'en' | 'ar') {
  const trpc = useTRPC();
  const { project } = useSession();
  const query = useQuery(
    trpc.plans.get.queryOptions(
      { projectId: project?.id ?? '', kind, versionId, language },
      { enabled: !!project, refetchInterval: (q) => (pageRunning(q.state.data) ? POLL_MS : false) },
    ),
  );
  useRefreshWhenSettled(pageRunning(query.data));
  return query;
}

const kickoffRunning = (d: KickoffState | undefined) => Boolean(d?.visible && d.drafts.some((x) => isRunning(x.run?.status)));

export function useKickoff() {
  const trpc = useTRPC();
  const { project } = useSession();
  const query = useQuery(
    trpc.kickoff.state.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project, refetchInterval: (q) => (kickoffRunning(q.state.data) ? POLL_MS : false) }),
  );
  useRefreshWhenSettled(kickoffRunning(query.data));
  return query;
}

export function useReadiness() {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(trpc.readiness.get.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project }));
}

/** What to tell the person when the server refuses a change to the plan set. */
export function planErrorText(m: Messages, error: unknown): string {
  const code = errorCode(error);
  if (code === 'changedElsewhere') return m.plans.conflict;
  if (code === 'notAllowed' || code === 'FORBIDDEN') return m.common.notAllowed;
  if (code === 'notFound' || code === 'NOT_FOUND') return m.common.notFound;
  const known = m.plans.errors as Record<string, string>;
  return (code && known[code]) || m.plans.errors.other;
}

/** Why Deputy's work on the plan set stopped, in the person's words. */
export function runErrorText(m: Messages, code: string | null): string {
  const known = m.plans.runErrors as Record<string, string>;
  return (code && known[code]) || m.plans.runErrors.other;
}

/** A short id for an entry the manager adds; the server only needs it to be unique within the section. */
export function newId(): string {
  return `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}
