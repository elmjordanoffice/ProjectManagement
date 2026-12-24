/**
 * The contract's dates on Plan's home (docs/living-plans.md 3): up to five gone by and not marked, under
 * their own heading, then up to five coming up, whose reminder has started, or the next one when none
 * has. Everything else is under Plan → Contract → Dates, in the same groups.
 */
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { space } from '@almodeer/tokens';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, Skeleton, Status, Tag, Text } from '../ui';
import { ArrowRightIcon } from '../ui/icons';
import { livingErrorText, useManages, type CalendarRowView } from './data';
import { occurrenceWords, rowTitle, sourceWords } from './words';

/** The dates themselves, for the managers. */
export function useComingUp() {
  const trpc = useTRPC();
  const { project } = useSession();
  const manages = useManages();
  return useQuery(trpc.dates.comingUp.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && manages }));
}

export function ComingUp() {
  const t = useTheme();
  const router = useRouter();
  const manages = useManages();
  const coming = useComingUp();
  if (!manages) return null;
  const rows = coming.data?.rows ?? [];
  const passed = rows.filter((r) => r.group === 'passed');
  const next = rows.filter((r) => r.group !== 'passed');
  return (
    <View style={{ gap: space[3] }}>
      {passed.length > 0 ? (
        <View style={{ gap: space[3] }}>
          <Text variant="title2" level={2}>
            {t.m.dates.passed}
          </Text>
          <Card padding={space[2]}>
            <DateList rows={passed} label={t.m.dates.passed} />
          </Card>
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], minHeight: 36 }}>
        <Text variant="title2" level={2} style={{ flex: 1 }}>
          {t.m.today.comingUpTitle}
        </Text>
        {/* Named for where it goes: the Overview has another "See all", for the commitments at risk. */}
        <Button label={t.m.today.comingUpSeeAll} variant="quiet" size="small" icon={ArrowRightIcon} iconEnd iconDirectional onPress={() => router.push('/plan/contract?view=dates')} />
      </View>
      <Card padding={space[2]}>
        {coming.isPending ? (
          <View style={{ gap: space[3], padding: space[3] }} aria-busy>
            <Skeleton width="50%" />
            <Skeleton width="70%" />
          </View>
        ) : coming.isError ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[3], padding: space[3] }}>
            <Text variant="body" tone="danger" style={{ flexShrink: 1 }}>
              {livingErrorText(t, coming.error)}
            </Text>
            <Button label={t.m.common.retry} size="small" loading={coming.isFetching} onPress={() => void coming.refetch()} />
          </View>
        ) : next.length === 0 ? (
          <Text variant="body" tone="muted" style={{ padding: space[3] }}>
            {t.m.today.comingUpNone}
          </Text>
        ) : (
          <DateList rows={next} label={t.m.today.comingUpTitle} />
        )}
      </Card>
    </View>
  );
}

function DateList({ rows, label }: { rows: readonly CalendarRowView[]; label: string }) {
  const t = useTheme();
  return (
    <View role="list" aria-label={label}>
      {rows.map((row, i) => (
        <View key={`${row.label}-${row.occurrence?.on ?? i}-${i}`} role="listitem" style={{ gap: 4, paddingVertical: space[2], paddingHorizontal: space[3] }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2] }}>
            <Text variant="body" weight="500" autoDirection style={{ flexShrink: 1 }}>
              {rowTitle(t.m, row)}
            </Text>
            {row.linkState === 'changed' ? <Status tone="amber" label={t.m.dates.checkAgain} /> : null}
            {row.issueIds.length > 0 ? <Status tone="amber" label={t.m.dates.openIssue} /> : null}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2] }}>
            <Text variant="footnote">{(row.occurrence && occurrenceWords(t.locale, t.m, row.occurrence)) ?? ''}</Text>
            <Tag label={sourceWords(t.locale, t.m, row.sourceLabel)} />
          </View>
        </View>
      ))}
    </View>
  );
}
