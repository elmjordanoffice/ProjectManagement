/**
 * A sprint by its number (docs/delivery-and-agile.md section 3.1, `/run/sprint/[number]`): a past
 * sprint as it stood at its close, titled by its burndown, "Sprint 3 closed with 17 of 20 points
 * done.", with the burndown kept as it stood at the close, its review and retrospective, what was done
 * in it and what its close moved on; a planned sprint with what is chosen for it so far. The running
 * sprint is Run → Sprint itself.
 */
import { View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { formatDate, interpolate } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { VisualCard } from '../overview/TodayVisuals';
import { BurndownCard } from '../rituals/Charts';
import { Card, ErrorState, PageBack, PageHeader, PageSkeleton, Text } from '../ui';
import { GroupTitle } from './BacklogScreen';
import { usePastSprint } from './data';
import { ItemRow } from './ItemRow';
import { ItemSheet } from './ItemSheet';
import { SprintRecords } from './SprintScreen';
import { goalLine, sprintLabel } from './words';
import { usePlanLive } from '../plan/data';

export default function PastSprintScreen() {
  usePlanLive();
  const t = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ number?: string; item?: string }>();
  const page = usePastSprint(Number(params.number ?? 0));
  if (page.isPending) return <PageSkeleton rows={4} />;
  if (!page.data) return <ErrorState onRetry={() => void page.refetch()} detail={page.error?.message} />;
  const p = page.data;
  const s = p.sprint;
  if (s.state === 'active') return <Redirect href="/run/sprint" />;
  const w = t.m.sprints.sprint;
  const date = (d: string) => formatDate(t.locale, d, 'long');
  const groups = [
    { key: 'done', title: t.m.agile.backlog.groups.done, items: p.done },
    { key: 'moved', title: w.past.movedOn, items: p.movedOn },
    { key: 'open', title: w.past.unfinished, items: p.items },
  ].filter((g) => g.items.length > 0);
  const goal = s.goal ? (
    <Text variant="body">
      {goalLine(t.locale, t.m, s.goal)}
    </Text>
  ) : null;
  return (
    <View style={{ gap: space[4] }}>
      <PageBack label={t.m.agile.pages.sprint} onPress={() => router.push('/run/sprint' as Href)} />
      <PageHeader compact title={sprintLabel(t.locale, s)} fact={interpolate(w.dates, { start: date(s.startsOn), end: date(s.endsOn) })} />
      {p.burndown && p.burndownChart ? (
        <BurndownCard figures={p.burndown} chart={p.burndownChart} today={p.today} endsOn={s.endsOn} testID="past-sprint-sentence">
          {goal}
        </BurndownCard>
      ) : (
        // A planned sprint draws no burndown yet, and says so in the burndown's own words (docs/delivery-and-agile.md section 12.1).
        <VisualCard
          title={s.state === 'cancelled' ? interpolate(w.cancelled, { reason: s.cancelReason ?? '' }) : t.m.agile.burndown.notStarted}
          note={s.state === 'cancelled' ? undefined : w.past.notStarted}
          testID="past-sprint-sentence"
        >
          {goal}
        </VisualCard>
      )}
      {s.state === 'closed' ? <SprintRecords number={s.number} recorded={s.recorded} /> : null}
      {groups.map((g) => (
        <View key={g.key} style={{ gap: space[2] }}>
          <GroupTitle title={g.title} count={g.items.length} />
          <Card padding={space[2]}>
            <View role="list" aria-label={g.title}>
              {g.items.map((item) => (
                <ItemRow key={item.id} item={item} moves={[]} onMove={() => undefined} onOpen={() => router.setParams({ item: item.id })} />
              ))}
            </View>
          </Card>
        </View>
      ))}
      <ItemSheet itemId={params.item ?? null} onClose={() => router.setParams({ item: undefined })} />
    </View>
  );
}
