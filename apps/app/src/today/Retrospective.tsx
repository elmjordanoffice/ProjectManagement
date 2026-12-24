import { useRouter, type Href } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { flowRetrospectiveDueText, formatNumber, interpolate } from '@almodeer/i18n';
import { NotSaved, Second, Tile, TileActs, useLook, Words } from '../kit';
import { useFlowRetrospectives, useRefreshFlow } from '../flow/data';
import { useTRPCClient } from '../lib/trpc';
import { useGoOn } from '../state/goOn';
import { useSession } from '../state/session';

/** Work with no sprints is looked back on every four weeks: when the next is due, for whoever may start it. */
export function useRetrospective(): ReactNode {
  const { locale, m } = useLook();
  const router = useRouter();
  const atPress = useGoOn();
  const client = useTRPCClient();
  const refresh = useRefreshFlow();
  const { project } = useSession();
  const { data } = useFlowRetrospectives();
  const start = useMutation({
    mutationFn: () => client.flow.startRetrospective.mutate({ projectId: project!.id }),
    onMutate: atPress,
    onSuccess: async ({ number }, _given, goOn) => {
      await refresh();
      goOn(() => router.push(`/run/flow/retrospective/${number}` as Href), interpolate(m.flow.retrospective.started, { number: formatNumber(locale, number) }));
    },
  });
  if (!data?.due || !data.canStart) return null;
  const say = m.flow.retrospective;
  return (
    <Tile key="retrospective" name={say.time}>
      <Words tone="mute" style={{ marginTop: 4 }}>
        {flowRetrospectiveDueText(locale, data.since)}
      </Words>
      {start.isError ? <NotSaved error={start.error} /> : null}
      <TileActs>
        <Second onPress={() => start.mutate()} waiting={start.isPending}>
          {say.start}
        </Second>
      </TileActs>
    </Tile>
  );
}
