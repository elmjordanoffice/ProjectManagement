import { useRouter, type Href } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { flowRetrospectiveDueText } from '@almodeer/i18n';
import { NotSaved, Second, useLook, Words } from '../kit';
import { useFlowRetrospectives, useRefreshFlow } from '../flow/data';
import { useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { Part } from './Parts';

/** Work with no sprints is looked back on every four weeks: when the next is due, for whoever may start it. */
export function useRetrospective(): ReactNode {
  const { locale, m, layout } = useLook();
  const router = useRouter();
  const client = useTRPCClient();
  const refresh = useRefreshFlow();
  const { project } = useSession();
  const { data } = useFlowRetrospectives();
  const start = useMutation({
    mutationFn: () => client.flow.startRetrospective.mutate({ projectId: project!.id }),
    onSuccess: async ({ number }) => {
      await refresh();
      router.push(`/run/flow/retrospective/${number}` as Href);
    },
  });
  if (!data?.due || !data.canStart) return null;
  const say = m.flow.retrospective;
  return (
    <Part key="retrospective" heading={say.time} drawn={false}>
      <Words tone="mute">{flowRetrospectiveDueText(locale, data.since)}</Words>
      <View style={{ marginTop: 16, alignItems: layout === 'phone' ? 'stretch' : 'flex-start' }}>
        <Second onPress={() => start.mutate()} waiting={start.isPending} wide={layout === 'phone'}>
          {say.start}
        </Second>
      </View>
      {start.isError ? <NotSaved error={start.error} /> : null}
    </Part>
  );
}
