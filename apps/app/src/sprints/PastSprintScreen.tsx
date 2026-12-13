/**
 * A sprint by its number (docs/delivery-and-agile.md section 3.1, `/run/sprint/[number]`): a past
 * sprint as it stood at its close, "Sprint 3 closed with 17 of 20 points done.", with what was done in
 * it and what its close moved on; a planned sprint with what is chosen for it so far.
 */
import { View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { burndownTitle, formatDate, interpolate } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { VisualCard } from '../overview/TodayVisuals';
import { Card, ErrorState, PageBack, PageHeader, PageSkeleton, Text } from '../ui';
import { GroupTitle } from './BacklogScreen';
import { usePastSprint } from './data';
import { ItemRow } from './ItemRow';
import { ItemSheet } from './ItemSheet';
import { sprintLabel } from './words';

export default function PastSprintScreen() {
  const t = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ number?: string; item?: string }>();
  const page = usePastSprint(Number(params.number ?? 0));
  if (page.isPending) return <PageSkeleton rows={4} />;
  if (!page.data) return <ErrorState onRetry={() => void page.refetch()} detail={page.error?.message} />;
  const p = page.data;
  const s = p.sprint;
  const w = t.m.sprints.sprint;
  const date = (d: string) => formatDate(t.locale, d, 'long');
  const groups = [
    { key: 'done', title: t.m.agile.backlog.groups.done, items: p.done },
    { key: 'moved', title: w.past.movedOn, items: p.movedOn },
    { key: 'open', title: w.past.unfinished, items: p.items },
  ].filter((g) => g.items.length > 0);
  const title =
    s.state === 'cancelled' ? interpolate(w.cancelled, { reason: s.cancelReason ?? '' }) : p.burndown ? burndownTitle(t.locale, p.burndown, s.endsOn) : w.past.notStarted;
  return (
    <View style={{ gap: space[4] }}>
      <PageBack label={t.m.agile.pages.sprint} onPress={() => router.push('/run/sprint' as Href)} />
      <PageHeader compact title={sprintLabel(t.locale, s)} fact={interpolate(w.dates, { start: date(s.startsOn), end: date(s.endsOn) })} />
      <VisualCard title={title} testID="past-sprint-sentence">
        {s.goal ? <Text variant="body">{interpolate(t.m.agile.sprint.goal, { goal: s.goal })}</Text> : null}
      </VisualCard>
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
