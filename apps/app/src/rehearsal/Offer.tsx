/**
 * The rehearsal room's place outside it (docs/foresight.md sections 3.1 and 7.5): its row on Plan's
 * home, and Today's offer "Rehearse how the project could fail", for the managers, once in Starting up
 * and once in Planning before any work has started, until a rehearsal is held or the offer dismissed.
 */
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { space } from '@almodeer/tokens';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, GroupRow, RowIcon, Text, useToast } from '../ui';
import { ShieldWarningIcon } from '../ui/icons';
import { useManages, useRefreshRoom, useRehearsalOffer } from './data';

export const REHEARSAL_HREF = '/plan/rehearsal';

/** Plan's home row, for the managers. */
export function RehearsalRow() {
  const t = useTheme();
  const manages = useManages();
  if (!manages) return null;
  return <GroupRow title={t.m.rehearsal.title} subtitle={t.m.rehearsal.row} leading={<RowIcon icon={ShieldWarningIcon} />} href={REHEARSAL_HREF} />;
}

/** Today's offer, once, while it stands. */
export function RehearsalOfferCard() {
  const t = useTheme();
  const r = t.m.rehearsal;
  const trpc = useTRPC();
  const toast = useToast();
  const router = useRouter();
  const { project } = useSession();
  const offer = useRehearsalOffer();
  const refresh = useRefreshRoom();
  const dismiss = useMutation(trpc.rehearsal.dismissOffer.mutationOptions({ onSuccess: () => refresh(), onError: () => toast.error(r.saveFailed) }));
  const phone = t.layout === 'phone';
  if (!offer.data?.offered || !project) return null;
  return (
    <Card padding={phone ? space[4] : space[5]}>
      <View style={{ gap: space[3] }} testID="rehearsal-offer">
        <Text variant="headline" level={3}>
          {r.offer}
        </Text>
        <Text variant="body">{r.offerWhy}</Text>
        <View style={{ flexDirection: phone ? 'column' : 'row', flexWrap: 'wrap', gap: space[2] }}>
          <Button label={r.offerOpen} variant="secondary" block={phone} onPress={() => router.push(REHEARSAL_HREF as Href)} />
          <Button label={r.offerDismiss} variant="quiet" block={phone} loading={dismiss.isPending} onPress={() => dismiss.mutate({ projectId: project.id })} />
        </View>
      </View>
    </Card>
  );
}
