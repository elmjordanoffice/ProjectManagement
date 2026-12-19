/**
 * A message asking another party for word (docs/foresight.md section 8.3; decision E103): the records
 * it names and their dates, in the message's own language. It reaches no one until the project manager
 * approves it and marks it sent from their own mail: the product sends nothing. The co-manager reads
 * it and is told who approves it. Marked sent on the project's day.
 */
import { View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatDate, interpolate, messages } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { freshen } from '../lib/freshen';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Sheet, Tag, Text, useToast } from '../ui';

export function MessageSheet({ id, today, onClose }: { id: string | null; today: string; onClose: () => void }) {
  const t = useTheme();
  const w = t.m.notHeard;
  const trpc = useTRPC();
  const client = useTRPCClient();
  const qc = useQueryClient();
  const toast = useToast();
  const message = useQuery(trpc.notHeard.message.queryOptions({ id: id ?? '' }, { enabled: !!id }));
  const refresh = () => freshen(qc, [trpc.notHeard.pathFilter()]);
  const approve = useMutation({ mutationFn: (v: { id: string; version: number }) => client.notHeard.approveMessage.mutate(v), onSuccess: refresh });
  const sent = useMutation({ mutationFn: (v: { id: string; version: number; sentOn: string }) => client.notHeard.markMessageSent.mutate(v), onSuccess: refresh });
  const d = message.data;
  // The message is written in its own language, whatever the reader's.
  const words = d ? messages(d.language).notHeard : w;
  const run = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
    } catch {
      toast.error(w.failed);
    }
  };
  return (
    <Sheet
      open={id !== null}
      onClose={onClose}
      title={d?.title ?? w.actions.prepareMessage}
      description={d?.canApprove || d?.canMarkSent ? w.askedParty : w.askedCoManager}
      footer={
        d?.canApprove ? (
          <Button variant="primary" label={w.messageActions.approve} loading={approve.isPending} onPress={() => void run(() => approve.mutateAsync({ id: d.id, version: d.version }))} />
        ) : d?.canMarkSent ? (
          <Button variant="primary" label={w.messageActions.markSent} loading={sent.isPending} onPress={() => void run(() => sent.mutateAsync({ id: d.id, version: d.version, sentOn: today }))} />
        ) : undefined
      }
    >
      {d ? (
        <View style={{ gap: space[3] }}>
          <Tag label={w.messageStatuses[d.status]} outline />
          <Text variant="body" lang={d.language}>
            {words.messageIntro}
          </Text>
          <View role="list" style={{ gap: space[2] }}>
            {d.records.map((r) => (
              <Text key={`${r.kind}:${r.id}`} role="listitem" variant="body" lang={d.language}>
                {`• ${interpolate(r.lastWordOn ? words.messageLineSince : words.messageLine, {
                  name: r.name,
                  date: formatDate(d.language, r.on, 'long'),
                  last: r.lastWordOn ? formatDate(d.language, r.lastWordOn, 'long') : '',
                })}`}
              </Text>
            ))}
          </View>
          {d.sentOn ? (
            <Text variant="footnote" tone="muted">
              {interpolate(w.asked, { date: formatDate(t.locale, d.sentOn, 'long') })}
            </Text>
          ) : null}
        </View>
      ) : null}
    </Sheet>
  );
}
