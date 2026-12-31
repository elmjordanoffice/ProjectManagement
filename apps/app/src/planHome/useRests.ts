/**
 * What the pages under Plan say of themselves, asked of the reads those pages open with, so nothing is worked out twice and a
 * press on one of them finds its answer there. Whoever may not read a page is asked nothing for it.
 */
import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { useArchiveItems } from '../archive/data';
import { isReading, stageOf, undatedCount } from '../contract/reading';
import { useTRPC } from '../lib/trpc';
import { useDatesView } from '../living/data';
import { useChangeLog, useDecisionLog } from '../money/data';
import { usePlan } from '../plan/data';
import { usePlanList } from '../plans/data';
import { plansStand } from '../plans/stands';
import { useEntries, useGaps } from '../registers/data';
import { useRoom } from '../rehearsal/data';
import { useDocuments, useReadingState } from '../screens/hooks';
import type { PageItem } from '../shell/nav';
import { useSession } from '../state/session';
import { useBudgetSummary, useManages } from '../status/data';
import { useTeam } from '../team/useTeam';
import type { PlanReads } from './facts';

/** `coming`: some of it is still on its way, so a line may yet change. What can't be read holds nothing up. */
export function useRests(pages: readonly PageItem[]): { reads: PlanReads; coming: boolean } {
  const trpc = useTRPC();
  const { project } = useSession();
  const manages = useManages();
  const has = (key: string) => pages.some((page) => page.key === key);
  const of = { projectId: project?.id ?? '' };
  const mine = { enabled: !!project && manages };
  const [reading, dates, questions, view] = [useReadingState(), useDatesView(), useQuery(trpc.matters.questions.queryOptions(of, mine)), useQuery(trpc.contractPage.view.queryOptions(of, mine))];
  // Whoever doesn't keep the documents is told how many files they can open, as Documents tells them.
  const [plans, documents, items] = [usePlanList(), useDocuments(), useArchiveItems(!manages && has('documents'))];
  const [plan, gaps, changes, budget, room] = [usePlan(), useGaps(), useChangeLog(), useBudgetSummary(), useRoom(null)];
  const team = useTeam({ ahead: has('team') });
  const [entries, decisions] = [useEntries('raid', has('risks')), useDecisionLog(has('decisions'))];
  const all: readonly UseQueryResult<unknown, unknown>[] = [reading, dates, questions, view, plans, documents, items, plan, gaps, changes, budget, room, entries, decisions];
  const files = documents.data;
  const state = reading.data?.canManage ? reading.data : null;
  const unread = state && files && state.ai.available && !isReading(state) ? files.filter((d) => d.status === 'parsed' && d.access === 'content' && !d.readOn) : [];
  const [shared, talk] = [items.data?.items.filter((i) => i.access === 'content').length, items.data?.conversationFiles.length];
  return {
    coming: all.some((query) => query.isLoading) || (!team.read && !team.error),
    reads: {
      today: plan.data?.today ?? dates.data?.today ?? '',
      manages,
      gaps: gaps.data?.open,
      contract:
        state && files && view.data && dates.data
          ? { stage: stageOf(state, files.some(({ kind }) => kind === 'contract')), proposed: state.counts?.proposed ?? 0, points: questions.data?.questions.length ?? 0, undated: undatedCount(view.data, dates.data) }
          : undefined,
      requests: changes.data?.log.filter(({ status }) => status === 'assessing').length,
      plans: plans.data?.visible ? plansStand(plans.data, !!project?.archivedOn) : undefined,
      missing: view.data?.missing,
      documents: files,
      toRead: { n: unread.length, contract: unread.some(({ kind }) => kind === 'contract') },
      files: shared || talk,
      tasks: plan.data?.counts,
      notInSprint: plan.data?.agile?.notInSprint,
      budget: budget.data ?? undefined,
      crew: team.read ?? undefined,
      entries: entries.data,
      rehearsal: room.data && (room.data.rehearsal ? { ways: room.data.rehearsal.ways, waiting: room.data.rehearsal.waysState === 'waiting' } : null),
      decisions: decisions.data?.decisions,
    },
  };
}
