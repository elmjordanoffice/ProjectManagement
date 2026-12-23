import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addCalendarDays, type DecisionOutcome, type Matter, type OpenQuestion } from '@almodeer/domain';
import { useCommitments } from '../../commitments/data';
import { useTRPC, useTRPCClient } from '../../lib/trpc';
import { useMatters } from '../../matters/data';
import { usePlanActions } from '../../plan/actions';
import { useCalendar, usePlan } from '../../plan/data';
import type { MovePreview } from './moves';

/** What an answer to a question sends besides its words. */
export interface Answered {
  words: string;
  /** The date it settles on, of the two the contract holds. */
  on?: string;
  /** What the question waited for is in, so its dependencies are met. */
  met?: boolean;
}

/**
 * What the managers' Today reads. The matters come first and everything else hangs on them, so a part's own read is
 * asked for only where the part is there, and each part waits or fails by itself.
 */
export function useDay(projectId: string) {
  const trpc = useTRPC();
  const { read } = useMatters([projectId])[0]!;
  const list = read.data;
  const has = (kind: Matter['kind']) => !!list?.matters.some((m) => m.kind === kind);
  const work = useCommitments();
  const plan = usePlan();
  const calendar = useCalendar(plan.data);
  const call = useQuery(trpc.briefs.forCall.queryOptions({ projectId }, { enabled: has('questions') }));
  const moves = useQuery(trpc.plan.moveUnfinishedPreview.queryOptions({ projectId }, { enabled: has('replan') }));
  const lengths = useMemo(() => new Map((plan.data?.tasks ?? []).map((t) => [t.id, t.duration])), [plan.data]);
  return { read, list, work, plan, calendar, call, moves, lengthOf: (taskId: string) => lengths.get(taskId) ?? null };
}

export type Day = ReturnType<typeof useDay>;

/** How long "Not this week" puts a matter off. Something new in it brings it back sooner. */
const WEEK = 7;

/** Everything a press on Today does. Each gives back what the server kept, or throws what it refused with. */
export function useDayActs(projectId: string, today: string) {
  const trpc = useTRPC();
  const client = useTRPCClient();
  const qc = useQueryClient();
  const plan = usePlanActions();
  const change = <I, O>(kind: string, run: (input: I) => Promise<O>, reread: () => unknown = () => undefined) => ({
    // The key's first part is what says a change is kept, so what needs the person is read again after each (lib/query.ts).
    mutationKey: [['today', kind]],
    mutationFn: run,
    // What it failed with is said beside the button that was pressed.
    meta: { saysWhy: true },
    onSuccess: () => void reread(),
  });
  const ask = useMutation(change('ask', (input: { taskIds: string[]; inPerson: boolean }) => client.notHeard.askForDate.mutate({ projectId, ...input }), () => qc.invalidateQueries(trpc.notHeard.pathFilter())));
  const answer = useMutation(
    change(
      'answer',
      ({ question: q, given }: { question: OpenQuestion; given: Answered }) => {
        const versions = (rows: readonly { id: string; version: number }[]) => rows.map(({ id, version }) => ({ id, version }));
        return client.matters.answer.mutate({
          projectId,
          key: q.key,
          answer: given.words,
          question: q.question ? { id: q.question.id, version: q.question.version } : null,
          findings: versions(q.findings),
          dependencies: given.met ? versions(q.entries.filter((e) => e.kind === 'dependency')) : [],
          date: q.dated && given.on ? { taskId: q.dated.taskId, version: q.dated.version, on: given.on } : null,
          fromClient: true,
        });
      },
      // The answer is a source, settles issues and may set a date, so the contract's pages, the registers and the Schedule all change with it.
      () => qc.invalidateQueries({ predicate: (query) => !isMatters(query.queryKey) }),
    ),
  );
  const notYet = useMutation(change('notYet', (input: { key: string; note: string }) => client.matters.notYet.mutate({ projectId, ...input }), () => qc.invalidateQueries(trpc.briefs.pathFilter())));
  const putOff = useMutation(change('putOff', (input: { parts: string[]; until: string | null }) => client.matters.putOff.mutate({ projectId, ...input })));
  const outcome = useMutation(
    change('outcome', (input: { id: string; version: number; outcome: DecisionOutcome }) => client.decisions.recordOutcome.mutate({ ...input, note: null }), () => qc.invalidateQueries(trpc.decisions.pathFilter())),
  );
  const remind = useMutation(change('remind', (input: { id: string; on: boolean }) => client.decisions.remind.mutate(input), () => qc.invalidateQueries(trpc.decisions.pathFilter())));

  return {
    ask: (taskIds: string[], inPerson = false) => ask.mutateAsync({ taskIds, inPerson }),
    answer: (question: OpenQuestion, given: Answered) => answer.mutateAsync({ question, given }),
    notYet: (question: OpenQuestion, note: string) => notYet.mutateAsync({ key: question.key, note }),
    /** Puts the matter off until this day next week, and gives the way back. */
    putOff: async (parts: string[]) => {
      await putOff.mutateAsync({ parts, until: addCalendarDays(today, WEEK) });
      return () => putOff.mutateAsync({ parts, until: null });
    },
    /** Moves the work as the preview showed it. Null when the plan has changed since: it is read again then. */
    move: (preview: MovePreview) => plan.moveUnfinished(preview.updates.map(({ taskId, version }) => ({ taskId, version }))),
    outcome: (id: string, version: number, turned: DecisionOutcome) => outcome.mutateAsync({ id, version, outcome: turned }),
    remind: async (id: string) => {
      await remind.mutateAsync({ id, on: true });
      return () => remind.mutateAsync({ id, on: false });
    },
  };
}

export type DayActs = ReturnType<typeof useDayActs>;

const isMatters = (key: readonly unknown[]) => Array.isArray(key[0]) && key[0][0] === 'matters';
