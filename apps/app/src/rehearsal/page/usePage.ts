/**
 * What the Rehearsal room reads: the rehearsal, and for the latest one the plan its drawings are worked out on, the
 * contract's words its dates stand on, the question each way waits for and the people its letters go to.
 */
import { useMemo } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useTRPC } from '../../lib/trpc';
import type { OpenQuestions } from '../../matters/questions';
import { usePlan, type PlanSnapshot } from '../../plan/data';
import { usePeople } from '../../screens/hooks';
import { useSession } from '../../state/session';
import { useManages, useRefreshRoom, useRoom, type Room } from '../data';
import type { Quoted } from './items';
import { asIsOf, type AsIs } from './reach';

export interface RoomPage {
  room: Room;
  /** The day its words are read on: today, or the day an earlier rehearsal was held. */
  today: string;
  /** The latest rehearsal of a project that isn't archived, where alone anything is answered. */
  live: boolean;
  /** Null for an earlier rehearsal, whose plan has moved on, and where there is no Schedule. */
  asIs: AsIs | null;
  plan: PlanSnapshot | null;
  quotes: readonly Quoted[];
  questions: OpenQuestions | null;
  parties: NonNullable<ReturnType<typeof usePeople>['data']>['parties'];
}

export function useRoomPage(rehearsalId: string | null): { page: RoomPage | null; failed: { error: unknown; retry: () => void } | null } {
  const trpc = useTRPC();
  const { project } = useSession();
  const manages = useManages();
  const room = useRoom(rehearsalId);
  const live = !!project && !project.archivedOn && manages && !!room.data?.rehearsal && !room.data.rehearsal.readOnly;
  const at = { projectId: project?.id ?? '' };
  const whatIf = useQuery(trpc.whatIf.get.queryOptions({ ...at, id: null }, { enabled: live }));
  const plan = usePlan();
  const items = useQuery(trpc.reading.items.queryOptions(at, { enabled: live }));
  const questions = useQuery(trpc.matters.questions.queryOptions(at, { enabled: live }));
  const people = usePeople();
  // The drawings are worked out on the plan, so the room waits for it. The contract's words may come after, or not at all.
  const waits = live && (whatIf.isPending || plan.isPending);
  const asIs = useMemo(() => (live && whatIf.data ? asIsOf(whatIf.data.plan) : null), [live, whatIf.data]);
  const quotes = useMemo(
    () => [
      ...(items.data ?? []).flatMap((x) => x.citations.map((c): Quoted => ({ documentId: c.documentId, passageId: c.passageId, documentTitle: c.documentTitle, clause: c.clauseRef, quote: c.quote }))),
      ...(questions.data?.questions ?? []).flatMap((q) => q.quotes),
    ],
    [items.data, questions.data],
  );
  const page = useMemo(
    (): RoomPage | null =>
      room.data && !waits
        ? {
            room: room.data,
            today: (live ? (asIs?.plan.today ?? plan.data?.today) : null) ?? room.data.rehearsal?.heldOn ?? plan.data?.today ?? '',
            live,
            asIs,
            plan: plan.data ?? null,
            quotes,
            questions: questions.data ?? null,
            parties: people.data?.parties ?? [],
          }
        : null,
    [room.data, waits, live, asIs, plan.data, quotes, questions.data, people.data],
  );
  return { page, failed: room.isError && !room.data ? { error: room.error, retry: () => void room.refetch() } : null };
}

/** Rehearsing, keeping an answer and taking one back. Each says its own failure where it was pressed. */
export function useRoomActs() {
  const trpc = useTRPC();
  const refresh = useRefreshRoom();
  const own = { meta: { saysWhy: true }, onSuccess: () => refresh() };
  return {
    start: useMutation(trpc.rehearsal.start.mutationOptions(own)),
    answer: useMutation(trpc.rehearsal.answer.mutationOptions(own)),
    takeBack: useMutation(trpc.rehearsal.takeBackAnswer.mutationOptions(own)),
  };
}
export type RoomActs = ReturnType<typeof useRoomActs>;
