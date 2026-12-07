/**
 * The Overview's Coming up (docs/living-plans.md 3): up to five contract dates whose reminder has
 * started, or that passed and are not marked, the earliest first. Everything else is under
 * Commitments → Contract dates.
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
import { livingErrorText, useManages } from './data';
import { occurrenceWords, rowTitle, sourceWords } from './words';

export function ComingUp() {
  const t = useTheme();
  const trpc = useTRPC();
  const router = useRouter();
  const { project } = useSession();
  const manages = useManages();
  const coming = useQuery(trpc.dates.comingUp.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && manages }));
  if (!manages) return null;
  const rows = coming.data?.rows ?? [];
  return (
    <View style={{ gap: space[3] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], minHeight: 36 }}>
        <Text variant="title2" level={2} style={{ flex: 1 }}>
          {t.m.today.comingUpTitle}
        </Text>
        {/* Named for where it goes: the Overview has another "See all", for the commitments at risk. */}
        <Button label={t.m.today.comingUpSeeAll} variant="quiet" size="small" icon={ArrowRightIcon} iconEnd iconDirectional onPress={() => router.push('/commitments?view=dates')} />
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
        ) : rows.length === 0 ? (
          <Text variant="body" tone="muted" style={{ padding: space[3] }}>
            {t.m.today.comingUpNone}
          </Text>
        ) : (
          <View role="list" aria-label={t.m.today.comingUpTitle}>
            {rows.map((row, i) => {
              const late = row.occurrence?.state === 'passed';
              return (
                <View key={`${row.label}-${row.occurrence?.on ?? i}-${i}`} role="listitem" style={{ gap: 4, paddingVertical: space[2], paddingHorizontal: space[3] }}>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2] }}>
                    <Text variant="body" weight="500" autoDirection style={{ flexShrink: 1 }}>
                      {rowTitle(t.m, row)}
                    </Text>
                    {late ? <Status tone="red" label={t.m.dates.passed} /> : null}
                    {row.linkState === 'changed' ? <Status tone="amber" label={t.m.dates.checkAgain} /> : null}
                    {row.issueIds.length > 0 ? <Status tone="amber" label={t.m.dates.openIssue} /> : null}
                  </View>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2] }}>
                    <Text variant="footnote">{(row.occurrence && occurrenceWords(t.locale, t.m, row.occurrence)) ?? ''}</Text>
                    <Tag label={sourceWords(t.m, row.sourceLabel)} />
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </Card>
    </View>
  );
}
