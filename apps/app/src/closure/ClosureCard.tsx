/**
 * The closure card on Report → Stages → Closing (docs/closure-and-portfolio.md sections 3.1 and 3.5), for the
 * managers: "Is the handover ready?" With no pack yet, what the party receives and "Prepare the closure pack";
 * with one, its answer first in a sentence and the way to it; with no party owed a milestone, that there is no
 * one to hand over to. No space is locked by stage, so the card shows whatever the project's stage.
 */
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { interpolate, packSentence, packTitle, setApart } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, ErrorState, Skeleton, Status, Text, useToast } from '../ui';
import { HandshakeIcon } from '../ui/icons';
import { closureErrorText, useClosureCard, useClosureRefresh, type ClosureCardData } from './data';
import { PACK_STATE_TONE } from './tones';

type Pack = Extract<ClosureCardData, { visible: true }>['packs'][number];

/** A pack's answer first, as its own page says it (section 3.2). */
export function packLine(locale: 'en' | 'ar', p: Pack): string {
  switch (p.state) {
    case 'draft':
      return packSentence(locale, { state: 'draft', party: p.party, items: p.items, milestones: p.milestones, flags: p.flags, done: p.done });
    case 'approved':
      return packSentence(locale, { state: 'approved', approvedOn: p.approvedOn ?? p.answerBy });
    case 'sent':
      return packSentence(locale, { state: 'sent', party: p.party, sentOn: p.sentOn ?? '', answerBy: p.answerBy });
    case 'accepted':
      return packSentence(locale, { state: 'accepted', on: p.outcomeOn ?? '', name: p.outcomeBy ?? '' });
    case 'signed':
      return packSentence(locale, { state: 'signed', on: p.outcomeOn ?? '', copy: p.signedCopy });
    case 'returned':
      return packSentence(locale, { state: 'returned', on: p.outcomeOn ?? '', party: p.party, reason: p.reason ?? '' });
    case 'cancelled':
      return packSentence(locale, { state: 'cancelled', party: p.party });
  }
}

export function ClosureCard() {
  const t = useTheme();
  const w = t.m.closure;
  const router = useRouter();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useClosureRefresh();
  const { project } = useSession();
  const card = useClosureCard();
  const wide = t.layout !== 'phone';
  const prepare = useMutation({
    mutationFn: (partyId: string) => client.closurePack.prepare.mutate({ projectId: project!.id, partyId }),
    onSuccess: async (made) => {
      await refresh();
      router.push(`/report/stages/closure/${made.id}`);
    },
    onError: (e, partyId) => toast.error(closureErrorText(t, e, card.data?.visible ? (card.data.parties.find((p) => p.id === partyId)?.name ?? '') : '')),
  });
  if (card.data && !card.data.visible) return null;
  const frame = (children: React.ReactNode) => (
    <Card padding={wide ? space[6] : space[5]}>
      <View style={{ gap: space[3] }} testID="closure-card">
        <View style={{ gap: space[1] }}>
          <Text variant="headline" level={2}>
            {w.title}
          </Text>
          <Text variant="footnote" tone="muted">
            {w.question}
          </Text>
        </View>
        {children}
      </View>
    </Card>
  );
  if (card.isPending)
    return frame(
      <View aria-busy aria-label={w.card.loading} role="progressbar" style={{ gap: space[2] }}>
        <Skeleton width="80%" height={18} />
        <Skeleton width="60%" height={18} />
        <Skeleton width={180} height={40} />
      </View>,
    );
  if (!card.data) return frame(<ErrorState message={w.card.failed} onRetry={() => void card.refetch()} detail={card.error?.message} />);
  const c = card.data;
  if (c.parties.length === 0)
    return frame(
      <Text variant="body" tone="muted">
        {w.card.noParty}
      </Text>,
    );
  const several = c.parties.length > 1 || c.packs.length > 1;
  return frame(
    <View style={{ gap: space[4] }}>
      {c.parties.map((party) => {
        const latest = c.packs.find((p) => p.partyId === party.id);
        if (!latest) {
          return (
            <View key={party.id} style={{ gap: space[3] }}>
              <Text variant="body" testID="closure-card-sentence">
                {interpolate(w.card.none, { party: t.locale === 'ar' ? setApart(party.name) : party.name })}
              </Text>
              {c.canPrepare ? (
                <View style={{ flexDirection: 'row' }}>
                  <Button
                    label={several ? interpolate(w.list.prepareFor, { party: party.name }) : w.card.prepare}
                    icon={HandshakeIcon}
                    variant="primary"
                    loading={prepare.isPending && prepare.variables === party.id}
                    onPress={() => prepare.mutate(party.id)}
                  />
                </View>
              ) : null}
            </View>
          );
        }
        return (
          <View key={party.id} style={{ gap: space[2] }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2], alignItems: 'center' }}>
              <Text variant="body" weight="600" autoDirection>
                {packTitle(t.locale, { number: latest.number, party: latest.party })}
              </Text>
              <Status tone={PACK_STATE_TONE[latest.state]} label={w.states[latest.state]} />
            </View>
            <Text variant="body" testID="closure-card-sentence">
              {packLine(t.locale, latest)}
            </Text>
            <View style={{ flexDirection: 'row' }}>
              <Button label={w.card.open} icon={HandshakeIcon} onPress={() => router.push(`/report/stages/closure/${latest.id}`)} />
            </View>
          </View>
        );
      })}
      {several ? (
        <View style={{ flexDirection: 'row' }}>
          <Button label={w.card.openAll} variant="quiet" onPress={() => router.push('/report/stages/closure')} />
        </View>
      ) : null}
    </View>,
  );
}
