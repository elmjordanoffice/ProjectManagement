import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addCalendarDays, type AcceptedMilestone, type Confidence, type DecisionOutcome, type Matter, type OpenQuestion } from '@almodeer/domain';
import type { AppRouterInputs } from '@almodeer/server/router';
import { useCommitments } from '../commitments/data';
import { vibrate } from '../kit/vibrate';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useMatters } from '../matters/data';
import { useRefreshMoney } from '../money/data';
import { usePlanActions } from '../plan/actions';
import { useCalendar, usePlan } from '../plan/data';
import { refreshFromPlan } from '../plan/refresh';
import type { MovePreview } from './manager/moves';

/** What an answer to a question sends besides its words. */
export interface Answered {
  words: string;
  /** The date it settles on, of the two the contract holds. */
  on?: string;
  /** What the question waited for is in, so its dependencies are met. */
  met?: boolean;
}

/** What someone says about a piece of their own work: that it is done, the day a late one lands on, or how sure they are of its date. */
export type Word = { taskId: string; personId: string; /** How far it is, where they changed it. */ percent: number | null; /** What would help. */ note: string | null } & ({ done: true } | { on: string } | { level: Confidence });

/**
 * What a project's Today reads, whoever it is for. The matters come first and everything else hangs on them, so a part's own read is
 * asked for only where the part is there, and each part waits or fails by itself.
 */
export function useDay(projectId: string, { plan: readsPlan = true, matters = true }: { /** Left out for a page that shows nobody's work. */ plan?: boolean; /** Left out where nothing can need the reader: an archived project, or one they only follow. */ matters?: boolean } = {}) {
  const trpc = useTRPC();
  const { read } = useMatters([projectId], matters)[0]!;
  const list = read.data;
  const has = (kind: Matter['kind']) => !!list?.matters.some((m) => m.kind === kind);
  const work = useCommitments(readsPlan);
  const plan = usePlan(readsPlan);
  const calendar = useCalendar(plan.data);
  const call = useQuery(trpc.briefs.forCall.queryOptions({ projectId }, { enabled: has('questions') }));
  const moves = useQuery(trpc.plan.moveUnfinishedPreview.queryOptions({ projectId }, { enabled: has('replan') }));
  const lengths = useMemo(() => new Map((plan.data?.tasks ?? []).map((t) => [t.id, t.duration])), [plan.data]);
  const nameOf = (taskId: string): string | null => work.data?.commitments.find((c) => c.taskId === taskId)?.name ?? null;
  return { read, list, work, plan, calendar, call, moves, lengthOf: (taskId: string) => lengths.get(taskId) ?? null, nameOf };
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
  const rereadDecisions = useRefreshMoney();
  const change = <I, O>(kind: string, run: (input: I) => Promise<O>, reread: () => unknown = () => undefined) => ({
    // A change with a name of its own is heard on its way back, and what needs the person is read again then, once (lib/query.ts).
    mutationKey: [['today', kind]],
    mutationFn: run,
    // What it failed with is said beside the button that was pressed.
    meta: { saysWhy: true },
    onSuccess: () => void reread(),
  });
  const ask = useMutation(change('ask', (input: { taskIds: string[]; inPerson: boolean }) => client.notHeard.askForDate.mutate({ projectId, ...input }), () => qc.invalidateQueries(trpc.notHeard.pathFilter())));
  const unask = useMutation(change('unask', (answerIds: string[]) => client.notHeard.takeBack.mutate({ projectId, answerIds }), () => qc.invalidateQueries(trpc.notHeard.pathFilter())));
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
  const decide = useMutation(
    change(
      'decide',
      (input: { id: string; version: number; optionId: string; reason: string | null }) => client.sponsor.answer.mutate(input),
      () => Promise.all([trpc.sponsor, trpc.status, trpc.decisions, trpc.comments].map((part) => qc.invalidateQueries(part.pathFilter()))),
    ),
  );
  const settle = useMutation(change('settle', (input: AppRouterInputs['decisions']['decide']) => client.decisions.decide.mutate(input), rereadDecisions));
  // What was said is progress too: the plan, the task, and what the manager is shown of either.
  const saidAgain = () => Promise.all([trpc.commitments, trpc.plan, trpc.tasks, trpc.people, trpc.briefs, trpc.notHeard].map((part) => qc.invalidateQueries(part.pathFilter())));
  const word = useMutation(
    change(
      'word',
      (said: Word) => {
        const { taskId, personId, percent, note } = said;
        const of = { projectId, taskId, personId, note };
        if ('on' in said) return client.commitments.expectLanding.mutate({ ...of, percent, expectedOn: said.on });
        return client.commitments.checkIn.mutate('done' in said ? { ...of, percent: 100, confidence: 'sure' } : { ...of, percent, confidence: said.level });
      },
      saidAgain,
    ),
  );
  const takeBack = useMutation(change('takeBack', (input: { checkinId: string }) => client.commitments.takeBack.mutate({ projectId, ...input }), saidAgain));
  const accept = useMutation(
    change(
      'accept',
      (input: { id: string; version: number; accept: boolean; note: string | null }) => client.acceptance.answer.mutate({ projectId, ...input }),
      () => Promise.all([trpc.acceptance, trpc.commitments, trpc.since].map((part) => qc.invalidateQueries(part.pathFilter()))),
    ),
  );
  const progress = useMutation(change('progress', (input: { taskId: string; version: number; status: AcceptedMilestone['recorded']['status'] | 'done'; percent?: number }) => client.tasks.updateProgress.mutate(input), () => refreshFromPlan(qc, trpc)));
  const offer = useMutation(change('offer', (stands: boolean) => (stands ? client.rehearsal.offerAgain : client.rehearsal.dismissOffer).mutate({ projectId }), () => qc.invalidateQueries(trpc.rehearsal.pathFilter())));
  const remind = useMutation(change('remind', (input: { id: string; on: boolean }) => client.decisions.remind.mutate(input), () => qc.invalidateQueries(trpc.decisions.pathFilter())));

  return {
    /** Asks the owners for a day, and gives the way back. */
    ask: async (taskIds: string[], inPerson = false) => {
      const sent = await ask.mutateAsync({ taskIds, inPerson });
      return { ...sent, undo: () => unask.mutateAsync(sent.answerIds) };
    },
    answer: (question: OpenQuestion, given: Answered) => answer.mutateAsync({ question, given }),
    notYet: (question: OpenQuestion, note: string) => notYet.mutateAsync({ key: question.key, note }),
    /** Puts the matter off for so many days, a week unless it says otherwise, and gives the way back. */
    putOff: async (parts: string[], days = WEEK) => {
      await putOff.mutateAsync({ parts, until: addCalendarDays(today, days) });
      return () => putOff.mutateAsync({ parts, until: null });
    },
    /** Moves the work as the preview showed it. Null when the plan has changed since: it is read again then. */
    move: (preview: MovePreview) => plan.moveUnfinished(preview.updates.map(({ taskId, version }) => ({ taskId, version }))),
    /** The sponsor's answer, with its reason where there is one. It is a decision, so it stands: there is no way back from here. */
    decide: (input: { id: string; version: number; optionId: string; reason: string | null }) => decide.mutateAsync(input),
    /** The project's own decision, with its reason. Once it is kept it stands. */
    settle: (input: AppRouterInputs['decisions']['decide']) => settle.mutateAsync(input),
    /** The client's answer to a delivery. It is dated and signed, so it stands: there is no way back from here. */
    accept: (input: { id: string; version: number; accept: boolean; note: string | null }) => accept.mutateAsync(input),
    /** What somebody says of their own work, and the way to take it back today. */
    word: async (said: Word) => {
      const { checkinId } = await word.mutateAsync(said);
      return () => takeBack.mutateAsync({ checkinId });
    },
    /** Marks an accepted milestone met in the Schedule, as often as it is done again, and gives the way back each time. */
    markMet: ({ taskId, recorded, ...milestone }: AcceptedMilestone) => {
      let { version } = milestone;
      const set = async (to: { status: 'done' } | AcceptedMilestone['recorded']) => {
        ({ version } = await progress.mutateAsync({ taskId, version, ...to }));
      };
      return async () => {
        await set({ status: 'done' });
        vibrate('met');
        return () => set(recorded);
      };
    },
    /** Stops offering the rehearsal while the stage lasts, and gives the way back. */
    dismissRehearsal: async () => {
      await offer.mutateAsync(false);
      return () => offer.mutateAsync(true);
    },
    outcome: (id: string, version: number, turned: DecisionOutcome) => outcome.mutateAsync({ id, version, outcome: turned }),
    remind: async (id: string) => {
      await remind.mutateAsync({ id, on: true });
      return () => remind.mutateAsync({ id, on: false });
    },
  };
}

export type DayActs = ReturnType<typeof useDayActs>;

const isMatters = (key: readonly unknown[]) => Array.isArray(key[0]) && key[0][0] === 'matters';
