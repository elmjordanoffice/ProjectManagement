/**
 * Planning the next sprint (docs/delivery-and-agile.md section 7.2), in the Scrum Guide's three parts:
 * why, its goal; what, the backlog in order beside what is chosen, with the last three sprints as a
 * guide ("The last three sprints finished 13, 18 and 17 points: 16 on average.") and, past the best of
 * them, "More than any of the last three sprints finished." in words and no colour; and how, who holds
 * what. Velocity guides and never limits: starting is never refused for it. A sprint starts once the
 * one before it is closed.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { amountPhrase, countedInItemsText, formatDate, interpolate, isolate, pluralise } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { VelocityCard } from '../rituals/Charts';
import { Button, Card, EmptyState, ErrorState, PageBack, PageHeader, PageSkeleton, Text, TextField, useToast } from '../ui';
import { ArrowsClockwiseIcon } from '../ui/icons';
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
        <EmptyState icon={ArrowsClockwiseIcon} title={t.m.agile.pages.sprint} body={t.m.sprints.planning.none} action={p.addSprints ? { label: t.m.agilePlan.addSprints.open, onPress: () => setAdding(true) } : undefined} />
        {adding && p.addSprints ? <AddSprintsSheet weeks={p.addSprints.weeks} lastEndsOn={p.addSprints.lastEndsOn} today={p.today} weekStart={p.addSprints.weekStart} onClose={() => setAdding(false)} /> : null}
      </View>
    );
  return <Planning key={p.sprint.id} page={p} />;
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
  const g = page.guide;
  const guideLines = [
    // Nothing chosen says so beside the sprint's column; a count of nought would read as a figure.
    g.chosen > 0 ? interpolate(t.m.agile.sprint.chosen, { points: amountPhrase(t.locale, g.unit, g.chosen) }) : null,
    g.unit === 'items' && g.unestimated > 0 && page.estimates === 'points' ? countedInItemsText(t.locale, g.unestimated) : null,
    g.moreThanBest ? t.m.agile.sprint.moreThanBest : null,
  ].filter((x): x is string => !!x);
  const editable = page.can.plan;
  return (
    <View style={{ gap: space[4] }}>
      <PageBack label={t.m.agile.pages.sprint} onPress={() => router.push('/run/sprint' as Href)} />
      <PageHeader
        compact
        title={interpolate(t.m.agile.sprint.plan, { number: String(s.number) })}
        fact={interpolate(w.dates, { start: date(s.startsOn), end: date(s.endsOn) })}
        main={editable && page.startOffered ? { label: t.m.agile.sprint.start, icon: ArrowsClockwiseIcon, onPress: () => start.mutate() } : undefined}
      />
      {page.active && editable ? (
        <Text variant="footnote" tone="muted" role="status">
          {interpolate(w.startsOnce, { next: String(s.number), number: String(page.active.number) })}
        </Text>
      ) : null}
      {page.addSprints ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[3] }}>
          <Text variant="footnote" tone="muted">
            {nextSprintLine(t.m.agilePlan.addSprints, page.addSprints.lastEndsOn, page.today, date)}
          </Text>
          <Button label={t.m.agilePlan.addSprints.open} size="small" onPress={() => setAdding(true)} />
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
      <VelocityCard figures={page.velocity} chart={page.velocityChart} note={guideLines.length > 0 ? guideLines.join(' ') : undefined} testID="planning-guide" />
      <View style={{ flexDirection: t.layout === 'desktop' ? 'row' : 'column', gap: space[4], alignItems: 'flex-start' }}>
        <View style={{ flex: 1, alignSelf: 'stretch', gap: space[2] }}>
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
        <View style={{ flex: 1, alignSelf: 'stretch', gap: space[2] }}>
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
      </View>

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
    </View>
  );
}
