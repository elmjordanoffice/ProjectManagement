/**
 * What the Contract page reads (docs/ui/pages/roles.md section 17), put together from the server's own answers: how far the
 * contract's reading is, the questions it leaves, its dates with the fee they release, what payment requests rest on, and
 * the promises nobody has dated. No date is worked out here, and none is counted.
 */
import { useEffect, useMemo, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { freshen } from '../lib/freshen';
import { useTRPC } from '../lib/trpc';
import { useDatesView, useManages } from '../living/data';
import { useDocuments } from '../screens/hooks';
import { useSession } from '../state/session';
import { citedAt, type ClauseAt } from './clauses';

export type ContractView = AppRouterOutputs['contractPage']['view'];
export type ContractShare = ContractView['shares'][number];
export type UndatedPromise = ContractView['undated'][number];
export type ReadingState = AppRouterOutputs['reading']['state'];

/** Where the contract stands: whether there is one, whether its reading is finished, and whether its facts were checked. */
export type ContractStage = 'none' | 'unread' | 'reading' | 'failed' | 'facts' | 'read';

export function stageOf(state: ReadingState, hasContract: boolean): ContractStage {
  if (!hasContract) return 'none';
  const { run, counts, documents } = state;
  const checked = (counts?.confirmed ?? 0) + (counts?.corrected ?? 0);
  if (run?.status === 'queued' || run?.status === 'running' || documents.pending > 0) return 'reading';
  if ((counts?.proposed ?? 0) > 0) return 'facts';
  if (checked > 0) return 'read';
  if (run?.status === 'failed') return 'failed';
  return run ? 'read' : 'unread';
}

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
    trpc.reading.state.queryOptions({ projectId }, { ...on, refetchInterval: (q) => (['queued', 'running'].includes(q.state.data?.run?.status ?? '') || (q.state.data?.documents.pending ?? 0) > 0 ? 2500 : false) }),
  );
  const dates = useDatesView();
  const view = useQuery(trpc.contractPage.view.queryOptions({ projectId }, on));
  const questions = useQuery(trpc.matters.questions.queryOptions({ projectId }, on));
  const setup = useQuery(trpc.contract.setup.queryOptions({ projectId }, on));
  const proposal = useQuery(trpc.contract.propose.queryOptions({ projectId }, { enabled: on.enabled && !!setup.data && !setup.data.setup }));
  const items = useQuery(trpc.reading.items.queryOptions({ projectId }, on));

  // Once Deputy has read it, everything that rests on the reading is asked again.
  const refresh = useRefreshContract();
  const status = state.data?.run?.status ?? null;
  const before = useRef(status);
  useEffect(() => {
    const was = before.current;
    before.current = status;
    if ((was === 'queued' || was === 'running') && status !== 'queued' && status !== 'running') void refresh();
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
          // What the contract gives for the four that payment requests rest on: null once they are confirmed, and until it comes.
          proposal: proposal.data ?? null,
          proposing: setup.data!.setup || proposal.data ? null : { error: proposal.error, retry: () => void proposal.refetch() },
        }
      : null,
    clauses,
  };
}

/** A point of the contract that was settled: what it was, what was said, and when. */
export interface SettledPoint {
  id: string;
  name: string;
  answer: string;
  on: string | null;
  /** What takes it back, where something does: an answer to a question joined the sources and stays. */
  finding: { id: string; version: number } | null;
  /** The words it was asked of, the issue's own first. */
  citations: Findings[number]['citations'];
}

type Questions = AppRouterOutputs['reading']['questions'];
type Findings = AppRouterOutputs['reading']['findings'];

/** The settled points, each once: an answer that closed an issue stands under the issue's own name. */
export function settledPoints(questions: Questions, findings: Findings): SettledPoint[] {
  const closed = findings.filter((f) => f.status !== 'open');
  const answered = questions.flatMap((q) => (q.status === 'answered' && q.answer ? [{ ...q, answer: q.answer }] : []));
  const under = (q: { answer: string }) => closed.find((f) => f.note === q.answer.slice(0, 2000));
  const taken = new Set(answered.map((q) => under(q)?.id));
  return [
    ...answered.map((q) => ({ id: q.id, name: under(q)?.title ?? q.text, answer: q.answer, on: q.answeredOn, finding: null, citations: [...(under(q)?.citations ?? []), ...q.citations] })),
    ...closed.filter((f) => !taken.has(f.id)).map((f) => ({ id: f.id, name: f.title, answer: f.note ?? '', on: null, finding: { id: f.id, version: f.version }, citations: f.citations })),
  ];
}

/** What was settled before this visit, asked for only where nothing is open. */
export function useSettledPoints(): SettledPoint[] {
  const trpc = useTRPC();
  const { project } = useSession();
  const on = { enabled: !!project };
  const questions = useQuery(trpc.reading.questions.queryOptions({ projectId: project?.id ?? '' }, on));
  const findings = useQuery(trpc.reading.findings.queryOptions({ projectId: project?.id ?? '' }, on));
  return questions.data && findings.data ? settledPoints(questions.data, findings.data) : [];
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
    await freshen(qc, [trpc.contractPage.pathFilter(), trpc.dates.pathFilter(), trpc.contract.pathFilter(), trpc.reading.pathFilter(), trpc.matters.questions.pathFilter()]);
    void freshen(qc, [trpc.matters.pathFilter(), trpc.plan.pathFilter(), trpc.outgoing.pathFilter(), trpc.acceptance.pathFilter(), trpc.readiness.pathFilter()]);
  };
}
