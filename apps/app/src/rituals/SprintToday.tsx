/**
 * The Scrum moments on Today (docs/delivery-and-agile.md section 11.2): the cards each person's role
 * and the sprint's day give them (their own stand-up while it waits for their answer; the stand-up's
 * summary for the team lead, in counts; planning, the review and retrospective, and the close for the
 * team lead and the managers; the items waiting for the product owner), and "Coming up in the sprints"
 * for the managers and the team. Each card counts in the Today ring while it applies (useToday).
 */
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { comingUpText, interpolate, isolate, releaseNameOf, sprintCardText, type Locale } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, Group, GroupRow, Sheet, Text, TextField, useToast } from '../ui';
import { ritualsErrorText, useProjectId, useRefreshRituals } from './data';
import { StandupCard } from './Standup';
import { sprintCardAction } from './words';
import { FlowRetroDue } from '../flow/FlowToday';

/** An item's name between Arabic quotation marks, the marks inside its own direction, so an English name keeps them at its ends. */
const quoted = (locale: Locale, text: string) => (locale === 'ar' ? isolate(`«${text}»`) : text);


/** The items done that wait for the product owner: Accept with one tap, Return with a reason. */
function AcceptSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTheme();
  const trpc = useTRPC();
  const client = useTRPCClient();
  const projectId = useProjectId();
  const toast = useToast();
  const refresh = useRefreshRituals();
  const waiting = useQuery(trpc.sprintReview.waiting.queryOptions({ projectId }, { enabled: open && !!projectId }));
  const [returning, setReturning] = useState<{ id: string; name: string } | null>(null);
  const [reason, setReason] = useState('');
  const answer = useMutation({
    mutationFn: (v: { taskId: string; outcome: 'accepted' | 'returned'; reason: string | null }) => client.sprintReview.answer.mutate({ projectId, ...v }),
    onSuccess: async (_d, v) => {
      await refresh();
      await waiting.refetch();
      // An acceptance may still be coming in while the next item is being returned: its form stays.
      if (v.outcome === 'returned') {
        setReturning(null);
        setReason('');
      }
      toast.success(v.outcome === 'accepted' ? t.m.rituals.today.accepted : t.m.rituals.today.returned);
    },
    onError: (e) => toast.error(ritualsErrorText(t.m, e)),
  });
  const w = t.m.agile.review;
  return (
    <Sheet open={open} onClose={onClose} title={t.m.rituals.today.waitingTitle}>
      {returning ? (
        <View style={{ gap: space[3] }}>
          <Text variant="headline" level={3}>
            {interpolate(t.m.rituals.review.returnTitle, { item: quoted(t.locale, returning.name) })}
          </Text>
          <TextField label={t.m.rituals.review.returnReason} value={reason} onChangeText={setReason} maxLength={500} multiline />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
            <Button label={w.return} variant="secondary" disabled={!reason.trim()} loading={answer.isPending} onPress={() => answer.mutate({ taskId: returning.id, outcome: 'returned', reason: reason.trim() })} />
            <Button label={t.m.common.cancel} variant="quiet" onPress={() => setReturning(null)} />
          </View>
        </View>
      ) : (
        <View role="list" style={{ gap: space[3] }}>
          {(waiting.data ?? []).map((item) => (
            <View key={item.id} role="listitem" style={{ gap: space[2] }}>
              <Text variant="body" weight="500" autoDirection>
                {item.name}
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
                <Button label={w.accept} variant="secondary" size="small" loading={answer.isPending && answer.variables?.taskId === item.id} onPress={() => answer.mutate({ taskId: item.id, outcome: 'accepted', reason: null })} />
                <Button label={w.return} variant="quiet" size="small" onPress={() => setReturning(item)} />
              </View>
            </View>
          ))}
        </View>
      )}
    </Sheet>
  );
}

/** Today's sprint cards and Coming up; nothing on a project whose work does not run in sprints. */
export function SprintToday() {
  const t = useTheme();
  const trpc = useTRPC();
  const router = useRouter();
  const projectId = useProjectId();
  const moments = useQuery(trpc.sprintMoments.today.queryOptions({ projectId }, { enabled: !!projectId, retry: false }));
  const [accepting, setAccepting] = useState(false);
  // The Next step and All my projects open the items to accept here (`ACCEPT_HREF`), once each time they ask.
  const { accept } = useLocalSearchParams<{ accept?: string }>();
  useEffect(() => {
    if (accept !== 'open') return;
    setAccepting(true);
    router.setParams({ accept: undefined });
  }, [accept, router]);
  if (!moments.data) return null;
  const { comingUp } = moments.data;
  // The person's own stand-up stays on Today all day, so an answer can be changed until the day ends; it counts in the ring only until answered.
  const cards = moments.data.cards.filter((card) => card.kind !== 'standup');
  // No wrapper of its own here: an empty one would still take a gap in Today's column on every project
  // with nothing due, pushing the next step down.
  if (cards.length === 0 && comingUp.length === 0) {
    return (
      <>
        <FlowRetroDue />
        <StandupCard />
      </>
    );
  }
  return (
    <View style={{ gap: space[4] }} testID="sprint-today">
      <FlowRetroDue />
      <StandupCard />
      {cards.map((card) => (
        <Card key={`${card.kind}-${'number' in card ? card.number : ''}`}>
          <View style={{ gap: space[3] }}>
            <Text variant="headline" level={2}>
              {sprintCardText(t.locale, card)}
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
              {card.kind === 'items_to_accept' ? <Button label={t.m.rituals.today.accept} variant="secondary" onPress={() => setAccepting(true)} /> : null}
              {sprintCardAction(t.m, card).map((a) => (
                <Button key={a.href} label={a.label} variant="secondary" onPress={() => router.push(a.href as Href)} />
              ))}
            </View>
          </View>
        </Card>
      ))}
      {comingUp.length > 0 ? (
        <Group title={t.m.rituals.today.comingUp}>
          {comingUp.map((m) => (
            <GroupRow
              key={`${m.kind}-${m.number}`}
              title={m.kind === 'release' ? comingUpText(t.locale, { kind: 'release', release: releaseNameOf(t.locale, { name: m.release, number: m.number }), on: m.on }) : comingUpText(t.locale, { kind: m.kind, number: m.number, on: m.on })}
              href={m.kind === 'review' ? `/run/sprint/${m.number}/review` : m.kind === 'planning' ? '/run/sprint' : undefined}
            />
          ))}
        </Group>
      ) : null}
      <AcceptSheet open={accepting} onClose={() => setAccepting(false)} />
    </View>
  );
}
