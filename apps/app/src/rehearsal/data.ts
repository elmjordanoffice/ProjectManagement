/**
 * The rehearsal room's data (docs/foresight.md section 7): the room, Today's offer, and the answers,
 * for the project's managers. While Deputy joins the signs into ways the room asks again every second.
 */
import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';

export type Room = AppRouterOutputs['rehearsal']['get'];
export type Rehearsal = NonNullable<Room['rehearsal']>;
export type Way = Rehearsal['ways'][number];
export type Sign = Rehearsal['signs'][number];
export type Answer = NonNullable<Way['answer']>;

const POLL_MS = 1000;

/** Whether the person manages the project: the room is theirs alone (section 10). */
export function useManages(): boolean {
  const { projectRole } = useSession();
  return projectRole === 'manager' || projectRole === 'co_manager';
}

export function useRoom(rehearsalId: string | null) {
  const trpc = useTRPC();
  const { project } = useSession();
  const manages = useManages();
  return useQuery(
    trpc.rehearsal.get.queryOptions(
      { projectId: project?.id ?? '', rehearsalId },
      { enabled: !!project && manages, refetchInterval: (q) => (q.state.data?.rehearsal?.waysState === 'waiting' ? POLL_MS : false) },
    ),
  );
}

/** What the pages beside the room count of its latest rehearsal: null where there was none, nothing while it isn't known. */
export const heldOf = (room: Room | undefined) => room && (room.rehearsal ? { ways: room.rehearsal.ways, waiting: room.rehearsal.waysState === 'waiting' } : null);

/** Reads the room, the offer and readiness again after a change. */
export function useRefreshRoom() {
  const trpc = useTRPC();
  const client = useQueryClient();
  return useCallback(
    () =>
      Promise.all([
        client.invalidateQueries({ queryKey: trpc.rehearsal.get.pathKey() }),
        client.invalidateQueries({ queryKey: trpc.rehearsal.offer.pathKey() }),
        client.invalidateQueries({ queryKey: trpc.readiness.get.pathKey() }),
      ]),
    [client, trpc],
  );
}
