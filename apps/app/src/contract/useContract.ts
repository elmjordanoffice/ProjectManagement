/**
 * What the Contract page reads (docs/ui/pages/roles.md section 17), put together from the server's own answers: how far the
 * contract's reading is, the questions it leaves, its dates with the fee they release, what payment requests rest on, and
 * the promises nobody has dated. No date is worked out here, and none is counted.
 */
import { useEffect, useMemo, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { contractPageWords } from '@almodeer/i18n';
import { useLook, useTell } from '../kit';
import { freshen } from '../lib/freshen';
import { useTRPC } from '../lib/trpc';
import { useDatesView, useManages } from '../living/data';
import { useDocuments } from '../screens/hooks';
import { useSession } from '../state/session';
import { citedAt, type ClauseAt } from './clauses';
import { deliverableNames } from './deliverableNames';
import { isReading, stageOf } from './reading';
import { settledPoints, type SettledPoint } from './settled';

export type ContractView = AppRouterOutputs['contractPage']['view'];
export type ContractShare = ContractView['shares'][number];
export type UndatedPromise = ContractView['undated'][number];

/** The clauses that a confirmed fact stands on, by the fact's id, in reading order. */
export type FactClauses = (factId: string, clause?: string | null) => ClauseAt | null;

export function useContract() {
  const trpc = useTRPC();
  const { project } = useSession();
  const manages = useManages();
  const projectId = project?.id ?? '';
  const on = { enabled: !!project && manages };
  const documents = useDocuments();
  const state = useQuery(
    trpc.reading.state.queryOptions({ projectId }, { ...on, refetchInterval: (q) => (q.state.data && isReading(q.state.data) ? 1500 : false) }),
  );
  const dates = useDatesView();
  const view = useQuery(trpc.contractPage.view.queryOptions({ projectId }, on));
  const questions = useQuery(trpc.matters.questions.queryOptions({ projectId }, on));
  const setup = useQuery(trpc.contract.setup.queryOptions({ projectId }, on));
  const proposal = useQuery(trpc.contract.propose.queryOptions({ projectId }, { enabled: on.enabled && !!setup.data && !setup.data.setup }));
  const items = useQuery(trpc.reading.items.queryOptions({ projectId }, on));

  // With each step of the reading, everything that rests on it is asked again.
  const refresh = useRefreshContract();
  // How far it is: its words are out of the files, a step is done, or all of it is.
  const far = state.data ? `${isReading(state.data)} ${state.data.documents.pending} ${state.data.run?.step ?? ''}` : null;
  const before = useRef(far);
  useEffect(() => {
    const was = before.current;
    before.current = far;
    if (was && was !== far) void refresh();
  });

  const clauses = useMemo<FactClauses>(() => {
    const cited = new Map((items.data ?? []).map((i) => [i.id, i.citations.map(citedAt)]));
    return (factId, clause) => {
      const at = cited.get(factId) ?? [];
      return (clause ? at.find((c) => c.clause === clause) : undefined) ?? at[0] ?? null;
    };
  }, [items.data]);

  const main = [documents, state, dates, view, questions, setup] as const;
  const failed = main.find((q) => q.isError && !q.data);
  const ready = main.every((q) => q.data !== undefined);
  return {
    manages,
    failed: failed ? { error: failed.error, retry: () => main.forEach((q) => void (q.isError && q.refetch())) } : null,
    data: ready
      ? {
          contractId: documents.data!.find((d) => d.kind === 'contract')?.id ?? null,
          stage: stageOf(state.data!, documents.data!.some((d) => d.kind === 'contract')),
          state: state.data!,
          dates: dates.data!,
          view: view.data!,
          questions: questions.data!,
          setup: setup.data!,
          deliverables: deliverableNames(items.data ?? []),
          // What the contract gives for the four that payment requests rest on: null once they are confirmed, and until it comes.
          proposal: proposal.data ?? null,
          proposing: setup.data!.setup || proposal.data ? null : { error: proposal.error, retry: () => void proposal.refetch() },
        }
      : null,
    clauses,
  };
}

/** Has Deputy read the files, or go on from where it stopped: the server knows which of the two it is. */
export function useStartReading() {
  const trpc = useTRPC();
  const refresh = useRefreshContract();
  const { project } = useSession();
  const start = useMutation(trpc.reading.start.mutationOptions({ onSettled: () => refresh() }));
  return { start: () => start.mutate({ projectId: project!.id }), waiting: start.isPending, error: start.error };
}

/** What was settled, asked for only where it is shown. */
export function useSettledPoints(): SettledPoint[] {
  const trpc = useTRPC();
  const { project } = useSession();
  const on = { enabled: !!project };
  const questions = useQuery(trpc.reading.questions.queryOptions({ projectId: project?.id ?? '' }, on));
  const findings = useQuery(trpc.reading.findings.queryOptions({ projectId: project?.id ?? '' }, on));
  return questions.data && findings.data ? settledPoints(questions.data, findings.data) : [];
}

/** Opens a settled point again with everything its answer settled. */
export function useOpenAgain(onOpen?: (point: SettledPoint) => void) {
  const trpc = useTRPC();
  const refresh = useRefreshContract();
  const { project } = useSession();
  const { locale } = useLook();
  const tell = useTell();
  const open = useMutation(trpc.matters.openAgain.mutationOptions());
  return {
    waiting: open.isPending,
    error: open.error,
    open: (point: SettledPoint) =>
      open.mutate(
        { projectId: project!.id, ...point.opens },
        {
          onSuccess: async () => {
            await refresh();
            onOpen?.(point);
            tell(contractPageWords(locale).openAgain);
          },
        },
      ),
  };
}

export type ContractData = NonNullable<ReturnType<typeof useContract>['data']>;

/**
 * Everything that rests on the contract, asked again after something was answered, dated or confirmed. Who waits for it waits
 * only for what these pages show; the rest of the app follows by itself, so a panel never stays open for another page's list.
 */
export function useRefreshContract(): () => Promise<unknown> {
  const qc = useQueryClient();
  const trpc = useTRPC();
  return async () => {
    await freshen(qc, [trpc.contractPage.pathFilter(), trpc.dates.pathFilter(), trpc.contract.pathFilter(), trpc.reading.pathFilter(), trpc.matters.questions.pathFilter(), trpc.newProject.contractMilestones.queryFilter()]);
    void freshen(qc, [trpc.matters.pathFilter(), trpc.plan.pathFilter(), trpc.outgoing.pathFilter(), trpc.acceptance.pathFilter(), trpc.readiness.pathFilter()]);
  };
}
