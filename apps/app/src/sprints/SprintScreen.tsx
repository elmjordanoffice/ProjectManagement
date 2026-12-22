/**
 * Run → Sprint (docs/delivery-and-agile.md sections 3.1, 7.4, 9 and 10.1): "Will the sprint land?"
 * Three views, which fit a 390-wide phone in Arabic: Sprint, Board and Stand-up. The Sprint view is the
 * page pattern: the sentence as the burndown's title, "9 points left with 2 working days to go.", the
 * burndown, the goal under it, and at most three things: items stuck, done items waiting for the
 * product owner, and items added after the start; then "Show more": every item by column, the
 * sprint's dates, its review and retrospective, and past sprints with done per sprint. The team lead and
 * the managers close the sprint from its last day with the close sheet prepared, and plan the next one
 * from the day before; the project manager alone cancels one, with a reason. What each person is offered
 * follows section 3.4 through agileNav: the sponsor reads Sprint and Board, with no Stand-up and no
 * retrospective.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { SprintView as SprintViewKey } from '@almodeer/domain';
import { amountPhrase, closeNotesLine, formatDate, interpolate } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { quotedName } from '../plan/format';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useAgileNav } from '../shell/nav';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { VisualCard } from '../overview/TodayVisuals';
import { Button, Card, EmptyState, ErrorState, Group, GroupRow, PageHeader, PageSkeleton, RadioGroup, Segmented, Sheet, Text, TextField, useToast } from '../ui';
import { SprintSkeleton } from './Skeletons';
import { ArrowsClockwiseIcon } from '../ui/icons';
import { BurndownCard, VelocityCard } from '../rituals/Charts';
import { StandupView } from '../rituals/Standup';
import { GroupTitle } from './BacklogScreen';
import { sprintsErrorText, useBoard, useCloseSheet, useRefreshSprints, useSprint, type CloseSheetPage, type SprintPage } from './data';
import { ItemRow } from './ItemRow';
import { ItemSheet } from './ItemSheet';
import { SprintBoard } from './SprintBoard';
import { columnLabel, goalLine, sprintLabel } from './words';
import { usePlanLive } from '../plan/data';

export default function SprintScreen() {
  // The sprint, its board and its stand-up show someone else's change as it is made (the plan's channel).
  usePlanLive();
  const t = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ view?: string; item?: string }>();
  const offer = useAgileNav();
  const page = useSprint();
  const [closing, setClosing] = useState(false);
  const views = offer?.sprint?.views ?? [];
  const view: SprintViewKey = views.includes(params.view as SprintViewKey) ? (params.view as SprintViewKey) : 'sprint';
  const open = (id: string | null) => router.setParams({ item: id ?? undefined });
  if (!offer || (offer.sprint && page.isPending)) return <SprintSkeleton />;
  if (!offer.sprint) return <EmptyState icon={ArrowsClockwiseIcon} title={t.m.common.notFound} body={t.m.common.notAllowed} />;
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
      {views.length > 1 ? (
        <View style={{ marginTop: -space[4] }}>
          <Segmented
            label={t.m.sprints.viewsLabel}
            value={view}
            segments={views.map((v) => ({ value: v, label: t.m.agile.sprintViews[v] }))}
            onChange={(v) => router.push((v === 'sprint' ? '/run/sprint' : `/run/sprint?view=${v}`) as Href)}
            views
          />
        </View>
      ) : null}
      {view === 'sprint' ? <SprintView page={p} onOpen={open} /> : null}
      {view === 'board' ? <BoardView onOpen={open} /> : null}
      {view === 'standup' ? <StandupView /> : null}
      {s && p.can.close ? <CloseSprintSheet open={closing} onClose={() => setClosing(false)} /> : null}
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

/** A list of items under its title, each row opening the item. */
function ItemGroup({ title, items, onOpen, level = 2 }: { title: string; items: SprintPage['items']; onOpen: (id: string) => void; level?: 2 | 3 }) {
  return (
    <View style={{ gap: space[2] }}>
      {level === 2 ? (
        <GroupTitle title={title} count={items.length} />
      ) : (
        <Text variant="headline" level={3}>
          {title}
        </Text>
      )}
      <Card padding={space[2]}>
        <View role="list" aria-label={title}>
          {items.map((item) => (
            <ItemRow key={item.id} item={item} moves={[]} onMove={() => undefined} onOpen={() => onOpen(item.id)} />
          ))}
        </View>
      </Card>
    </View>
  );
}

/**
 * A sprint's review and retrospective, each recorded or not yet, opened from here: the review for
 * everyone who reads the sprint, the retrospective for the team only (section 3.4; decision E55).
 */
export function SprintRecords({ number, recorded }: { number: number; recorded: { review: boolean; retrospective: boolean } }) {
  const t = useTheme();
  const offer = useAgileNav()?.sprint;
  const r = t.m.rituals.records;
  const state = (yes: boolean) => (yes ? t.m.rituals.sprintPage.recordedShort : t.m.rituals.sprintPage.notRecordedShort);
  return (
    <Group title={t.m.rituals.sprintPage.records}>
      <GroupRow title={r.review} subtitle={state(recorded.review)} href={`/run/sprint/${number}/review`} />
      {offer?.retrospective ? <GroupRow title={r.retrospective} subtitle={state(recorded.retrospective)} href={`/run/sprint/${number}/retrospective`} /> : null}
    </Group>
  );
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
        <VisualCard title={page.next ? interpolate(w.nextLine, { number: String(page.next.number), date: date(page.next.startsOn) }) : t.m.agile.sprint.none} testID="sprint-sentence" />
        <PastSprints page={page} />
      </View>
    );
  }
  const things = [
    { key: 'stuck', title: w.things.stuck, items: page.stuck },
    { key: 'waiting', title: w.things.waiting, items: page.waiting },
    { key: 'added', title: w.things.added, items: page.added },
  ].filter((g) => g.items.length > 0);
  const byColumn = page.columns.map((c) => ({ column: c, items: page.items.filter((i) => i.columnId === c.id) })).filter((g) => g.items.length > 0);
  // The review and retrospective are offered from the sprint's last day, and shown once held.
  const records = page.today >= s.endsOn || s.recorded.review || s.recorded.retrospective;
  return (
    <View style={{ gap: space[4] }}>
      <BurndownCard figures={page.burndown!} chart={page.burndownChart!} today={page.today} endsOn={s.endsOn} testID="sprint-sentence">
        {s.goal ? (
          <Text variant="body" testID="sprint-goal">
            {goalLine(t.locale, t.m, s.goal)}
          </Text>
        ) : null}
      </BurndownCard>
      {things.length === 0 ? (
        <Text variant="body" tone="muted">
          {w.nothingListed}
        </Text>
      ) : (
        things.map((g) => <ItemGroup key={g.key} title={g.title} items={g.items} onOpen={onOpen} />)
      )}
      {records ? <SprintRecords number={s.number} recorded={s.recorded} /> : null}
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
            <ItemGroup key={g.column.id} title={columnLabel(t.locale, g.column)} items={g.items} onOpen={onOpen} level={3} />
          ))}
          {records ? null : <SprintRecords number={s.number} recorded={s.recorded} />}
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

/** The sprints closed or cancelled, latest first, each opening its own page, under done per sprint. */
function PastSprints({ page }: { page: SprintPage }) {
  const t = useTheme();
  const w = t.m.sprints.sprint;
  if (page.past.length === 0) return null;
  return (
    <View style={{ gap: space[3] }}>
      <GroupTitle title={w.pastSprints} count={page.past.length} />
      <VelocityCard figures={page.velocity} chart={page.velocityChart} />
      <Group label={w.pastSprints}>
        {page.past.map((s) => (
          <GroupRow
            key={s.id}
            title={sprintLabel(t.locale, s)}
            subtitle={
              s.state === 'cancelled'
                ? interpolate(w.cancelled, { reason: s.cancelReason ?? '' })
                : s.done && s.planned
                  ? interpolate(t.m.agile.burndown.title.closed, {
                      number: String(s.number),
                      done: String(s.done.pointsTenths === null ? s.done.items : s.done.pointsTenths / 10),
                      scope: amountPhrase(t.locale, s.done.pointsTenths === null ? 'items' : 'points', s.planned.pointsTenths === null ? s.planned.items : s.planned.pointsTenths / 10, 'of'),
                    })
                  : null
            }
            href={`/run/sprint/${s.number}`}
          />
        ))}
      </Group>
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
                    label={interpolate(w.choiceLabel, { name: quotedName(t.locale, u.item.name) })}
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
          {data.heldBack.length > 0 && project ? <HeldBackNotes projectId={project.id} notes={data.heldBack} /> : null}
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

/**
 * The sprint's "What held us back" notes that have not become anything yet, each offered as a lesson
 * with one tap and no author (docs/knowledge-and-archive.md section 13.3). The draft counts only once a
 * manager confirms it, as every draft does.
 */
function HeldBackNotes({ projectId, notes }: { projectId: string; notes: CloseSheetPage['heldBack'] }) {
  const t = useTheme();
  const client = useTRPCClient();
  const toast = useToast();
  const qc = useQueryClient();
  const trpc = useTRPC();
  const [made, setMade] = useState<string[]>([]);
  const lesson = useMutation({
    mutationFn: (noteId: string) => client.retrospective.toLesson.mutate({ projectId, noteId }),
    onSuccess: async (_r, noteId) => {
      setMade((m) => [...m, noteId]);
      await Promise.all([qc.invalidateQueries(trpc.registers.pathFilter()), qc.invalidateQueries(trpc.retrospective.pathFilter())]);
      toast.success(t.m.knowledge.moments.madeLesson);
    },
    onError: (e) => toast.error(sprintsErrorText(t, e)),
  });
  const left = notes.filter((n) => !made.includes(n.id));
  if (left.length === 0) return null;
  return (
    <View style={{ gap: space[2] }} testID="held-back-notes">
      <Text variant="headline" level={2}>
        {t.m.agile.retro.lists.held_back}
      </Text>
      <Text variant="footnote" tone="muted">
        {closeNotesLine(t.locale, left.length)}
      </Text>
      <View role="list" aria-label={t.m.agile.retro.lists.held_back} style={{ gap: space[2] }}>
        {left.map((n) => (
          <View key={n.id} role="listitem" style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], flexWrap: 'wrap' }}>
            <Text variant="body" autoDirection style={{ flex: 1, minWidth: 160 }}>
              {n.text}
            </Text>
            <Button label={t.m.agile.retro.makeLesson} size="small" loading={lesson.isPending && lesson.variables === n.id} onPress={() => lesson.mutate(n.id)} />
          </View>
        ))}
      </View>
    </View>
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
