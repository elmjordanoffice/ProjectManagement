import { useState } from 'react';
import { View } from 'react-native';
import { space } from '@almodeer/tokens';
import { formatNumber, interpolate } from '@almodeer/i18n';
import { STAGES, type ReadinessItem, type Stage } from '@almodeer/domain';
import { useProject } from '../../../src/screens/hooks';
import { useSession } from '../../../src/state/session';
import { useTheme } from '../../../src/theme/ThemeProvider';
import { usePlanLive } from '../../../src/plan/data';
import { useReadiness } from '../../../src/plans/data';
import { ReadinessPanel } from '../../../src/plans/Readiness';
import { Button, Card, ErrorState, PageHeader, PageSkeleton, Reveal, Text } from '../../../src/ui';
import { ArchiveIcon } from '../../../src/ui/icons';
import { useRouter } from 'expo-router';
import { LifecycleTrack } from '../../../src/visuals';
import { lifecycleTitle } from '../../../src/visuals/names';
import { ClosureCard } from '../../../src/closure/ClosureCard';

type Shown = Stage | 'monitoring';

/** A stage's readiness: how many of its items are ready, of those that apply. */
function readyOf(items: readonly ReadinessItem[]): { ready: number; total: number } {
  const counted = items.filter((i) => i.status !== 'not_applicable');
  return { ready: counted.filter((i) => i.status === 'ready').length, total: counted.length };
}

/**
 * Report's Stages (docs/redesign.md section 3): where are we in the project? The lifecycle track,
 * titled with its answer ("Stage 1 of 4, with Planning next."), shows the four stages with the
 * current one marked, each with how much of its readiness is ready beside it, and the band that
 * keeps the project on course beneath planning and delivery. The current stage's readiness list follows; a stage or the
 * band on the track opens its own list there. Someone who does not see the project's readiness (any
 * guest, a client or vendor representative) gets the track alone: its stages are not buttons for
 * them, because choosing one only changes the readiness list.
 */
export default function PathScreen() {
  const t = useTheme();
  const project = useProject();
  const { orgRole, projectRole } = useSession();
  const readiness = useReadiness();
  // Readiness reads the plan, the plan set and, from step 3b, the live registers: a change anyone makes shows here at once.
  usePlanLive();
  const [shown, setShown] = useState<Shown | null>(null);
  const router = useRouter();
  // The rule the database applies (app.sees_readiness), known before the list loads, so a guest never
  // sees stage buttons that later stop working.
  const stripOnly = orgRole === 'guest' || projectRole === 'client_rep' || projectRole === 'vendor_rep' || readiness.data?.visible === false;
  if (project.isPending) return <PageSkeleton rows={2} />;
  if (!project.data) return <ErrorState onRetry={() => void project.refetch()} detail={project.error?.message} />;

  const current = project.data.phase as Stage;
  const currentIndex = STAGES.indexOf(current);
  const selected: Shown = shown ?? current;
  const wide = t.layout !== 'phone';
  const lists = !stripOnly && readiness.data?.visible ? readiness.data.lists : null;
  const n = (x: number) => formatNumber(t.locale, x);
  const countOf = (stage: Shown) => {
    const { ready, total } = readyOf(lists?.find((l) => l.stage === stage)?.items ?? []);
    return interpolate(t.m.stagesPage.readyCount, { ready: n(ready), total: n(total) });
  };
  const names = STAGES.map((s) => t.m.stages[s]);
  const title = lifecycleTitle({ m: t.m, locale: t.locale }, currentIndex, names);
  const now = lists ? readyOf(lists.find((l) => l.stage === current)?.items ?? []) : null;

  return (
    <View>
      <PageHeader title={t.m.stagesPage.title} />
      <View style={{ gap: space[5] }}>
        {/* Report's sentence above the track, with the current stage's readiness for those who see it (section 3.2). */}
        <Text variant="title2" level={2} testID="report-sentence">
          {now ? interpolate(t.m.stagesPage.reportSentence, { stage: t.m.stages[current], ready: n(now.ready), total: n(now.total) }) : interpolate(t.m.stagesPage.reportSentenceStage, { stage: t.m.stages[current] })}
        </Text>
        <Reveal order={0}>
          <Card padding={wide ? space[6] : space[5]}>
            <View style={{ gap: space[3] }}>
              <Text variant="headline" level={2}>
                {title}
              </Text>
              <LifecycleTrack
                stages={STAGES.map((s) => ({ key: s, name: t.m.stages[s], readiness: lists ? countOf(s) : null }))}
                current={currentIndex}
                title={title}
                band={{ from: 1, to: 2, name: t.m.stages.monitoring, label: lists ? interpolate(t.m.visuals.withWord, { text: t.m.stages.monitoring, word: countOf('monitoring') }) : undefined }}
                chosen={stripOnly ? undefined : selected === 'monitoring' ? 'band' : STAGES.indexOf(selected)}
                onStagePress={stripOnly ? undefined : (i) => setShown(STAGES[i]!)}
                onBandPress={stripOnly ? undefined : () => setShown('monitoring')}
              />
              {/* What the chosen stage is for, in a line; the band first says which stages it runs alongside. */}
              <Text variant="footnote" tone="muted">
                {selected === 'monitoring' ? `${t.m.stagesPage.band} ${t.m.stageSummaries.monitoring}` : t.m.stageSummaries[selected]}
              </Text>
            </View>
          </Card>
        </Reveal>

        {stripOnly ? null : (
          <Reveal order={1}>
            <Card padding={wide ? space[6] : space[5]}>
              <View style={{ gap: space[4] }}>
                <Text variant="title2" level={2}>
                  {t.m.stagesPage.readyTitle}
                </Text>
                <ReadinessPanel stage={selected} current={current} />
              </View>
            </Card>
          </Reveal>
        )}
        {/* The closure pack, for the managers, under Closing (docs/closure-and-portfolio.md section 3.1). */}
        {selected === 'closing' && project.data.can.manage ? (
          <Reveal order={2}>
            <ClosureCard />
          </Reveal>
        ) : null}
        {/* Closure work's seventh item, for the managers: the archive checked (docs/knowledge-and-archive.md section 3.1). */}
        {selected === 'closing' && project.data.can.manage ? (
          <Reveal order={2}>
            <Card padding={wide ? space[6] : space[5]}>
              <View style={{ flexDirection: wide ? 'row' : 'column', gap: space[3], alignItems: wide ? 'center' : 'stretch' }}>
                <View style={{ flex: 1, gap: space[1] }}>
                  <Text variant="headline" level={2}>
                    {t.m.archive.check.closureItem}
                  </Text>
                  <Text variant="body" tone="muted">
                    {t.m.archive.check.question}
                  </Text>
                </View>
                <Button label={t.m.archive.check.title} icon={ArchiveIcon} onPress={() => router.push('/report/stages/archive')} />
              </View>
            </Card>
          </Reveal>
        ) : null}
      </View>
    </View>
  );
}
