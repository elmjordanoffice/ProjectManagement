/**
 * Today in continuous flow (docs/delivery-and-agile.md section 14.1): for the team lead and the
 * managers, the retrospective offered four weeks after the last, or after the work came to run in
 * continuous flow, with "Start a retrospective". It counts in their Today until one is held.
 */
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { flowRetrospectiveDueText, interpolate } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { saveErrorText } from '../lib/readErrorText';
import { useTRPCClient } from '../lib/trpc';
import { useAgileNav } from '../shell/nav';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, Text, useToast } from '../ui';
import { useFlowRetrospectives, useRefreshFlow } from './data';

export function FlowRetroDue() {
  const t = useTheme();
  const router = useRouter();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshFlow();
  const { project } = useSession();
  const offer = useAgileNav()?.flow;
  const list = useFlowRetrospectives();
  const start = useMutation({
    mutationFn: () => client.flow.startRetrospective.mutate({ projectId: project!.id }),
    onSuccess: async (r) => {
      await refresh();
      toast.success(interpolate(t.m.flow.retrospective.started, { number: String(r.number) }));
      router.push(`/run/flow/retrospective/${r.number}` as Href);
    },
    onError: (e) => toast.error(saveErrorText(t, e)),
  });
  if (!offer?.runs || !list.data?.due || !list.data.canStart) return null;
  return (
    <Card>
      <View style={{ gap: space[3] }} testID="flow-retro-due">
        <Text variant="headline" level={2}>
          {flowRetrospectiveDueText(t.locale, list.data.since)}
        </Text>
        <View style={{ alignItems: t.layout === 'phone' ? 'stretch' : 'flex-start' }}>
          <Button label={t.m.flow.retrospective.start} variant="secondary" block={t.layout === 'phone'} loading={start.isPending} onPress={() => start.mutate()} />
        </View>
      </View>
    </Card>
  );
}
