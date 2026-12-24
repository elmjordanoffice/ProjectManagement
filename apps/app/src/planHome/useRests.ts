/**
 * What the pages under Plan say of themselves, asked of the reads those pages open with, so nothing is worked out twice and a
 * press on one of them finds its answer there. Whoever may not read a page is asked nothing for it.
 */
import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { useTRPC } from '../lib/trpc';
import { useDatesView } from '../living/data';
import { useChangeLog, useDecisionLog } from '../money/data';
import { usePlan } from '../plan/data';
import { usePlanList } from '../plans/data';
import { useEntries, useGaps } from '../registers/data';
import { useRoom } from '../rehearsal/data';
import { useDocuments, usePeople, useProject, useReadingState } from '../screens/hooks';
import type { PageItem } from '../shell/nav';
import { useSession } from '../state/session';
import { useBudgetSummary, useManages } from '../status/data';
import { useWhatIfDates } from '../whatIf/data';
import type { PlanReads } from './facts';

/** `coming`: some of it is still on its way, so a line may yet change. What can't be read holds nothing up. */
export function useRests(pages: readonly PageItem[]): { reads: PlanReads; coming: boolean } {
  const trpc = useTRPC();
  const { project } = useSession();
  const manages = useManages();
  const has = (key: string) => pages.some((page) => page.key === key);
  const of = { projectId: project?.id ?? '' };
  const mine = { enabled: !!project && manages };
  const about = useProject();
  const [reading, dates, questions] = [useReadingState(), useDatesView(), useQuery(trpc.matters.questions.queryOptions(of, mine))];
  const [plans, documents, missing] = [usePlanList(), useDocuments(), useQuery(trpc.contractPage.missing.queryOptions(of, mine))];
  const [plan, people, gaps, changes] = [usePlan(), usePeople(), useGaps(), useChangeLog()];
  const [budget, room, kept] = [useBudgetSummary(), useRoom(null), useWhatIfDates()];
  const invited = useQuery(trpc.invitations.list.queryOptions(of, { enabled: !!project && !project.archivedOn && has('team') && !!about.data?.can.invite }));
  const [entries, decisions] = [useEntries('raid', has('risks')), useDecisionLog(has('decisions'))];
  const all: readonly UseQueryResult<unknown, unknown>[] = [about, reading, dates, questions, plans, documents, missing, plan, people, gaps, changes, budget, room, kept, invited, entries, decisions];
  const today = plan.data?.today ?? dates.data?.today ?? '';
  return {
    coming: all.some((query) => query.isLoading),
    reads: {
      today,
      manages,
      gaps: gaps.data?.open,
      reading: reading.data?.canManage ? { counts: reading.data.counts, stands: reading.data.stands } : undefined,
      datesToSet: dates.data?.groups.needs_a_date.length,
      toSettle: questions.data?.questions.length,
      requests: changes.data?.log.filter(({ status }) => status === 'assessing').length,
      plans: plans.data?.visible ? plans.data : undefined,
      missing: missing.data,
      documents: documents.data,
      tasks: plan.data?.counts,
      notInSprint: plan.data?.agile?.notInSprint,
      budget: budget.data ?? undefined,
      invited: invited.data?.length,
      people: people.data?.parties,
      entries: entries.data,
      rehearsal: room.data && (room.data.rehearsal ? { ways: room.data.rehearsal.ways, waiting: room.data.rehearsal.waysState === 'waiting' } : null),
      decisions: decisions.data?.decisions,
      kept: kept.data?.kept.length,
    },
  };
}
