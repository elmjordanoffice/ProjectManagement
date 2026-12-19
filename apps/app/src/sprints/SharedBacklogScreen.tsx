/**
 * Plan → Backlog for a client's or vendor's representative (docs/delivery-and-agile.md section 13):
 * only the items shared with their party, in order, with their releases. The client's product owner
 * also reads the estimates and the definition of done, orders the shared items among the places they
 * hold, accepts or returns done items, and asks for something new, which reaches the project manager
 * as a client request and meets the scope guard; never an item straight into the backlog. Nothing of
 * the team's own records shows: no note, comment, check-in, stand-up or retrospective.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import type { BacklogMove } from '@almodeer/domain';
import { amountPhrase, backlogSentenceText, formatDate, interpolate, isolate, pluralise } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { ExportBacklog } from './ExportBacklog';
import { VisualCard } from '../overview/TodayVisuals';
import { Button, Card, EmptyState, ErrorState, PageHeader, PageSkeleton, Sheet, Text, TextField, useToast } from '../ui';
import { ListNumbersIcon, PaperPlaneTiltIcon } from '../ui/icons';
import { GroupTitle } from './BacklogScreen';
import { useAgileNav } from '../shell/nav';
import { FootAction } from '../shell/FootAction';
import { sprintsErrorText, useRefreshSprints, useSharedBacklog, type SharedBacklog, type SharedItem } from './data';
import { ItemRow, OrderedRows } from './ItemRow';
import { goalLine, releaseLabel, sprintLabel } from './words';

export function SharedBacklogScreen() {
  const t = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ item?: string }>();
  const offer = useAgileNav();
  const page = useSharedBacklog();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshSprints();
  const { project } = useSession();
  const [asking, setAsking] = useState(false);
  const [showDone, setShowDone] = useState(false);
  const move = useMutation({
    mutationFn: (m: { id: string; move: BacklogMove } | { id: string; to: number }) => client.backlog.moveShared.mutate({ projectId: project!.id, taskId: m.id, ...('move' in m ? { move: m.move } : { to: m.to }) }),
    onSuccess: async () => {
      await refresh();
      toast.success(t.m.sprints.backlog.row.moved);
    },
    onError: (e) => toast.error(sprintsErrorText(t, e)),
  });
  const shared = offer?.backlog?.sharedOnly === true;
  if (!offer || (shared && page.isPending)) return <PageSkeleton rows={5} />;
  if (!shared) return <EmptyState icon={ListNumbersIcon} title={t.m.agile.pages.backlog} body={t.m.common.notFound} />;
  if (!page.data) return <ErrorState onRetry={() => void page.refetch()} detail={page.error?.message} />;
  const p = page.data;
  const w = t.m.sprints.client;
  const party = t.locale === 'ar' ? isolate(p.party) : p.party;
  const open = p.items.filter((i) => i.status !== 'done');
  const done = p.items.filter((i) => i.status === 'done');
  const row = (item: SharedItem) => ({
    ...item,
    epic: null,
    sharedWith: [],
    stuck: false,
    addedAfterStart: false,
    carriedFrom: null,
    answer: item.answer,
    release: item.release,
  });
  const selected = p.items.find((i) => i.id === params.item) ?? null;
  // Asking is the product owner's main action: in the header on a wider screen, a labelled button at the foot of a phone's
  // screen, and the empty state's own button while nothing is shared yet.
  const ask = p.can.ask ? { label: w.ask.open, icon: PaperPlaneTiltIcon, onPress: () => setAsking(true) } : null;
  const empty = p.items.length === 0;
  return (
    <View style={{ gap: space[4] }}>
      <PageHeader
        compact
        title={t.m.agile.pages.backlog}
        fact={interpolate(w.line, { party })}
        main={ask && !empty && t.layout !== 'phone' ? ask : undefined}
        // The items shared with their party, without what they may not read (section 6.2).
        action={p.items.length > 0 ? <ExportBacklog /> : undefined}
      />
      <VisualCard title={backlogSentenceText(t.locale, p.sentence, false)} note={p.can.order ? w.orderHint : undefined} testID="backlog-sentence">
        <SharedReleases page={p} />
      </VisualCard>
      {p.items.length === 0 ? (
        <EmptyState icon={ListNumbersIcon} title={t.m.agile.pages.backlog} body={interpolate(w.nothingShared, { party })} action={ask ?? undefined} />
      ) : (
        <>
          <Card padding={space[2]}>
            <OrderedRows
              items={open.map(row)}
              label={t.m.agile.pages.backlog}
              order={p.can.order}
              showEstimate={p.productOwner}
              onMove={(item, m) => move.mutate({ id: item.id, move: m })}
              onPlace={(item, to) => move.mutate({ id: item.id, to })}
              onOpen={(item) => router.setParams({ item: item.id })}
            />
          </Card>
          {done.length > 0 ? (
            <View style={{ gap: space[2] }}>
              <GroupTitle title={t.m.agile.backlog.groups.done} count={done.length} />
              <View style={{ alignItems: 'flex-start' }}>
                <Button
                  label={showDone ? t.m.sprints.backlog.doneToggle.hide : pluralise(t.locale, t.m.sprints.backlog.doneToggle.show, done.length)}
                  variant="quiet"
                  size="small"
                  aria-expanded={showDone}
                  onPress={() => setShowDone(!showDone)}
                />
              </View>
              {showDone ? (
                <Card padding={space[2]}>
                  <View role="list" aria-label={t.m.agile.backlog.groups.done}>
                    {done.map((item) => (
                      <ItemRow key={item.id} item={row(item)} showEstimate={p.productOwner} moves={[]} onMove={() => undefined} onOpen={() => router.setParams({ item: item.id })} />
                    ))}
                  </View>
                </Card>
              ) : null}
            </View>
          ) : null}
        </>
      )}
      {p.requests.length > 0 ? (
        <View style={{ gap: space[2] }}>
          <GroupTitle title={w.requests} count={p.requests.length} />
          <Card padding={space[4]}>
            <View role="list" aria-label={w.requests} style={{ gap: space[3] }}>
              {p.requests.map((r) => (
                <View key={r.id} role="listitem" style={{ gap: 2 }}>
                  <Text variant="body" autoDirection>
                    {r.request}
                  </Text>
                  <Text variant="footnote" tone="muted">
                    {`${w.states[r.state]} · ${formatDate(t.locale, r.received_on, 'long')}`}
                  </Text>
                </View>
              ))}
            </View>
          </Card>
        </View>
      ) : null}
      <FootAction main={empty ? null : ask} />
      <AskSheet open={asking} onClose={() => setAsking(false)} />
      <SharedItemSheet page={p} item={selected} onClose={() => router.setParams({ item: undefined })} />
    </View>
  );
}

/** The releases holding shared items: each one's shared items done of all, its due date when owed to this party, and its planned date. */
function SharedReleases({ page }: { page: SharedBacklog }) {
  const t = useTheme();
  const date = (d: string) => formatDate(t.locale, d, 'long');
  if (page.releases.length === 0) return null;
  return (
    <View role="list" aria-label={t.m.agile.backlogViews.releases} style={{ gap: space[2] }}>
      {page.releases.map((r) => (
        <View key={r.id} role="listitem" style={{ gap: 2 }}>
          <Text variant="body" weight="600">
            {releaseLabel(t.locale, r)}
          </Text>
          <Text variant="footnote" tabular>
            {[
              interpolate(t.m.sprints.client.releaseLine, { done: String(r.done), scope: amountPhrase(t.locale, r.unit, r.scope, 'of') }),
              r.due ? interpolate(t.m.sprints.backlog.bars.due, { date: date(r.due) }) : null,
              r.plannedOn ? interpolate(t.m.agile.release.plannedOn, { date: date(r.plannedOn) }) : null,
              r.deliveredOn ? interpolate(t.m.sprints.backlog.releases.delivered, { date: date(r.deliveredOn) }) : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </View>
      ))}
    </View>
  );
}

function AskSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTheme();
  const w = t.m.sprints.client.ask;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshSprints();
  const { project } = useSession();
  const [text, setText] = useState('');
  const send = useMutation({
    mutationFn: () => client.backlog.ask.mutate({ projectId: project!.id, text: text.trim(), language: t.locale }),
    onSuccess: async () => {
      await refresh();
      toast.success(w.sent);
      setText('');
      onClose();
    },
    onError: (e) => toast.error(sprintsErrorText(t, e)),
  });
  const phone = t.layout === 'phone';
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={w.open}
      description={w.help}
      width={560}
      detent={phone ? 'full' : undefined}
      footer={<Button label={w.send} variant="primary" block={phone} disabled={!text.trim()} loading={send.isPending} onPress={() => send.mutate()} />}
    >
      <TextField label={w.field} value={text} onChangeText={setText} multiline maxLength={4000} autoFocus />
    </Sheet>
  );
}

/** A shared item: its criteria, sprint and goal, owners and the product owner's answer, with Accept and Return for the product owner. */
function SharedItemSheet({ page, item, onClose }: { page: SharedBacklog; item: SharedItem | null; onClose: () => void }) {
  const t = useTheme();
  const w = t.m.sprints.item;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshSprints();
  const { project } = useSession();
  const [returning, setReturning] = useState(false);
  const [reason, setReason] = useState('');
  const answer = useMutation({
    mutationFn: (a: { outcome: 'accepted' | 'returned'; reason: string | null }) => client.backlog.accept.mutate({ projectId: project!.id, taskId: item!.id, ...a }),
    onSuccess: async (_, a) => {
      await refresh();
      toast.success(a.outcome === 'accepted' ? w.answer.accepted : w.answer.returned);
      setReturning(false);
      setReason('');
      onClose();
    },
    onError: (e) => toast.error(sprintsErrorText(t, e)),
  });
  const date = (d: string) => formatDate(t.locale, d, 'long');
  return (
    <Sheet open={!!item} onClose={onClose} title={item?.name ?? ''} placement="end" width={520} detent="full">
      {item ? (
        <View style={{ gap: space[4] }}>
          <Text variant="footnote" tone="muted">
            {[t.m.agile.kinds[item.kind], t.m.task.statuses[item.status], item.release ? releaseLabel(t.locale, item.release) : null].filter(Boolean).join(' · ')}
          </Text>
          <View style={{ gap: space[1] }}>
            <Text variant="footnote" weight="600">
              {w.criteria}
            </Text>
            {item.criteria.length === 0 ? (
              <Text variant="body" tone="muted">
                {w.noCriteria}
              </Text>
            ) : (
              item.criteria.map((c, i) => (
                <Text key={i} variant="body" autoDirection>
                  {`• ${c}`}
                </Text>
              ))
            )}
          </View>
          {page.definitionOfDone.length > 0 ? (
            <View style={{ gap: space[1] }}>
              <Text variant="footnote" weight="600">
                {w.definitionOfDone}
              </Text>
              {page.definitionOfDone.map((l, i) => (
                <Text key={i} variant="body">{`• ${l}`}</Text>
              ))}
            </View>
          ) : null}
          {item.sprint ? (
            <View style={{ gap: space[1] }}>
              <Text variant="footnote" weight="600">
                {w.sprint}
              </Text>
              <Text variant="body">{`${sprintLabel(t.locale, item.sprint)} · ${interpolate(t.m.sprints.sprint.dates, { start: date(item.sprint.startsOn), end: date(item.sprint.endsOn) })}`}</Text>
              {item.sprint.goal ? <Text variant="footnote">{goalLine(t.locale, t.m, item.sprint.goal)}</Text> : null}
            </View>
          ) : null}
          <View style={{ gap: space[1] }}>
            <Text variant="footnote" weight="600">
              {w.owners}
            </Text>
            <Text variant="body" autoDirection>
              {item.owners.length > 0 ? item.owners.join(t.locale === 'ar' ? '، ' : ', ') : w.nobody}
            </Text>
          </View>
          {page.productOwner && item.estimate !== null ? (
            <Text variant="body">{interpolate(t.m.agile.backlog.estimatedPoints, { points: amountPhrase(t.locale, 'points', item.estimate, 'of') })}</Text>
          ) : null}
          <View style={{ gap: space[2] }}>
            <Text variant="footnote" weight="600">
              {w.answer.heading}
            </Text>
            <Text variant="body" tone={item.answer ? undefined : 'muted'}>
              {item.answer
                ? item.answer.outcome === 'accepted'
                  ? w.answer.accepted
                  : interpolate(w.answer.returnedReason, { reason: item.answer.reason ?? '' })
                : item.status === 'done'
                  ? w.answer.none
                  : w.answer.waitsForDone}
            </Text>
            {page.can.accept && item.status === 'done' && item.answer?.outcome !== 'accepted' ? (
              returning ? (
                <View style={{ gap: space[2] }}>
                  <TextField label={w.answer.reason} value={reason} onChangeText={setReason} multiline maxLength={500} autoFocus />
                  <View style={{ flexDirection: 'row', gap: space[2], flexWrap: 'wrap' }}>
                    <Button label={w.answer.returnIt} disabled={!reason.trim()} loading={answer.isPending} onPress={() => answer.mutate({ outcome: 'returned', reason: reason.trim() })} />
                    <Button label={t.m.common.cancel} variant="quiet" onPress={() => setReturning(false)} />
                  </View>
                </View>
              ) : (
                <View style={{ flexDirection: 'row', gap: space[2], flexWrap: 'wrap' }}>
                  <Button label={w.answer.accept} loading={answer.isPending} onPress={() => answer.mutate({ outcome: 'accepted', reason: null })} />
                  <Button label={w.answer.return} variant="quiet" onPress={() => setReturning(true)} />
                </View>
              )
            ) : null}
          </View>
        </View>
      ) : null}
    </Sheet>
  );
}
