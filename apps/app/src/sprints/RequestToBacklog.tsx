/**
 * A client request on a project whose work runs in sprints, decided in scope, becomes a backlog item
 * with one tap (docs/delivery-and-agile.md section 13.3): a story at the foot of the backlog, shared
 * with the party it came from. The project manager's, as deciding the request is. Once added, it names
 * the item.
 */
import { useEffect } from 'react';
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { interpolate } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, Text, useToast } from '../ui';
import { sprintsErrorText, useRefreshSprints } from './data';

/** `status` is the request's status as its page shows it: once it changes, such as when the request is decided, whether it can be added is asked again. */
export function RequestToBacklog({ requestId, status }: { requestId: string; status: string }) {
  const t = useTheme();
  const w = t.m.sprints.request;
  const trpc = useTRPC();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshSprints();
  const router = useRouter();
  const { project } = useSession();
  const state = useQuery(trpc.backlog.requestState.queryOptions({ projectId: project?.id ?? '', requestId }, { enabled: !!project }));
  const { refetch } = state;
  useEffect(() => {
    void refetch();
  }, [status, refetch]);
  const add = useMutation({
    mutationFn: () => client.backlog.requestToBacklog.mutate({ projectId: project!.id, requestId }),
    onSuccess: async () => {
      await Promise.all([refresh(), state.refetch()]);
      toast.success(w.addedToast);
    },
    onError: (e) => toast.error(sprintsErrorText(t, e)),
  });
  const s = state.data;
  if (!s || !s.offered || (!s.inScope && !s.added)) return null;
  return (
    <Card>
      <View style={{ gap: space[3] }}>
        {s.added ? (
          <>
            <Text variant="body">{interpolate(w.added, { name: s.added.name })}</Text>
            <View style={{ alignItems: 'flex-start' }}>
              <Button label={t.m.agile.pages.backlog} variant="quiet" size="small" onPress={() => router.push(`/plan/backlog?item=${s.added!.id}` as Href)} />
            </View>
          </>
        ) : (
          <>
            <Text variant="body">{w.offered}</Text>
            <View style={{ alignItems: 'flex-start' }}>
              <Button label={w.add} variant="primary" loading={add.isPending} onPress={() => add.mutate()} />
            </View>
          </>
        )}
      </View>
    </Card>
  );
}
