/**
 * Run → Sprint (docs/delivery-and-agile.md section 7.4): "Will the sprint land?" The Sprint view says
 * it in one sentence, "9 points left with 2 working days to go.", with the goal under it and at most
 * three things: items stuck, done items waiting for the product owner, and items added after the start;
 * then "Show more": every item, the sprint's dates and past sprints. The Board is a view of its own.
 * The team lead and the managers close the sprint from its last day with the close sheet prepared, and
 * plan the next one from the day before; the project manager alone cancels one, with a reason.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { amountPhrase, burndownTitle, burndownUnderLine, formatDate, interpolate, isolate, velocityTitle } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { VisualCard } from '../overview/TodayVisuals';
import { Button, Card, EmptyState, ErrorState, PageHeader, PageSkeleton, RadioGroup, Segmented, Sheet, Text, TextField, useToast } from '../ui';
import { ArrowsClockwiseIcon } from '../ui/icons';
import { GroupTitle } from './BacklogScreen';
import { sprintsErrorText, useBoard, useCloseSheet, useRefreshSprints, useSprint, useSprintsReach, type SprintPage } from './data';
import { ItemRow } from './ItemRow';
import { ItemSheet } from './ItemSheet';
import { SprintBoard } from './SprintBoard';
import { columnLabel, sprintLabel } from './words';

type View_ = 'sprint' | 'board';
const VIEWS: View_[] = ['sprint', 'board'];

export default function SprintScreen() {
  const t = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ view?: string; item?: string }>();
  const reach = useSprintsReach();
  const page = useSprint();
  const [closing, setClosing] = useState(false);
  const view: View_ = VIEWS.includes(params.view as View_) ? (params.view as View_) : 'sprint';
  const open = (id: string | null) => router.setParams({ item: id ?? undefined });
  if (reach.isPending || (reach.data?.sprints && page.isPending)) return <PageSkeleton rows={5} />;
  if (reach.data && !reach.data.sprints) return <EmptyState icon={ArrowsClockwiseIcon} title={t.m.common.notFound} body={t.m.common.notAllowed} />;
  if (!page.data) return <ErrorState onRetry={() => void page.refetch()} detail={page.error?.message} />;
  const p = page.data;
  const s = p.sprint;
  const date = (d: string) => formatDate(t.locale, d, 'long');
  // One main action: closing the sprint from its last day, or else planning the next from the day before the current one ends.
  const main =
    s && p.closeOffered && p.can.close
      ? { label: interpolate(t.m.agile.sprint.close, { number: String(s.number) }), onPress: () => setClosing(true) }
      : p.next && p.planningOffered && p.can.plan
        ? { label: interpolate(t.m.agile.sprint.plan, { number: String(p.next.number) }), onPress: () => router.push('/run/sprint/next' as Href) }
        : undefined;
  return (
    <View style={{ gap: space[4] }}>
      <PageHeader
        compact
        title={t.m.agile.pages.sprint}
        fact={s ? `${sprintLabel(t.locale, s)} · ${interpolate(t.m.sprints.sprint.dates, { start: date(s.startsOn), end: date(s.endsOn) })}` : undefined}
        main={main}
      />
      <View style={{ marginTop: -space[4] }}>
        <Segmented label={t.m.sprints.viewsLabel} value={view} segments={VIEWS.map((v) => ({ value: v, label: t.m.agile.sprintViews[v] }))} onChange={(v) => router.push(`/run/sprint?view=${v}` as Href)} views />
      </View>
      {view === 'sprint' ? <SprintView page={p} onOpen={open} /> : <BoardView onOpen={open} />}
      {s ? <CloseSprintSheet open={closing} onClose={() => setClosing(false)} /> : null}
      <ItemSheet itemId={params.item ?? null} onClose={() => open(null)} />
    </View>
  );
}

function BoardView({ onOpen }: { onOpen: (id: string) => void }) {
  const board = useBoard();
  if (board.isPending) return <PageSkeleton rows={4} />;
  if (!board.data) return <ErrorState onRetry={() => void board.refetch()} detail={board.error?.message} />;
  return <SprintBoard page={board.data} onOpen={onOpen} />;
}

function SprintView({ page, onOpen }: { page: SprintPage; onOpen: (id: string) => void }) {
  const t = useTheme();
  const router = useRouter();
  const [more, setMore] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const s = page.sprint;
  const w = t.m.sprints.sprint;
  const date = (d: string) => formatDate(t.locale, d, 'long');
  if (!s) {
    return (
      <View style={{ gap: space[4] }}>
        <VisualCard title={page.next ? interpolate(w.nextLine, { number: String(page.next.number), date: date(page.next.startsOn) }) : t.m.agile.sprint.none} />
        <PastSprints page={page} />
      </View>
    );
  }
  const b = page.burndown!;
  const things = [
    { key: 'stuck', title: w.things.stuck, items: page.stuck },
    { key: 'waiting', title: w.things.waiting, items: page.waiting },
    { key: 'added', title: w.things.added, items: page.added },
  ].filter((g) => g.items.length > 0);
  const byColumn = page.columns.map((c) => ({ column: c, items: page.items.filter((i) => i.columnId === c.id) })).filter((g) => g.items.length > 0);
  return (
    <View style={{ gap: space[4] }}>
      <VisualCard title={burndownTitle(t.locale, b, s.endsOn)} note={burndownUnderLine(t.locale, b) ?? undefined} testID="sprint-sentence">
        {s.goal ? (
          <Text variant="body" autoDirection>
            {interpolate(t.m.agile.sprint.goal, { goal: s.goal })}
          </Text>
        ) : null}
      </VisualCard>
      {things.length === 0 ? (
        <Text variant="body" tone="muted">
          {w.nothingNeeds}
        </Text>
      ) : (
        things.map((g) => (
          <View key={g.key} style={{ gap: space[2] }}>
            <GroupTitle title={g.title} count={g.items.length} />
            <Card padding={space[2]}>
              <View role="list" aria-label={g.title}>
                {g.items.map((item) => (
                  <ItemRow key={item.id} item={item} moves={[]} onMove={() => undefined} onOpen={() => onOpen(item.id)} />
                ))}
              </View>
            </Card>
          </View>
        ))
      )}
      <View style={{ alignItems: 'flex-start' }}>
        <Button label={more ? w.showLess : w.showMore} variant="quiet" aria-expanded={more} onPress={() => setMore(!more)} />
      </View>
      {more ? (
        <View style={{ gap: space[4] }}>
          <Text variant="footnote" tone="muted">
            {`${interpolate(w.dates, { start: date(s.startsOn), end: date(s.endsOn) })}. ${interpolate(w.closeOn, { number: String(s.number), date: date(s.endsOn) })}`}
          </Text>
          <GroupTitle title={w.everyItem} count={page.items.length} />
          {byColumn.map((g) => (
            <View key={g.column.id} style={{ gap: space[2] }}>
              <Text variant="headline" level={3}>
                {columnLabel(t.locale, g.column)}
              </Text>
              <Card padding={space[2]}>
                <View role="list" aria-label={columnLabel(t.locale, g.column)}>
                  {g.items.map((item) => (
                    <ItemRow key={item.id} item={item} moves={[]} onMove={() => undefined} onOpen={() => onOpen(item.id)} />
                  ))}
                </View>
              </Card>
            </View>
          ))}
          <PastSprints page={page} />
          {page.can.cancel ? (
            <View style={{ alignItems: 'flex-start' }}>
              <Button label={t.m.agile.sprint.cancel} variant="quiet" onPress={() => setCancelling(true)} />
            </View>
          ) : null}
        </View>
      ) : null}
      {page.can.cancel ? <CancelSprintSheet open={cancelling} onClose={() => setCancelling(false)} sprint={s} /> : null}
      {page.next && page.planningOffered && page.can.plan && page.closeOffered ? (
        <View style={{ alignItems: 'flex-start' }}>
          <Button label={interpolate(t.m.agile.sprint.plan, { number: String(page.next.number) })} variant="quiet" onPress={() => router.push('/run/sprint/next' as Href)} />
        </View>
      ) : null}
    </View>
  );
}

function PastSprints({ page }: { page: SprintPage }) {
  const t = useTheme();
  const router = useRouter();
  const w = t.m.sprints.sprint;
  if (page.past.length === 0) return null;
  return (
    <View style={{ gap: space[2] }}>
      <GroupTitle title={w.pastSprints} count={page.past.length} />
      <VisualCard title={velocityTitle(t.locale, page.velocity)} note={t.m.agile.velocity.help} />
      <Card padding={space[2]}>
        <View role="list" aria-label={w.pastSprints}>
          {page.past.map((s) => (
            <View key={s.id} role="listitem" style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[2] }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="body" weight="500">
                  {sprintLabel(t.locale, s)}
                </Text>
                <Text variant="footnote" tone="muted" tabular>
                  {s.state === 'cancelled'
                    ? interpolate(w.cancelled, { reason: s.cancelReason ?? '' })
                    : s.done && s.planned
                      ? interpolate(t.m.agile.burndown.title.closed, {
                          number: String(s.number),
                          done: String(s.done.pointsTenths === null ? s.done.items : s.done.pointsTenths / 10),
                          scope: amountPhrase(t.locale, s.done.pointsTenths === null ? 'items' : 'points', s.planned.pointsTenths === null ? s.planned.items : s.planned.pointsTenths / 10, 'of'),
                        })
                      : ''}
                </Text>
              </View>
              <Button label={interpolate(w.past.open, { number: String(s.number) })} variant="quiet" size="small" onPress={() => router.push(`/run/sprint/${s.number}` as Href)} />
            </View>
          ))}
        </View>
      </Card>
    </View>
  );
}

/**
 * The close sheet (section 7.3; D7), prepared so one tap closes the sprint: each unfinished item set
 * for the next sprint, which the team lead can send back to the backlog instead; each done item the
 * product owner has not answered, which stays done; and what closing records.
 */
function CloseSprintSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTheme();
  const w = t.m.sprints.close;
  const sheet = useCloseSheet(open);
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshSprints();
  const { project } = useSession();
  const [choices, setChoices] = useState<Record<string, 'next' | 'backlog'>>({});
  const data = sheet.data;
  const choiceOf = (id: string, prepared: 'next' | 'backlog') => choices[id] ?? prepared;
  const close = useMutation({
    mutationFn: () =>
      client.sprints.close.mutate({
        projectId: project!.id,
        sprintId: data!.sprint.id,
        version: data!.sprint.version,
        choices: Object.fromEntries(data!.unfinished.map((u) => [u.item.id, choiceOf(u.item.id, u.choice)])),
      }),
    onSuccess: async () => {
      await refresh();
      toast.success(interpolate(w.closed, { number: String(data!.sprint.number) }));
      setChoices({});
      onClose();
    },
    onError: (e) => toast.error(sprintsErrorText(t, e)),
  });
  const title = data ? interpolate(t.m.agile.sprint.close, { number: String(data.sprint.number) }) : t.m.common.loading;
  const unit = data && data.sheet.done.pointsTenths !== null && data.sheet.held.pointsTenths !== null && data.estimates === 'points' ? 'points' : 'items';
  const amount = (x: { pointsTenths: number | null; items: number }) => (unit === 'points' ? x.pointsTenths! / 10 : x.items);
  const phone = t.layout === 'phone';
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      width={620}
      detent={phone ? 'full' : undefined}
      footer={data ? <Button label={title} variant="primary" block={phone} disabled={!data.sheet.canClose} loading={close.isPending} onPress={() => close.mutate()} /> : undefined}
    >
      {data ? (
        <View style={{ gap: space[5] }}>
          {!data.sheet.canClose ? (
            <Text variant="body" role="status">
              {interpolate(t.m.sprints.sprint.closeOn, { number: String(data.sprint.number), date: formatDate(t.locale, data.sprint.endsOn, 'long') })}
            </Text>
          ) : null}
          <Text variant="body" weight="600">
            {interpolate(w.records, { done: String(amount(data.sheet.done)), scope: amountPhrase(t.locale, unit, amount(data.sheet.held), 'of') })}
          </Text>
          <View style={{ gap: space[3] }}>
            <Text variant="headline" level={2}>
              {w.unfinished}
            </Text>
            {data.unfinished.length === 0 ? (
              <Text variant="body" tone="muted">
                {w.nothingUnfinished}
              </Text>
            ) : (
              <>
                <Text variant="footnote" tone="muted">
                  {data.next ? interpolate(w.unfinishedNext, { number: String(data.next.number) }) : w.unfinishedNoNext}
                </Text>
                {data.unfinished.map((u) => (
                  <RadioGroup<'next' | 'backlog'>
                    key={u.item.id}
                    label={interpolate(w.choiceLabel, { name: t.locale === 'ar' ? isolate(u.item.name) : u.item.name })}
                    value={choiceOf(u.item.id, u.choice)}
                    onChange={(v) => setChoices({ ...choices, [u.item.id]: v })}
                    options={[
                      ...(data.next ? [{ value: 'next' as const, label: `${t.m.agile.sprint.closeNext}: ${sprintLabel(t.locale, data.next)}` }] : []),
                      { value: 'backlog' as const, label: t.m.agile.sprint.closeBacklog },
                    ]}
                  />
                ))}
              </>
            )}
          </View>
          {data.waiting.length > 0 ? (
            <View style={{ gap: space[2] }}>
              <Text variant="headline" level={2}>
                {w.waiting}
              </Text>
              <Text variant="footnote" tone="muted">
                {w.waitingHelp}
              </Text>
              <View role="list" aria-label={w.waiting}>
                {data.waiting.map((item) => (
                  <ItemRow key={item.id} item={item} moves={[]} onMove={() => undefined} />
                ))}
              </View>
            </View>
          ) : null}
        </View>
      ) : null}
    </Sheet>
  );
}

/** Cancelling a sprint (section 7.3): the project manager's, with a reason; its items go back to the backlog. */
function CancelSprintSheet({ open, onClose, sprint }: { open: boolean; onClose: () => void; sprint: NonNullable<SprintPage['sprint']> }) {
  const t = useTheme();
  const w = t.m.sprints.sprint.cancel;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshSprints();
  const { project } = useSession();
  const [reason, setReason] = useState('');
  const cancel = useMutation({
    mutationFn: () => client.sprints.cancel.mutate({ projectId: project!.id, sprintId: sprint.id, version: sprint.version, reason: reason.trim() }),
    onSuccess: async () => {
      await refresh();
      toast.success(interpolate(w.done, { number: String(sprint.number) }));
      onClose();
    },
    onError: (e) => toast.error(sprintsErrorText(t, e)),
  });
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={interpolate(w.title, { number: String(sprint.number) })}
      description={w.help}
      width={520}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} />
          <Button label={w.confirm} variant="destructive" disabled={!reason.trim()} loading={cancel.isPending} onPress={() => cancel.mutate()} />
        </>
      }
    >
      <TextField label={w.reason} value={reason} onChangeText={setReason} multiline maxLength={500} autoFocus />
    </Sheet>
  );
}
