/**
 * Run → Sprint (docs/delivery-and-agile.md section 7.4), as the ceremonies' part of the step builds
 * it: the Sprint view, whose sentence is the burndown's title, with the burndown, the goal, at most
 * three things that need a look, the sprint's records and the earlier sprints; and the Stand-up view,
 * for those who read the stand-up. The board is the sprints' own view, joined in beside these.
 */
import { View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { formatDate, interpolate, pluralise } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Card, ErrorState, Group, GroupRow, PageHeader, PageSkeleton, Segmented, Text } from '../ui';
import { BurndownCard, ChartSkeleton } from './Charts';
import { useBurndown, useSprints, type SprintsView } from './data';
import { sprintLabel } from './words';
import { StandupView } from './Standup';

type SprintViewKey = 'sprint' | 'standup';

const sprintHref = (number: number | null, view: SprintViewKey = 'sprint') => {
  const query = [view === 'standup' ? 'view=standup' : null, number !== null ? `number=${number}` : null].filter(Boolean).join('&');
  return `/run/sprint${query ? `?${query}` : ''}`;
};

/** The sprint's records: its review and retrospective, each recorded or not, opened from here. */
function Records({ sprint }: { sprint: SprintsView['sprints'][number] }) {
  const t = useTheme();
  const r = t.m.rituals.records;
  const recorded = (yes: boolean) => (yes ? t.m.rituals.sprintPage.recordedShort : t.m.rituals.sprintPage.notRecordedShort);
  return (
    <Group title={t.m.rituals.sprintPage.records}>
      <GroupRow title={r.review} subtitle={recorded(sprint.review)} href={`/run/sprint/${sprint.number}/review`} />
      <GroupRow title={r.retrospective} subtitle={recorded(sprint.retrospective)} href={`/run/sprint/${sprint.number}/retrospective`} />
    </Group>
  );
}

/** At most three things: items stuck in today's stand-up (for those who read it), done items waiting for the product owner, and items added after the start. */
function Things({ things, number }: { things: SprintsView['things']; number: number }) {
  const t = useTheme();
  const p = t.m.rituals.sprintPage;
  const rows: { key: string; title: string; href?: string }[] = [];
  if (things.stuck !== null && things.stuck > 0) rows.push({ key: 'stuck', title: pluralise(t.locale, p.stuck, things.stuck), href: sprintHref(number, 'standup') });
  if (things.waiting > 0) rows.push({ key: 'waiting', title: pluralise(t.locale, p.waiting, things.waiting), href: `/run/sprint/${number}/review` });
  if (things.added > 0) rows.push({ key: 'added', title: pluralise(t.locale, p.added, things.added) });
  return (
    <Group title={p.things}>
      {rows.length === 0 ? <GroupRow title={p.nothing} /> : rows.map((row) => <GroupRow key={row.key} title={row.title} href={row.href} />)}
    </Group>
  );
}

function SprintView({ number }: { number: number | null }) {
  const t = useTheme();
  const sprints = useSprints(number);
  const burndown = useBurndown(number);
  if (sprints.isPending) return <ChartSkeleton height={t.layout === 'phone' ? 160 : t.layout === 'tablet' ? 200 : 240} />;
  if (!sprints.data) return <ErrorState onRetry={() => void sprints.refetch()} detail={sprints.error?.message} />;
  const s = sprints.data;
  const shown = s.sprints.find((x) => x.number === s.shown) ?? null;
  if (!shown) {
    return (
      <Card>
        <Text variant="body" testID="sprint-none">
          {t.m.agile.sprint.none}
        </Text>
      </Card>
    );
  }
  const earlier = s.sprints.filter((x) => x.number !== shown.number).reverse();
  return (
    <View style={{ gap: space[5] }}>
      {burndown.isPending ? <ChartSkeleton height={t.layout === 'phone' ? 160 : t.layout === 'tablet' ? 200 : 240} /> : burndown.data ? <BurndownCard view={burndown.data} /> : null}
      {shown.goal ? (
        <Text variant="body" autoDirection testID="sprint-goal">
          {interpolate(t.m.agile.sprint.goal, { goal: shown.goal })}
        </Text>
      ) : null}
      <Things things={s.things} number={shown.number} />
      <Text variant="footnote" tone="muted">
        {interpolate(t.m.rituals.sprintPage.sprintLine, {
          sprint: sprintLabel(t.locale, shown),
          from: formatDate(t.locale, shown.startsOn, 'medium'),
          to: formatDate(t.locale, shown.endsOn, 'medium'),
        })}
        {' · '}
        {t.m.rituals.sprintPage.states[shown.state]}
      </Text>
      {shown.state !== 'planned' ? <Records sprint={shown} /> : null}
      {earlier.length > 0 ? (
        <Group title={t.m.rituals.sprintPage.pastSprints}>
          {earlier.map((x) => (
            <GroupRow
              key={x.number}
              title={sprintLabel(t.locale, x)}
              subtitle={`${interpolate(t.m.rituals.charts.sprintDates, { from: formatDate(t.locale, x.startsOn, 'medium'), to: formatDate(t.locale, x.endsOn, 'medium') })} · ${t.m.rituals.sprintPage.states[x.state]}`}
              href={sprintHref(x.number)}
            />
          ))}
        </Group>
      ) : null}
    </View>
  );
}

export default function SprintPage() {
  const t = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ view?: string; number?: string }>();
  const parsed = params.number ? Number(params.number) : NaN;
  const number = Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  const sprints = useSprints(number);
  const readsStandup = sprints.data?.readsTeamRecords ?? false;
  const view: SprintViewKey = params.view === 'standup' && readsStandup ? 'standup' : 'sprint';
  if (sprints.isPending) return <PageSkeleton rows={4} />;
  const views: { value: SprintViewKey; label: string }[] = [{ value: 'sprint', label: t.m.agile.sprintViews.sprint }];
  if (readsStandup) views.push({ value: 'standup', label: t.m.agile.sprintViews.standup });
  return (
    <View style={{ gap: space[4] }}>
      <PageHeader compact title={t.m.agile.pages.sprint} subtitle={t.m.agile.sprint.question} />
      {views.length > 1 ? (
        <View style={{ marginTop: -space[4] }}>
          <Segmented label={t.m.agile.pages.sprint} value={view} segments={views} onChange={(v) => router.push(sprintHref(number, v) as Href)} views />
        </View>
      ) : null}
      {view === 'standup' ? <StandupView /> : <SprintView number={number} />}
    </View>
  );
}
