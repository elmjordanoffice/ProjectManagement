/**
 * A client's request on a project whose work runs in sprints, decided in scope, becomes an item of the backlog with one
 * press (docs/delivery-and-agile.md section 13.3): a story at its foot, shared with the party that asked. It is the project
 * manager's, as deciding the request is. Once it is there, this names the item and opens it.
 */
import { useEffect } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { corners } from '@almodeer/tokens';
import { Ground } from '../kit/Ground';
import { useLook } from '../kit/look';
import { Act, NotSaved, Second } from '../kit/parts';
import { Words } from '../kit/Words';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { useSave, useSprintWords } from './useWork';

/** `status` is the request's own, as its page shows it: once it changes, whether it can be added is asked again. */
export function RequestToBacklog({ requestId, status }: { requestId: string; status: string }) {
  const { m } = useLook();
  const words = m.sprints.request;
  const w = useSprintWords('');
  const trpc = useTRPC();
  const client = useTRPCClient();
  const save = useSave();
  const { project } = useSession();
  const state = useQuery(trpc.backlog.requestState.queryOptions({ projectId: project?.id ?? '', requestId }, { enabled: !!project }));
  const { refetch } = state;
  useEffect(() => {
    void refetch();
  }, [status, refetch]);
  const s = state.data;
  if (!s || !s.offered || (!s.inScope && !s.added)) return null;
  return (
    <Ground of="quiet" style={{ borderRadius: corners.card, paddingVertical: 16, paddingHorizontal: 18, gap: 10, alignItems: 'flex-start' }}>
      {s.added ? (
        <>
          <Words>{w.named(words.added, s.added.name)}</Words>
          <Act href={`/plan/backlog?item=${s.added.id}`}>{m.agile.pages.backlog}</Act>
        </>
      ) : (
        <>
          <Words>{words.offered}</Words>
          {save.why ? <NotSaved why={save.why} /> : null}
          <View style={{ flexDirection: 'row' }}>
            <Second waiting={save.busy} onPress={() => save.run(() => client.backlog.requestToBacklog.mutate({ projectId: project!.id, requestId }), words.addedToast, () => void refetch())}>
              {words.add}
            </Second>
          </View>
        </>
      )}
    </Ground>
  );
}
