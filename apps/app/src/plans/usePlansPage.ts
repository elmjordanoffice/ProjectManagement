/** What the page of Charter and plans reads: every plan with what it waits for, the pages their covers are drawn from, and the two papers for the kick-off. */
import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PlanKind } from '@almodeer/domain';
import type { Locale } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { useLook } from '../kit';
import type { CoverOf } from '../kit/sheet';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useWritten } from '../contract/WrittenDates';
import { useDocuments, useReadingState } from '../screens/hooks';
import { useSession } from '../state/session';
import { planErrorText, useKickoff, usePlanList, type KickoffState, type PlanItem } from './data';
import { firstFact, nextOf, planAction, type FirstFact, type PlanAction } from './nextAction';

export interface Plan {
  of: PlanItem;
  name: string;
  /** Its name inside a sentence: "the charter". */
  named: string;
  action: PlanAction;
  /** Its first page as it reads now; nothing until something is written. */
  cover: CoverOf | null;
}

export interface Plans {
  /** The one whose turn it is, then the rest in the set's own order. */
  plans: Plan[];
  /** Whose words the page's one action is about. */
  next: Plan | null;
  missing: Plan[];
  approved: number;
  newer: number;
  facts: number;
  canManage: boolean;
  deputy: boolean;
  today: string;
  /** What a project with no confirmed fact waits for before a plan can be written. */
  first: FirstFact;
  kickoff: Extract<KickoffState, { visible: true }> | null;
}

type Covers = AppRouterOutputs['shelf']['covers']['covers'];

export function usePlansPage() {
  const { m } = useLook();
  const trpc = useTRPC();
  const { project } = useSession();
  const list = usePlanList();
  const covers = useQuery(trpc.shelf.covers.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project }));
  const documents = useDocuments();
  const reading = useReadingState();
  // Without Deputy the first fact is a date that somebody confirms by hand.
  const written = useWritten(!!list.data?.visible && list.data.canManage && !list.data.ai.available && !list.data.factCount);
  const kickoff = useKickoff();
  const archived = !!project?.archivedOn;
  const main = [list, covers] as const;
  const failed = main.find((q) => q.isError && !q.data);

  const data = useMemo<Plans | 'closed' | null>(() => {
    if (list.data && !list.data.visible) return 'closed';
    if (!list.data?.visible || !covers.data) return null;
    const of = list.data;
    const words: Covers = covers.data.covers;
    const all = (of.canManage ? of.plans : of.plans.filter((p) => p.approved)).map(
      (p): Plan => ({
        of: p,
        name: p.releasePlan ? m.agilePlan.plan.releasePlan : m.planKinds[p.kind],
        named: p.releasePlan ? m.agilePlan.plan.releasePlan : m.planKindsInSentence[p.kind],
        // An archived project changes nothing, so nothing in it waits for anyone.
        action: archived ? { key: 'none' } : planAction(p, of),
        cover: (p.current && words[p.current.id]) ?? null,
      }),
    );
    const next = nextOf(all);
    const plans = next ? [next, ...all.filter((p) => p !== next)] : all;
    return {
      plans,
      next,
      missing: plans.filter((p) => !p.of.current && p.action.key !== 'drafting'),
      approved: plans.filter((p) => p.of.approved).length,
      newer: plans.filter((p) => p.of.status === 'changes').length,
      facts: of.factCount,
      canManage: of.canManage,
      deputy: of.ai.available,
      today: covers.data.today,
      first: firstFact({
        contract: documents.data ? documents.data.some((d) => d.kind === 'contract') : true,
        deputy: of.ai.available,
        toCheck: reading.data?.counts?.proposed ?? 0,
        dates: written.data && !reading.data?.documents.pending ? written.data.days.filter((d) => !d.said).length : null,
      }),
      kickoff: kickoff.data?.visible ? kickoff.data : null,
    };
  }, [list.data, covers.data, documents.data, reading.data, written.data, kickoff.data, archived, m]);

  return { data, failed: failed ? { error: failed.error, retry: () => main.forEach((q) => void (q.isError && q.refetch())) } : null };
}

/** Everything that shows a plan reads it again. */
export function useRefreshPlans() {
  const trpc = useTRPC();
  const qc = useQueryClient();
  return () => Promise.all([trpc.plans.pathFilter(), trpc.kickoff.pathFilter(), trpc.shelf.pathFilter(), trpc.archive.pathFilter(), trpc.readiness.pathFilter()].map((f) => qc.invalidateQueries(f)));
}

/** Having plans written, and asking for the second opinion on one. */
export function usePlanWork() {
  const { m } = useLook();
  const client = useTRPCClient();
  const { project } = useSession();
  const refresh = useRefreshPlans();
  return {
    write: useMutation({ mutationFn: (of: { kinds: PlanKind[]; language: Locale }) => client.plans.draft.mutate({ projectId: project?.id ?? '', ...of }), onSuccess: refresh, meta: { saysWhy: true } }),
    ask: useMutation({ mutationFn: (versionId: string) => client.plans.challenge.mutate({ versionId }), onSuccess: refresh, meta: { saysWhy: true } }),
    why: (error: unknown) => planErrorText(m, error),
  };
}
