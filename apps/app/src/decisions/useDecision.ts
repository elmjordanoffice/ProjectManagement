/**
 * What a decision's page reads, and what a person does there. The server decides who may read it, who decides it and who
 * may prepare it, and refuses what isn't theirs; a decision, a question that was sent and how it turned out stand once
 * they are kept, so none of them has a way back.
 */
import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { DecisionOutcome, SponsorAsk, WorkCalendar } from '@almodeer/domain';
import type { AppRouterInputs } from '@almodeer/server/router';
import { WORKING_POLL_MS } from '../commitments/data';
import { calendarOf } from '../commitments/page/useSayWhen';
import { ownVersions } from '../lib/ownVersions';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useRefreshMoney, type DecisionPage } from '../money/data';
import { usePlan, type PlanSnapshot } from '../plan/data';
import { usePeople } from '../screens/hooks';
import { useSession } from '../state/session';

type Parties = NonNullable<ReturnType<typeof usePeople>['data']>['parties'];

export interface DecisionRead {
  of: DecisionPage;
  parties: Parties;
  /** Who decides whatever nobody else was asked. */
  manager: { id: string; name: string } | null;
  plan: PlanSnapshot | null;
  calendar: Pick<WorkCalendar, 'isWorkday'>;
  /** The reader is the project manager, who asks the sponsor and decides. */
  leads: boolean;
}

const EVERY_DAY = { isWorkday: () => true };

/** On an archived project a decision is read as it stands, and nobody answers, changes or adds to it. */
const asRead = (page: DecisionPage): DecisionPage => ({ ...page, canManage: false, canDecide: false, canRaiseRisk: false, ask: page.ask && { ...page.ask, mine: false } });

export function useDecision(id: string) {
  const trpc = useTRPC();
  const { project, projectRole } = useSession();
  const page = useQuery(trpc.decisions.get.queryOptions({ projectId: project?.id ?? '', id }, { enabled: !!project && !!id, refetchInterval: (q) => (q.state.data?.deputy?.running ? WORKING_POLL_MS : false) }));
  const people = usePeople();
  const plan = usePlan();
  const read = useMemo((): DecisionRead | null => {
    // Who holds it is said over the question, so the page needs the people, and doesn't wait for a plan that only tells its days off.
    if (!page.data || !people.data) return null;
    const { parties } = people.data;
    const calendar = plan.data?.calendar;
    return {
      of: project?.archivedOn ? asRead(page.data) : page.data,
      parties,
      manager: parties.flatMap((p) => p.people).find((p) => p.projectRole === 'manager') ?? null,
      plan: plan.data ?? null,
      calendar: calendar ? calendarOf(calendar.workingWeekdays, calendar.holidays) : EVERY_DAY,
      leads: projectRole === 'manager',
    };
  }, [page.data, people.data, plan.data, projectRole, project?.archivedOn]);
  const unread = [page, people].filter((q) => q.error && !q.data);
  return { read, error: unread[0]?.error ?? null, retry: () => void Promise.all(unread.map((q) => q.refetch())) };
}

type Decide = Omit<AppRouterInputs['decisions']['decide'], 'id' | 'version' | 'language'>;
type Written = Omit<AppRouterInputs['decisions']['update'], 'id'>;

/** Every change to one decision. Each reads it again before it says that it is done. */
export function useDecisionActs({ id, version }: { id: string; version: number }, language: 'en' | 'ar') {
  const trpc = useTRPC();
  const client = useTRPCClient();
  const qc = useQueryClient();
  const refresh = useRefreshMoney();
  const of = { id, version };
  const [own] = useState(ownVersions);
  const change = <I, O>(kind: string, run: (input: I) => Promise<O>, reread: () => Promise<unknown> = refresh) => ({
    mutationKey: [['decisions', kind]],
    mutationFn: run,
    meta: { saysWhy: true },
    // Refused, it may have changed meanwhile: that is said at once, and the page says what it is now as soon as it has read it.
    onSettled: (_kept: O | undefined, refused: unknown) => {
      const read = reread();
      return refused ? undefined : read;
    },
  });
  const answered = () => Promise.all([refresh(), ...[trpc.sponsor, trpc.status, trpc.comments].map((part) => qc.invalidateQueries(part.pathFilter()))]);
  return {
    decide: useMutation(change('decide', (input: Decide) => client.decisions.decide.mutate({ ...of, ...input, language }))),
    answer: useMutation(change('answer', (input: { optionId: string; reason: string | null }) => client.sponsor.answer.mutate({ ...of, ...input }), answered)),
    remind: useMutation(change('remind', (on: boolean) => client.decisions.remind.mutate({ id, on }))),
    ask: useMutation(change('ask', (input: { personId: string; asks: SponsorAsk; decideBy: string | null; ask: boolean }) => client.decisions.addressSponsor.mutate({ ...of, ...input }))),
    withdraw: useMutation(change('withdraw', () => client.decisions.withdrawAsk.mutate(of))),
    /** At the version its panel read, which may be older than the page's where somebody else changed it and the person has yet to be told. */
    update: useMutation(change('update', (input: Written) => client.decisions.update.mutate({ id, ...input }))),
    addOption: useMutation(change('addOption', (input: { label: string; consequence: string | null }) => client.decisions.addOption.mutate({ ...of, ...input }))),
    removeOption: useMutation(change('removeOption', (optionId: string) => client.decisions.removeOption.mutate({ ...of, optionId }))),
    askDeputy: useMutation(change('askDeputy', () => client.decisions.askDeputy.mutate({ id, language }))),
    outcome: useMutation(change('outcome', (input: { outcome: DecisionOutcome; note: string | null }) => client.decisions.recordOutcome.mutate({ id, version: own.of(id, version), ...input }))),
    /** `version`: as the page read it at the press. */
    lookBack: useMutation(
      change('lookBack', async (input: { on: string | null; version: number }) => {
        const now = await client.decisions.setLookBack.mutate({ id, version: own.of(id, input.version), lookBackOn: input.on });
        own.keep(id, now);
        return now;
      }),
    ),
    raise: useMutation(change('raise', (input: { optionId: string; title: string }) => client.decisions.raiseRisk.mutate({ id, language, ...input }))),
    settle: useMutation(change('settle', (input: { findingId: string; version: number; note: string }) => client.reading.setFinding.mutate({ ...input, status: 'resolved' }))),
    confirm: useMutation(change('confirm', (input: { id: string; version: number }) => client.registers.confirm.mutate({ table: 'register_entry', ...input }))),
    remove: useMutation(change('remove', () => client.decisions.remove.mutate(of), () => Promise.resolve())),
  };
}
export type DecisionActs = ReturnType<typeof useDecisionActs>;
