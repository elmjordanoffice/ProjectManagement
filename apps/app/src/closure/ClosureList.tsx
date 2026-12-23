/**
 * The closure packs of the project (docs/closure-and-portfolio.md section 3.1), at /report/stages/closure: one
 * row per pack, newest first, each with its state in words, for the managers; and the parties owed a milestone
 * that have no pack yet, each with "Prepare a pack for {party}". Anyone else reads the packs sent to them.
 */
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { packsSummary, packTitle } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, EmptyState, ErrorState, Icon, PageBack, PageHeader, PageSkeleton, Press, Status, Text, useToast } from '../ui';
import { CaretRightIcon, HandshakeIcon } from '../ui/icons';
import { packLine } from './ClosureCard';
import { closureErrorText, useClosureList, useClosureRefresh } from './data';
import { PACK_STATE_TONE } from './tones';

export function ClosureListScreen() {
  const t = useTheme();
  const w = t.m.closure;
  const router = useRouter();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useClosureRefresh();
  const { project } = useSession();
  const list = useClosureList();
  const prepare = useMutation({
    mutationFn: (partyId: string) => client.closurePack.prepare.mutate({ projectId: project!.id, partyId }),
    onSuccess: async (made) => {
      await refresh();
      router.push(`/report/stages/closure/${made.id}`);
    },
    onError: (e) => toast.error(closureErrorText(t, e)),
  });
  const back = <PageBack label={t.m.nav.stages} onPress={() => router.navigate('/report/stages')} style={{ marginBottom: space[3] }} />;
  if (list.isPending) return <PageSkeleton rows={3} />;
  if (!list.data) {
    return (
      <View>
        {back}
        <ErrorState message={w.card.failed} onRetry={() => void list.refetch()} detail={list.error?.message} />
      </View>
    );
  }
  const d = list.data;
  const waiting = d.parties.filter((p) => !d.packs.some((x) => x.partyId === p.id));
  return (
    <View>
      {back}
      <PageHeader title={w.packsTitle} />
      <View style={{ gap: space[4] }}>
        <Text variant="title2" level={2} role="status">
          {packsSummary(t.locale, d.packs, d.view === 'shared')}
        </Text>
        {d.view === 'manager' && d.packs.length === 0 && waiting.length === 0 ? <EmptyState icon={HandshakeIcon} title={w.packsTitle} body={w.card.noParty} /> : null}
        {waiting.map((p) => (
          <Card key={p.id} padding={space[5]}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[3], alignItems: 'center' }}>
              <Text variant="body" style={{ flex: 1 }} autoDirection>
                {p.name}
              </Text>
              <Button label={w.list.prepareFor.replace('{party}', p.name)} icon={HandshakeIcon} loading={prepare.isPending && prepare.variables === p.id} onPress={() => prepare.mutate(p.id)} />
            </View>
          </Card>
        ))}
        <View role="list" style={{ gap: space[3] }}>
          {d.packs.map((p) => (
            <View key={p.id} role="listitem">
              <Press role="link" onPress={() => router.push(`/report/stages/closure/${p.id}`)} aria-label={packTitle(t.locale, { number: p.number, party: p.party })}>
                <Card padding={space[5]}>
                  {/* A row that opens its pack, with the chevron every opening row carries. */}
                  <View style={{ flexDirection: 'row', gap: space[3], alignItems: 'center' }}>
                    <View style={{ flex: 1, gap: space[2] }}>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2], alignItems: 'center' }}>
                        <Text variant="headline" autoDirection>
                          {packTitle(t.locale, { number: p.number, party: p.party })}
                        </Text>
                        <Status tone={PACK_STATE_TONE[p.state]} label={w.states[p.state]} />
                      </View>
                      <Text variant="body" tone="muted">
                        {packLine(t.locale, p)}
                      </Text>
                    </View>
                    <Icon icon={CaretRightIcon} size={16} weight="bold" directional color={t.c.inkMuted} />
                  </View>
                </Card>
              </Press>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}
