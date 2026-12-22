/**
 * Waiting for your answer, on the client representative's Overview (docs/living-plans.md 6.1): the
 * deliveries the project manager asked their party to answer in Almodeer. They accept, or list what
 * needs to change; the answer is dated with the project's today and their name, and nothing else
 * changes. Shown only when there is something to answer, or just after answering.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { interpolate } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, Icon, Sheet, Skeleton, Tag, Text, TextField, domProps, useToast } from '../ui';
import { CheckCircleIcon } from '../ui/icons';
import { WAITING_ID } from '../overview/answers';
import { livingErrorText, type WaitingDelivery } from './data';
import { fullDay } from './words';

export function WaitingForAnswer() {
  const t = useTheme();
  const trpc = useTRPC();
  const { project } = useSession();
  const c = t.m.acceptance.client;
  const waiting = useQuery(trpc.acceptance.waiting.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project }));
  const [answering, setAnswering] = useState<{ d: WaitingDelivery; accept: boolean } | null>(null);
  const [thanked, setThanked] = useState(false);
  const phone = t.layout === 'phone';

  // A placeholder while the deliveries load, as the Overview's other blocks have, so the page does not jump.
  if (waiting.isPending) {
    return (
      <Card padding={phone ? space[5] : space[6]}>
        <View style={{ gap: space[3] }} aria-busy>
          <Skeleton width="40%" />
          <Skeleton width="70%" />
        </View>
      </Card>
    );
  }
  if (waiting.isError) {
    return (
      <Card>
        <View style={{ flexDirection: phone ? 'column' : 'row', alignItems: phone ? 'stretch' : 'center', gap: space[3] }}>
          <Text variant="body" tone="danger" style={{ flex: 1 }}>
            {c.loadFailed}
          </Text>
          <Button label={t.m.common.retry} onPress={() => void waiting.refetch()} />
        </View>
      </Card>
    );
  }
  const list = waiting.data ?? [];
  if (list.length === 0 && !thanked) return null;
  return (
    <Card padding={phone ? space[5] : space[6]}>
      {/* Today's list brings these into view, as the Today ring's items open them. */}
      <View role="region" aria-label={c.title} nativeID={WAITING_ID} {...domProps({ tabIndex: -1 })} style={{ gap: space[4] }}>
        <View style={{ gap: space[1] }}>
          <Text variant="title2" level={2}>
            {c.title}
          </Text>
          {list.length > 0 ? (
            <Text variant="body" tone="muted">
              {c.intro}
            </Text>
          ) : null}
        </View>
        {thanked ? (
          <View role="status" style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], padding: space[3], borderRadius: radius.s, backgroundColor: t.c.surface }}>
            <Icon icon={CheckCircleIcon} size={20} weight="fill" />
            <Text variant="body" style={{ flex: 1 }}>
              {c.thanks}
            </Text>
          </View>
        ) : null}
        {list.length > 0 ? (
          <View role="list" style={{ gap: space[3] }}>
            {list.map((d) => (
              <View
                key={d.id}
                role="listitem"
                style={{
                  flexDirection: phone ? 'column' : 'row',
                  alignItems: phone ? 'stretch' : 'center',
                  gap: space[3],
                  padding: space[4],
                  borderRadius: radius.m,
                  backgroundColor: t.c.surface,
                }}
              >
                <View style={{ flex: phone ? undefined : 1, gap: 4 }}>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2] }}>
                    <Text variant="headline" level={3} autoDirection>
                      {d.taskName}
                    </Text>
                    {d.round > 1 ? <Tag label={interpolate(c.round, { round: String(d.round) })} /> : null}
                  </View>
                  <Text variant="footnote" tone="muted">
                    {interpolate(c.deliveredOn, { date: fullDay(t.locale, d.deliveredOn) })}
                  </Text>
                  {d.reviewDue ? (
                    <Text variant="footnote" weight="500">
                      {interpolate(c.reviewEnds, { date: fullDay(t.locale, d.reviewDue) })}
                    </Text>
                  ) : null}
                </View>
                <View style={{ flexDirection: 'row', gap: space[2], flexWrap: 'wrap' }}>
                  {/* Named with the delivery: with several waiting, each Accept says which one it answers. */}
                  <Button
                    label={c.accept}
                    aria-label={interpolate(t.m.common.rowAction, { action: c.accept, label: d.taskName })}
                    variant="primary"
                    onPress={() => setAnswering({ d, accept: true })}
                  />
                  <Button
                    label={c.listDefects}
                    aria-label={interpolate(t.m.common.rowAction, { action: c.listDefects, label: d.taskName })}
                    onPress={() => setAnswering({ d, accept: false })}
                  />
                </View>
              </View>
            ))}
          </View>
        ) : null}
      </View>
      {answering ? (
        <DeliveryAnswerSheet
          delivery={answering.d}
          accept={answering.accept}
          onClose={() => setAnswering(null)}
          onAnswered={() => {
            setAnswering(null);
            setThanked(true);
          }}
        />
      ) : null}
    </Card>
  );
}

export function DeliveryAnswerSheet({ delivery, accept, onClose, onAnswered }: { delivery: WaitingDelivery; accept: boolean; onClose: () => void; onAnswered: () => void }) {
  const t = useTheme();
  const c = t.m.acceptance.client;
  const trpc = useTRPC();
  const client = useTRPCClient();
  const qc = useQueryClient();
  const toast = useToast();
  const { project } = useSession();
  const phone = t.layout === 'phone';
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const send = useMutation({
    mutationFn: async () => {
      if (!accept && !note.trim()) {
        setError(c.defectsNeeded);
        return null;
      }
      return client.acceptance.answer.mutate({ id: delivery.id, version: delivery.version, projectId: project!.id, accept, note: note.trim() || null });
    },
    onSuccess: async (r) => {
      if (!r) return;
      await qc.invalidateQueries(trpc.acceptance.pathFilter());
      onAnswered();
    },
    onError: (e) => toast.error(livingErrorText(t, e)),
  });
  return (
    <Sheet
      open
      onClose={onClose}
      title={interpolate(accept ? c.acceptTitle : c.defectsTitle, { task: delivery.taskName })}
      description={accept ? c.acceptBody : c.defectsBody}
      width={520}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button label={c.send} variant="primary" loading={send.isPending} block={phone} onPress={() => send.mutate()} />
        </>
      }
    >
      <TextField
        label={accept ? c.acceptNote : c.defectsNote}
        value={note}
        onChangeText={(v) => {
          setError(null);
          setNote(v);
        }}
        maxLength={accept ? 500 : 2000}
        multiline
        error={error}
      />
    </Sheet>
  );
}
