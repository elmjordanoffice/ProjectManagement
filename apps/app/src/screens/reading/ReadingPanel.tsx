import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { space } from '@almodeer/tokens';
import { formatDate, interpolate, pluralise } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { errorCode, useTRPC } from '../../lib/trpc';
import { useSession } from '../../state/session';
import { useTheme } from '../../theme/ThemeProvider';
import { Button, Card, DeputyStone, Spinner, Text, useToast } from '../../ui';
import { ArrowRightIcon } from '../../ui/icons';

type ReadingState = AppRouterOutputs['reading']['state'];
type Run = NonNullable<ReadingState['run']>;

const STEP_INDEX: Record<Run['step'], number> = { extract: 1, issues: 2, questions: 3, done: 3 };

/** Asks Deputy to read the project's documents, and says what went wrong when it can't. */
export function useStartReading() {
  const t = useTheme();
  const trpc = useTRPC();
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation(
    trpc.reading.start.mutationOptions({
      onSuccess: () => qc.invalidateQueries(trpc.reading.state.queryFilter()),
      onError: (e) => {
        const code = errorCode(e);
        if (code === 'aiNotConfigured') toast.error(t.m.reading.notConfigured);
        else if (code === 'noDocuments') toast.error(t.m.reading.noDocuments);
        else if (code === 'readingInProgress') void qc.invalidateQueries(trpc.reading.state.queryFilter());
        else if (code === 'notAllowed') toast.error(t.m.common.notAllowed);
        else toast.error(t.m.common.errorTitle);
      },
    }),
  );
}

/** Three short bars, one per step, so progress reads without counting. */
function Steps({ current }: { current: number }) {
  const t = useTheme();
  return (
    <View aria-hidden style={{ flexDirection: 'row', gap: space[1] }}>
      {[1, 2, 3].map((i) => (
        <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i < current ? t.c.ink : i === current ? t.c.deputy : t.c.fill }} />
      ))}
    </View>
  );
}

function failureText(m: ReturnType<typeof useTheme>['m'], code: string | null): string {
  const errors = m.reading.errors as Record<string, string>;
  return (code && errors[code]) || errors.other!;
}

/**
 * Where Deputy's reading stands, as a Deputy card: not set up, waiting for files, ready to start,
 * reading (with its step), stopped (with why), or done (with what is waiting for review).
 */
export function ReadingPanel({ state, showReview = true }: { state: ReadingState; showReview?: boolean }) {
  const t = useTheme();
  const router = useRouter();
  const { project } = useSession();
  const start = useStartReading();
  const phone = t.layout === 'phone';
  const run = state.run;
  const busy = run?.status === 'queued' || run?.status === 'running';
  const projectId = project?.id ?? '';

  const begin = () => start.mutate({ projectId });

  let body: React.ReactNode;
  let actions: React.ReactNode = null;
  if (busy && run) {
    const step = STEP_INDEX[run.step];
    body = (
      <View style={{ gap: space[3] }} role="status" aria-live="polite">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
          <Spinner />
          <Text variant="headline">{run.status === 'queued' ? t.m.reading.queued : t.m.reading.running}</Text>
        </View>
        <Steps current={run.status === 'queued' ? 0 : step} />
        {run.status === 'running' ? <Text variant="body">{`${interpolate(t.m.reading.stepOf, { index: step })} · ${t.m.reading.steps[run.step]}`}</Text> : null}
        <Text variant="footnote" tone="muted">
          {t.m.reading.leave}
        </Text>
      </View>
    );
  } else if (!state.ai.available) {
    body = <Text variant="body">{t.m.reading.notConfigured}</Text>;
  } else if (state.documents.pending > 0) {
    body = (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }} role="status">
        <Spinner />
        <Text variant="body">{pluralise(t.locale, t.m.reading.waiting, state.documents.pending)}</Text>
      </View>
    );
  } else if (state.documents.parsed === 0) {
    body = <Text variant="body">{t.m.reading.noDocuments}</Text>;
  } else if (run?.status === 'failed') {
    body = (
      <View style={{ gap: space[1] }} role="alert">
        <Text variant="headline">{t.m.reading.failedTitle}</Text>
        <Text variant="body">{failureText(t.m, run.errorCode)}</Text>
      </View>
    );
    actions = <Button label={t.m.common.retry} variant="primary" onPress={begin} loading={start.isPending} block={phone} />;
  } else if (run?.status === 'succeeded' && state.counts) {
    const c = state.counts;
    const facts = c.proposed + c.confirmed + c.corrected + c.rejected;
    const lines = [
      c.proposed > 0 ? pluralise(t.locale, t.m.reading.toReview, c.proposed) : pluralise(t.locale, t.m.reading.reviewed, facts),
      c.findingsOpen > 0 ? pluralise(t.locale, t.m.reading.issuesOpen, c.findingsOpen) : null,
      c.questionsOpen > 0 ? pluralise(t.locale, t.m.reading.questionsOpen, c.questionsOpen) : null,
    ].filter((l): l is string => l !== null);
    body = (
      <View style={{ gap: space[2] }}>
        <Text variant="footnote" tone="muted">
          {`${interpolate(t.m.reading.readOn, { date: formatDate(t.locale, run.finishedAt ?? run.createdAt, 'long', 'local') })} · ${pluralise(t.locale, t.m.reading.documents, run.documentCount)}`}
        </Text>
        <Text variant={phone ? 'title2' : 'title1'} display>
          {lines[0]!}
        </Text>
        {lines.length > 1 ? <Text variant="body">{lines.slice(1).join(' · ')}</Text> : null}
      </View>
    );
    actions = (
      <>
        <Button label={t.m.reading.startAgain} variant="quiet" onPress={begin} loading={start.isPending} block={phone} />
        {showReview ? (
          <Button
            label={t.m.reading.review}
            // The main action only while facts wait for review; once all are reviewed, the page's own action leads.
            variant={c.proposed > 0 ? 'primary' : 'secondary'}
            icon={ArrowRightIcon}
            iconEnd
            iconDirectional
            onPress={() => router.push('/plan/documents/review')}
            block={phone}
          />
        ) : null}
      </>
    );
  } else {
    body = <Text variant="body">{t.m.reading.startWhy}</Text>;
    actions = <Button label={t.m.reading.start} variant="primary" onPress={begin} loading={start.isPending} block={phone} />;
  }

  return (
    <Card deputy padding={phone ? space[5] : space[6]}>
      <View style={{ flexDirection: phone ? 'column' : 'row', alignItems: phone ? 'stretch' : 'center', gap: space[5] }}>
        <View style={{ flex: phone ? undefined : 1, gap: space[3] }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
            <DeputyStone size={14} />
            <Text variant="caption" weight="600" tone="deputy" level={2} style={t.locale === 'en' ? { textTransform: 'uppercase', letterSpacing: 0.9 } : undefined}>
              {t.m.reading.eyebrow}
            </Text>
          </View>
          {body}
        </View>
        {actions ? <View style={{ flexDirection: phone ? 'column-reverse' : 'row', gap: space[2] }}>{actions}</View> : null}
      </View>
    </Card>
  );
}
