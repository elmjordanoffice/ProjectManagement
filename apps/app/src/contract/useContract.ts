/**
 * What the Contract page reads (docs/ui/pages/roles.md section 17), put together from the server's own answers: how far the
 * contract's reading is, the questions it leaves, its dates with the fee they release, what payment requests rest on, and
 * the promises nobody has dated. No date is worked out here, and none is counted.
 */
import { useEffect, useMemo, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { AppRouterOutputs } from '@almodeer/server/router';
import type { TermsDate, TermsShare } from '../drawings';
import { freshen } from '../lib/freshen';
import { useTRPC } from '../lib/trpc';
import { useDatesView, useManages, type CalendarRowView, type DatesView } from '../living/data';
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

/** How many dates stand on the line beside each other before their names are no help. The list has them all. */
export const ON_THE_LINE = 9;

const isDone = (row: CalendarRowView): boolean => row.occurrence?.mark?.status === 'done';

/** The dates that stand on the line: the plan's own milestones with a date in the contract, those that release a share kept first. */
export function datesOnTheLine(view: DatesView, shares: readonly ContractShare[]): { shown: CalendarRowView[]; rest: number } {
  const all = (['earlier', 'passed', 'coming_up', 'later'] as const)
    .flatMap((group) => view.groups[group])
    .filter((row) => row.source === 'plan' && row.occurrence?.on && row.occurrence.subject?.kind === 'task')
    .sort((a, b) => a.occurrence!.on!.localeCompare(b.occurrence!.on!));
  if (all.length <= ON_THE_LINE) return { shown: all, rest: 0 };
  const releases = (row: CalendarRowView) => shares.some((s) => s.taskId === row.occurrence!.subject!.id);
  const weight = (row: CalendarRowView) => (releases(row) ? 0 : row.occurrence!.state === 'passed' ? 1 : isDone(row) ? 3 : 2);
  const kept = new Set([...all].sort((a, b) => weight(a) - weight(b)).slice(0, ON_THE_LINE));
  return { shown: all.filter((row) => kept.has(row)), rest: all.length - kept.size };
}

export interface ShareSaid {
  notRequested: string;
  requested: string;
  paid: string;
}

/** The line and the bar, for the drawing. A share whose day a manager gave, such as the signature, stands on that day. */
export function termsOf(view: DatesView, contract: ContractView, w: ShareSaid): { today: string; dates: TermsDate[]; shares: TermsShare[]; rest: number } {
  const { shown, rest } = datesOnTheLine(view, contract.shares);
  const after = (s: ContractShare | undefined, met: boolean) => (!s ? null : s.request?.paid ? w.paid : s.request?.status === 'sent' ? w.requested : met ? w.notRequested : null);
  const dates = shown.map((row): TermsDate => {
    const { on, candidates, subject, delivered } = row.occurrence!;
    const other = candidates && candidates.length > 1 ? (candidates.find((c) => c.date !== on)?.date ?? null) : null;
    const met = isDone(row);
    // Delivered and waiting for its party, it stands on the day it was delivered, open.
    if (delivered) return { id: subject!.id, name: row.label, due: { on: delivered.on }, met: false, delivered: true };
    return { id: subject!.id, name: row.label, due: { on: on!, or: other }, met, after: after(contract.shares.find((s) => s.taskId === subject!.id), met) };
  });
  const own = contract.shares.flatMap((s): TermsDate[] => (s.taskId === null && s.happenedOn ? [{ id: s.id, name: s.trigger, due: { on: s.happenedOn }, met: true, after: after(s, true) }] : []));
  return {
    today: view.today,
    rest,
    dates: [...own, ...dates].sort((a, b) => a.due.on.localeCompare(b.due.on)),
    shares: contract.shares
      .filter((s) => s.percentage !== null)
      .map((s) => ({ id: s.id, percent: s.percentage!, trigger: s.trigger, date: s.taskId ?? (s.happenedOn ? s.id : null), after: after(s, false) })),
  };
}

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
          proposal: proposal.data ?? null,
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

/** Everything the page reads, asked again after something was answered, dated or confirmed on it. */
export function useRefreshContract(): () => Promise<unknown> {
  const qc = useQueryClient();
  const trpc = useTRPC();
  return () =>
    freshen(qc, [trpc.contractPage.pathFilter(), trpc.dates.pathFilter(), trpc.contract.pathFilter(), trpc.reading.pathFilter(), trpc.matters.pathFilter(), trpc.plan.pathFilter(), trpc.outgoing.pathFilter(), trpc.acceptance.pathFilter(), trpc.readiness.pathFilter()]);
}
