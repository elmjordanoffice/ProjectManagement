/**
 * A retrospective of continuous flow (docs/delivery-and-agile.md sections 10.3 and 14.1), at
 * `/run/flow/retrospective/[number]`: offered every four weeks from the work's start, or whenever the
 * team lead starts one. Last time's tries with what each became, then the three lists of notes. A note
 * carries no name for anyone but its author, who sees "Yours" on it; with no sprint to hold a task, a
 * "What held us back" or "What we will try" note becomes a draft lesson. The team's own: never the
 * sponsor's.
 */
import { View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { RETRO_LISTS } from '@almodeer/domain';
import { flowRetrospectiveName, formatDate, interpolate, isolate, retroSentenceText } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { NoteList } from '../rituals/Retro';
import { ritualsErrorText } from '../rituals/data';
import { useTheme } from '../theme/ThemeProvider';
import { Card, ErrorState, PageBack, PageHeader, PageSkeleton, Text } from '../ui';
import { useFlowRetrospective } from './data';

export default function FlowRetroScreen() {
  const t = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ number?: string }>();
  const number = Number(params.number ?? 0);
  const query = useFlowRetrospective(number);
  const back = <PageBack label={t.m.flow.page} onPress={() => router.push('/run/flow' as Href)} />;
  if (query.isPending) return <PageSkeleton rows={4} />;
  if (!query.data) return <ErrorState message={ritualsErrorText(t.m, query.error)} onRetry={() => void query.refetch()} />;
  const v = query.data;
  const w = t.m.agile.retro;
  const r = t.m.rituals.retro;
  const recordedBy = t.locale === 'ar' ? isolate(v.retrospective.recordedBy) : v.retrospective.recordedBy;
  return (
    <View style={{ gap: space[5] }}>
      {back}
      <PageHeader title={flowRetrospectiveName(t.locale, v.number)} subtitle={retroSentenceText(t.locale, v.counts)} />
      <Text variant="footnote" tone="muted">
        {`${interpolate(t.m.flow.retrospective.held, { date: formatDate(t.locale, v.retrospective.heldOn, 'long') })} · ${interpolate(t.m.rituals.review.readOnly, { name: recordedBy })}`}
      </Text>
      <View style={{ gap: space[2] }}>
        <Text variant="headline" level={2}>
          {w.lastTries}
        </Text>
        <Card>
          {v.lastTries.length === 0 ? (
            <Text variant="body" tone="muted">
              {r.noTries}
            </Text>
          ) : (
            <View role="list" aria-label={w.lastTries} style={{ gap: space[3] }}>
              {v.lastTries.map((x) => (
                <View key={x.noteId} role="listitem" style={{ gap: space[1] }}>
                  <Text variant="body" autoDirection>
                    {x.text}
                  </Text>
                  <Text variant="footnote" tone={x.state === 'done' ? 'success' : 'muted'}>
                    {w.tryStates[x.state]}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </Card>
      </View>
      <Text variant="footnote" tone="muted" testID="retro-no-name">
        {r.noName}
      </Text>
      {RETRO_LISTS.map((list) => (
        <NoteList key={list} list={list} view={v} />
      ))}
    </View>
  );
}
