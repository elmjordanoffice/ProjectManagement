/**
 * The external live link (docs/reports-and-sponsor.md section 12.8): the project manager makes a link
 * to an approved or sent report for readers outside the organisation, for 1 to 90 days, 30 by
 * default. The link is shown once, right after it is made; the server keeps only its hash. Every link
 * made is listed with its history line, and the project manager revokes one at any time. The
 * co-manager reads the history. A report page mounts it with the report's id.
 */
import { useState } from 'react';
import { View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useMutation, useQuery } from '@tanstack/react-query';
import { formatDate, interpolate } from '@almodeer/i18n';
import { LIVE_LINK_DAYS } from '@almodeer/domain';
import { radius, space } from '@almodeer/tokens';
import { useTRPC, useTRPCClient } from '../../lib/trpc';
import { Notice } from '../../plans/Bits';
import { useTheme } from '../../theme/ThemeProvider';
import { Button, Divider, ErrorState, NumberInput, Sheet, Skeleton, Text, useToast } from '../../ui';
import { CopyIcon, LinkSimpleIcon } from '../../ui/icons';
import { deliveryErrorText, useRefreshDelivery } from './data';
import { linkLine } from './words';

export function LiveLinkSheet({ reportId, onClose }: { reportId: string; onClose: () => void }) {
  const t = useTheme();
  const w = t.m.reportDelivery.links;
  const trpc = useTRPC();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshDelivery();
  const phone = t.layout === 'phone';
  const history = useQuery(trpc.reportDelivery.links.queryOptions({ id: reportId }));
  const [days, setDays] = useState<number>(LIVE_LINK_DAYS.standard);
  // The new link, held only while the sheet is open: it is never shown again.
  const [made, setMade] = useState<string | null>(null);
  const data = history.data;
  const canMake = Boolean(data?.canManage && data.approved);

  const make = useMutation({
    mutationFn: () => client.reportDelivery.makeLink.mutate({ id: reportId, days }),
    onSuccess: async (r) => {
      setMade(r.url);
      toast.success(w.made);
      await refresh();
    },
    onError: (e) => toast.error(deliveryErrorText(t, e)),
  });
  const revoke = useMutation({
    mutationFn: (linkId: string) => client.reportDelivery.revokeLink.mutate({ linkId }),
    onSuccess: async () => {
      toast.success(w.revoked);
      await refresh();
    },
    onError: (e) => toast.error(deliveryErrorText(t, e)),
  });
  const copy = async () => {
    if (!made) return;
    try {
      await Clipboard.setStringAsync(made);
      toast.success(w.copied);
    } catch {
      toast.error(w.copyFailed);
    }
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={w.title}
      description={w.intro}
      width={560}
      footer={
        <>
          <Button label={t.m.common.close} onPress={onClose} block={phone} />
          {canMake && !made ? (
            <Button label={make.isPending ? w.making : w.make} icon={LinkSimpleIcon} variant="primary" loading={make.isPending} block={phone} onPress={() => make.mutate()} />
          ) : null}
        </>
      }
    >
      {history.isPending ? (
        <View style={{ gap: space[3] }}>
          <Skeleton height={36} />
          <Skeleton height={60} />
        </View>
      ) : !data ? (
        <ErrorState message={deliveryErrorText(t, history.error)} onRetry={() => void history.refetch()} />
      ) : (
        <View style={{ gap: space[5] }}>
          {!data.approved ? <Notice tone="warning">{t.m.reportDelivery.errors.notApproved}</Notice> : null}
          {!data.canManage ? <Notice>{w.pmOnly}</Notice> : null}
          {made ? (
            <View style={{ gap: space[3] }}>
              <Notice tone="warning">{w.shownOnce}</Notice>
              <View style={{ gap: space[1] }}>
                <Text variant="footnote" weight="600">
                  {w.linkLabel}
                </Text>
                <View style={{ padding: space[3], borderRadius: radius.s, backgroundColor: t.c.fill }}>
                  <Text variant="footnote" lang="en" selectable testID="live-link-url" style={{ writingDirection: 'ltr', textAlign: t.locale === 'ar' ? 'right' : 'left' }}>
                    {made}
                  </Text>
                </View>
              </View>
              <View style={{ alignItems: 'flex-start' }}>
                <Button label={w.copy} icon={CopyIcon} onPress={() => void copy()} />
              </View>
            </View>
          ) : canMake ? (
            <View style={{ gap: space[1], alignItems: 'flex-start' }}>
              <Text variant="footnote" weight="600" aria-hidden>
                {w.days}
              </Text>
              <NumberInput label={w.days} value={days} min={LIVE_LINK_DAYS.min} max={LIVE_LINK_DAYS.max} onCommit={setDays} />
              <Text variant="footnote" tone="muted">
                {w.daysHelp}
              </Text>
            </View>
          ) : null}
          <View style={{ gap: space[2] }}>
            <Text variant="headline" level={3}>
              {w.history}
            </Text>
            {data.links.length === 0 ? (
              <Text variant="footnote" tone="muted">
                {w.none}
              </Text>
            ) : (
              <View role="list" aria-label={w.history} style={{ gap: space[2] }}>
                {data.links.map((l, i) => {
                  const line = linkLine(t.locale, t.m, l);
                  return (
                    <View key={l.id} role="listitem" style={{ gap: space[2] }}>
                      {i > 0 ? <Divider /> : null}
                      <View style={{ flexDirection: phone ? 'column' : 'row', gap: space[2], alignItems: phone ? 'flex-start' : 'center' }}>
                        <Text variant="footnote" tone={l.state === 'live' ? 'primary' : 'muted'} style={{ flex: phone ? undefined : 1 }}>
                          {line}
                        </Text>
                        {data.canManage && l.state === 'live' ? (
                          <Button
                            label={w.revoke}
                            aria-label={interpolate(w.revokeLabel, { made: formatDate(t.locale, l.madeOn, 'long') })}
                            size="small"
                            variant="quiet"
                            loading={revoke.isPending && revoke.variables === l.id}
                            onPress={() => revoke.mutate(l.id)}
                          />
                        ) : null}
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        </View>
      )}
    </Sheet>
  );
}
