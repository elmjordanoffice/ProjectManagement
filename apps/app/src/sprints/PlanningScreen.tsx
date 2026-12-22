/**
 * Planning the next sprint (docs/delivery-and-agile.md section 7.2), in the Scrum Guide's three parts:
 * why, its goal; what, the backlog in order beside what is chosen, with the last three sprints as a
 * guide ("The last three sprints finished 13, 18 and 17 points: 16 on average."); and how, who holds
 * what. A summary stays in view at the top while the page scrolls, on every size: "21 points chosen ·
 * average 16", and, past the best of the last three, "More than any of the last three sprints
 * finished." in words and no colour. On a desktop the backlog, the sprint and done per sprint sit side
 * by side. Velocity guides and never limits: starting is never refused for it. A sprint starts once the
 * one before it is closed, which the summary says while it is not.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { amountPhrase, comingOverText, countedInItemsText, formatDate, formatNumber, interpolate, isolate, pluralise } from '@almodeer/i18n';
import { cardShadow, radius, space } from '@almodeer/tokens';
import { useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { VelocityCard } from '../rituals/Charts';
import { FootAction } from '../shell/FootAction';
import { NAV_BAR_HEIGHT } from '../shell/NavBar';
import { Button, Card, EmptyState, ErrorState, PageBack, PageHeader, PageSkeleton, Text, TextField, useToast, web } from '../ui';
import { ArrowsClockwiseIcon, CalendarPlusIcon } from '../ui/icons';
import { GroupTitle } from './BacklogScreen';
import { sprintsErrorText, usePlanning, useRefreshSprints, type PlanningPage } from './data';
import { ItemRow } from './ItemRow';
import { goalLine, sprintLabel } from './words';
import { AddSprintsSheet, nextSprintLine } from '../plan/SprintLane';
import { usePlanLive } from '../plan/data';

export default function PlanningScreen() {
  usePlanLive();
  const t = useTheme();
  const router = useRouter();
  const page = usePlanning();
  const [adding, setAdding] = useState(false);
  if (page.isPending) return <PageSkeleton rows={6} />;
  if (!page.data) return <ErrorState onRetry={() => void page.refetch()} detail={page.error?.message} />;
  const p = page.data;
  if (!p.sprint)
    return (
      <View style={{ gap: space[4] }}>
        <PageBack label={t.m.agile.pages.sprint} onPress={() => router.push('/run/sprint' as Href)} />
        <EmptyState icon={CalendarPlusIcon} title={t.m.agile.pages.sprint} body={t.m.sprints.planning.none} action={p.addSprints ? { label: t.m.agilePlan.addSprints.open, onPress: () => setAdding(true) } : undefined} />
        {adding && p.addSprints ? <AddSprintsSheet weeks={p.addSprints.weeks} lastEndsOn={p.addSprints.lastEndsOn} today={p.today} weekStart={p.addSprints.weekStart} onClose={() => setAdding(false)} /> : null}
      </View>
    );
  return <Planning key={p.sprint.id} page={p} />;
}

/**
 * The summary kept in view at the top of planning on every size (section 7.2): what is chosen against
 * the last three sprints' average, the plan past the best of them in words and no colour, and, while
 * the sprint before is still running, what it may bring over and that starting waits for its close. It is a polite live region, so
 * what an item adds is heard as it is moved in.
 */
function PlanningSummary({ page }: { page: PlanningPage }) {
  const t = useTheme();
  const w = t.m.sprints.planning;
  const phone = t.layout === 'phone';
  const g = page.guide;
  const chosen = amountPhrase(t.locale, g.unit, g.chosen);
  const line = g.average !== null ? interpolate(w.summary, { chosen, average: formatNumber(t.locale, g.average) }) : interpolate(w.summaryNoAverage, { chosen });
  const notes = [
    g.moreThanBest ? t.m.agile.sprint.moreThanBest : null,
    g.unit === 'items' && g.unestimated > 0 && page.estimates === 'points' ? countedInItemsText(t.locale, g.unestimated) : null,
    page.comingOver ? comingOverText(t.locale, page.comingOver) : null,
    page.active && page.can.plan ? interpolate(w.startsOnce, { next: String(page.sprint?.number ?? page.active.number + 1), number: String(page.active.number) }) : null,
  ].filter((x): x is string => !!x);
  return (
    <View
      role="region"
      aria-label={w.summaryLabel}
      testID="planning-summary"
      style={[
        {
          zIndex: 3,
          gap: 2,
          paddingHorizontal: space[4],
          paddingVertical: space[3],
          borderRadius: radius.l,
          backgroundColor: t.c.card,
          borderWidth: 1,
          borderColor: t.c.cardEdge,
          boxShadow: cardShadow(t.appearance),
        },
        // It stays at the top while the backlog scrolls under it; on a phone, under the navigation bar.
        web({ position: 'sticky', top: phone ? NAV_BAR_HEIGHT + space[2] : space[2] }),
      ]}
    >
      <Text variant="headline" tabular role="status" aria-live="polite">
        {line}
      </Text>
      {notes.map((n) => (
        <Text key={n} variant="footnote" tone={n === t.m.agile.sprint.moreThanBest ? 'primary' : 'muted'} weight={n === t.m.agile.sprint.moreThanBest ? '600' : '400'}>
          {n}
        </Text>
      ))}
    </View>
  );
}

function Planning({ page }: { page: PlanningPage }) {
  const t = useTheme();
  const w = t.m.sprints.planning;
  const router = useRouter();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshSprints();
  const { project } = useSession();
  const s = page.sprint!;
  const [goal, setGoal] = useState(s.goal ?? '');
  const [adding, setAdding] = useState(false);
  const date = (d: string) => formatDate(t.locale, d, 'long');
  const name = sprintLabel(t.locale, s);
  const fail = (e: unknown) => toast.error(sprintsErrorText(t, e));
  const plan = useMutation({
    mutationFn: (m: { id: string; version: number; into: boolean }) => client.backlog.plan.mutate({ projectId: project!.id, taskId: m.id, version: m.version, sprintId: m.into ? s.id : null }),
    onSuccess: () => refresh(),
    onError: fail,
  });
  const saveGoal = useMutation({
    mutationFn: () => client.sprints.setGoal.mutate({ projectId: project!.id, sprintId: s.id, version: s.version, goal: goal.trim() || null }),
    onSuccess: async () => {
      await refresh();
      toast.success(w.goalSaved);
    },
    onError: fail,
  });
  const start = useMutation({
    mutationFn: () => client.sprints.start.mutate({ projectId: project!.id, sprintId: s.id, version: s.version }),
    onSuccess: async () => {
      await refresh();
      toast.success(interpolate(w.started, { number: String(s.number) }));
      router.push('/run/sprint' as Href);
    },
    onError: fail,
  });
  const editable = page.can.plan;
  const desktop = t.layout === 'desktop';
  const phone = t.layout === 'phone';
  const startAction = editable && page.startOffered ? { label: t.m.agile.sprint.start, icon: ArrowsClockwiseIcon, onPress: () => start.mutate() } : undefined;
  // Side by side the columns share the row; one above the other each takes its own height, so neither lies over the other.
  const column = { ...(desktop ? { flex: 1, minWidth: 0 } : null), alignSelf: 'stretch' as const, gap: space[2] };
  const backlogColumn = (
    <View style={column} testID="planning-backlog">
      <GroupTitle title={w.backlog} count={page.backlog.length} />
      <Card padding={space[2]}>
        <View role="list" aria-label={w.backlog}>
          {page.backlog.map((item) => (
            <ItemRow
              key={item.id}
              item={item}
              moves={[]}
              onMove={() => undefined}
              action={
                editable ? (
                  <Button
                    label={interpolate(w.addTo, { number: String(s.number) })}
                    aria-label={`${interpolate(w.addTo, { number: String(s.number) })}: ${item.name}`}
                    size="small"
                    disabled={plan.isPending}
                    onPress={() => plan.mutate({ id: item.id, version: item.version, into: true })}
                  />
                ) : undefined
              }
            />
          ))}
        </View>
      </Card>
    </View>
  );
  const sprintColumn = (
    <View style={column} testID="planning-chosen">
      <GroupTitle title={interpolate(w.chosen, { number: String(s.number) })} count={page.chosen.length} />
      <Card padding={space[2]}>
        {page.chosen.length === 0 ? (
          <Text variant="footnote" tone="muted" style={{ padding: space[3] }}>
            {w.nothingChosen}
          </Text>
        ) : (
          <View role="list" aria-label={name}>
            {page.chosen.map((item) => (
              <ItemRow
                key={item.id}
                item={item}
                moves={[]}
                onMove={() => undefined}
                action={
                  editable ? (
                    <Button
                      label={interpolate(w.takeOut, { number: String(s.number) })}
                      aria-label={`${interpolate(w.takeOut, { number: String(s.number) })}: ${item.name}`}
                      size="small"
                      variant="quiet"
                      disabled={plan.isPending}
                      onPress={() => plan.mutate({ id: item.id, version: item.version, into: false })}
                    />
                  ) : undefined
                }
              />
            ))}
          </View>
        )}
      </Card>
    </View>
  );
  const velocity = <VelocityCard figures={page.velocity} chart={page.velocityChart} testID="planning-guide" />;
  return (
    <View style={{ gap: space[4] }}>
      <PageBack label={t.m.agile.pages.sprint} onPress={() => router.push('/run/sprint' as Href)} />
      <PageHeader
        compact
        title={interpolate(t.m.agile.sprint.plan, { number: String(s.number) })}
        fact={interpolate(w.dates, { start: date(s.startsOn), end: date(s.endsOn) })}
        main={phone ? undefined : startAction}
      />
      <PlanningSummary page={page} />
      {page.addSprints ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[3] }}>
          <Text variant="footnote" tone="muted">
            {nextSprintLine(t.m.agilePlan.addSprints, page.addSprints.lastEndsOn, page.today, date)}
          </Text>
          <Button label={t.m.agilePlan.addSprints.open} icon={CalendarPlusIcon} size="small" onPress={() => setAdding(true)} />
        </View>
      ) : null}
      {adding && page.addSprints ? <AddSprintsSheet weeks={page.addSprints.weeks} lastEndsOn={page.addSprints.lastEndsOn} today={page.today} weekStart={page.addSprints.weekStart} onClose={() => setAdding(false)} /> : null}

      <GroupTitle title={w.why} />
      <Card padding={space[4]}>
        {editable ? (
          <View style={{ gap: space[3] }}>
            <TextField label={w.goal} help={t.m.agile.sprint.goalPrompt} value={goal} onChangeText={setGoal} maxLength={300} />
            <View style={{ alignItems: 'flex-start' }}>
              <Button label={w.saveGoal} disabled={goal.trim() === (s.goal ?? '')} loading={saveGoal.isPending} onPress={() => saveGoal.mutate()} />
            </View>
          </View>
        ) : (
          <Text variant="body">{s.goal ? goalLine(t.locale, t.m, s.goal) : t.m.agile.sprint.goalPrompt}</Text>
        )}
      </Card>

      <GroupTitle title={w.what} />
      {desktop ? (
        // Section 7.2: the backlog on the left, the sprint on the right, and done per sprint beside them as a guide.
        <View style={{ flexDirection: 'row', gap: space[4], alignItems: 'flex-start' }}>
          {backlogColumn}
          {sprintColumn}
          <View style={{ width: 360, gap: space[2] }}>
            <GroupTitle title={t.m.sprints.backlog.releases.velocity} />
            {velocity}
          </View>
        </View>
      ) : (
        <View style={{ gap: space[4] }}>
          {velocity}
          {backlogColumn}
          {sprintColumn}
        </View>
      )}

      <GroupTitle title={w.who} />
      <Card padding={space[4]}>
        <View role="list" aria-label={w.who} style={{ gap: space[1] }}>
          {page.people.map((p) => (
            <Text key={p.name} role="listitem" variant="body" autoDirection>
              {pluralise(t.locale, w.holds, p.items, { name: t.locale === 'ar' ? isolate(p.name) : p.name })}
            </Text>
          ))}
          {page.unowned > 0 ? (
            <Text role="listitem" variant="body" tone="muted">
              {pluralise(t.locale, w.noOwner, page.unowned)}
            </Text>
          ) : null}
        </View>
        {page.people.length === 0 && page.unowned === 0 ? (
          <Text variant="body" tone="muted">
            {w.nothingChosen}
          </Text>
        ) : null}
      </Card>
      <FootAction main={startAction ? { ...startAction, loading: start.isPending } : null} />
    </View>
  );
}
