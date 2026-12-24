/** What an owner says of their own work, or the manager writes down for one who can't sign in: how sure they are, or the day it lands. */
import { useMutation, useMutationState, useQueryClient } from '@tanstack/react-query';
import type { Confidence } from '@almodeer/domain';
import { useTRPC } from '../lib/trpc';
import { useTaskPage, type ActivityItem } from './useTask';
import type { Owner } from './view';

/** What goes with an answer: words, a new percent, and Deputy's draft where they came from one. */
export interface With {
  note?: string | null;
  percent?: number | null;
  draftId?: string | null;
}

export type Said = Extract<ActivityItem, { kind: 'checkin' }>;

const OF = ['commitments.checkIn', 'commitments.expectLanding'];

export function useAnswer(owner: Owner | null) {
  const { task, projectId, activity, today, refresh, snapshot } = useTaskPage();
  const trpc = useTRPC();
  const qc = useQueryClient();
  // Offline it waits here, and the panel says so; anywhere else in the app a save fails at once.
  const how = { meta: { saysWhy: true }, networkMode: 'online' as const, onSuccess: () => refresh() };
  const sure = useMutation(trpc.commitments.checkIn.mutationOptions(how));
  const land = useMutation(trpc.commitments.expectLanding.mutationOptions(how));
  const back = useMutation(trpc.commitments.takeBack.mutationOptions({ meta: { saysWhy: true }, onSuccess: () => refresh() }));
  const mine = snapshot.people.find((p) => p.id === snapshot.myPersonId)?.name;
  const [waiting] = useMutationState({
    filters: {
      predicate: ({ options, state }) => {
        const sent = state.variables as { taskId?: string; personId?: string } | undefined;
        return state.isPaused && OF.includes((options.mutationKey?.[0] as string[] | undefined)?.join('.') ?? '') && sent?.taskId === task.id && sent.personId === owner?.id;
      },
    },
    select: (mutation) => ({ mutation, sent: mutation.state.variables as { confidence?: Confidence; expectedOn?: string } }),
  });
  // Given today, by whoever is reading: only that can be taken back.
  const given =
    (activity.data?.items.findLast((i) => i.kind === 'checkin' && i.checkedOn === today && i.personName === owner?.name && (owner.me ? i.recordedBy === null : i.recordedBy === mine)) as Said | undefined) ?? null;
  const base = { projectId, taskId: task.id, personId: owner?.id ?? '' };
  const again = () => {
    sure.reset();
    land.reset();
    back.reset();
  };
  return {
    given,
    waiting: waiting?.sent ?? null,
    say: (confidence: Confidence, more: With = {}) => {
      again();
      sure.mutate({ ...base, confidence, percent: null, note: null, draftId: null, ...more });
    },
    land: (expectedOn: string, more: With = {}, then?: () => void) => {
      again();
      land.mutate({ ...base, expectedOn, percent: null, note: null, draftId: null, ...more }, { onSuccess: then });
    },
    /** Takes back the last answer given today, as if it had not been given. */
    undo: () => {
      if (waiting) {
        qc.getMutationCache().remove(waiting.mutation);
        again();
      } else if (given) back.mutate({ projectId, checkinId: given.id });
    },
    undoing: back.isPending,
    pending: (sure.isPending && !sure.isPaused) || (land.isPending && !land.isPaused),
    /** What is on its way, or what couldn't be saved. */
    sent: sure.variables ?? null,
    error: sure.error ?? land.error ?? back.error,
    forget: again,
  };
}
