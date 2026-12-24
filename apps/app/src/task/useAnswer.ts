/** What an owner says of their own work, or the manager writes down for one who can't sign in: how sure they are, or the day it lands. */
import { onlineManager, useMutation } from '@tanstack/react-query';
import type { Confidence } from '@almodeer/domain';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTaskPage, type ActivityItem } from './useTask';
import { keepWaiting, refusalOf, useWaiting, waitingKey, type Answer } from './waiting';
import type { Owner } from './view';

/** What goes with an answer: words, a new percent, and Deputy's draft where they came from one. */
export interface With {
  note?: string | null;
  percent?: number | null;
  draftId?: string | null;
}

export type Said = Extract<ActivityItem, { kind: 'checkin' }>;

export function useAnswer(owner: Owner | null) {
  const { task, projectId, activity, today, refresh, snapshot } = useTaskPage();
  const { me, org } = useSession();
  const trpc = useTRPC();
  // Without a connection it is kept on the device until it can go, and the panel says so; anywhere else in the app a save fails at once.
  const key = waitingKey(me.user.id, org.id, task.id, owner?.id ?? '');
  const kept = useWaiting(key);
  const waiting = kept && !kept.refused ? kept : null;
  const refused = kept?.refused ? kept : null;
  const drop = () => keepWaiting(key, null);
  const how = { meta: { saysWhy: true }, onSuccess: () => (drop(), refresh()) };
  const sure = useMutation(trpc.commitments.checkIn.mutationOptions(how));
  const land = useMutation(trpc.commitments.expectLanding.mutationOptions(how));
  const back = useMutation(trpc.commitments.takeBack.mutationOptions({ meta: { saysWhy: true }, onSuccess: () => refresh() }));
  const mine = snapshot.people.find((p) => p.id === snapshot.myPersonId)?.name;
  // Given today, by whoever is reading: only that can be taken back.
  const given =
    (activity.data?.items.findLast((i) => i.kind === 'checkin' && i.checkedOn === today && i.personName === owner?.name && (owner.me ? i.recordedBy === null : i.recordedBy === mine)) as Said | undefined) ?? null;
  const base = { projectId, taskId: task.id, personId: owner?.id ?? '' };
  const again = () => {
    sure.reset();
    land.reset();
    back.reset();
  };
  const plain = ({ percent = null, note = null, draftId = null }: With) => ({ percent, note, draftId });
  /** Without a connection: keeps it, in the place of the one before. */
  const waits = (answer: Answer) => {
    // What was recorded from here a moment ago may not have been read back yet.
    const read = activity.data?.items.findLast((i) => i.kind === 'checkin' && i.personName === owner?.name) as Said | undefined;
    const seen = [read?.id, sure.data?.checkinId, land.data?.checkinId].filter((id) => id !== undefined);
    again();
    if (onlineManager.isOnline()) {
      // What is said now is newer than what still waits to go. One that was refused stays until this has gone.
      if (waiting) drop();
      return false;
    }
    keepWaiting(key, { ...base, ...answer, org: org.id, task: task.name, seen, done: task.percentComplete, at: Date.now(), refused: null });
    return true;
  };
  return {
    given,
    waiting,
    /** An answer that waited and couldn't be recorded when it went. */
    refused,
    letGo: drop,
    /** `then` is called once it is kept, here or by the server, also where its page is closed by then. */
    say: (confidence: Confidence, more: With = {}, then?: () => void) => {
      const answer = { confidence, ...plain(more) };
      if (waits({ ...answer, expectedOn: null })) then?.();
      else void sure.mutateAsync({ ...base, ...answer }).then(then, () => undefined);
    },
    land: (expectedOn: string, more: With = {}, then?: () => void) => {
      const answer = { expectedOn, ...plain(more) };
      if (waits({ ...answer, confidence: null })) then?.();
      else void land.mutateAsync({ ...base, ...answer }).then(then, () => undefined);
    },
    /** Takes back the last answer given today, as if it had not been given. */
    undo: () => {
      if (waiting) {
        drop();
        again();
      } else if (given) back.mutate({ projectId, checkinId: given.id });
    },
    undoing: back.isPending,
    pending: sure.isPending || land.isPending,
    /** What is on its way, or what couldn't be saved. */
    sent: sure.variables ?? null,
    error: sure.error ?? land.error ?? back.error,
    why: refused && refusalOf(refused),
  };
}
