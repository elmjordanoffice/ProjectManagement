import { useState } from 'react';
import { View } from 'react-native';
import { radius, space } from '@almodeer/tokens';
import { interpolate } from '@almodeer/i18n';
import { READINESS, STAGES, monitoringActive, stageState, type Stage } from '@almodeer/domain';
import { useProject } from '../../src/screens/hooks';
import { useTheme } from '../../src/theme/ThemeProvider';
import { Card, DeputyStone, ErrorState, Icon, PageHeader, PageSkeleton, Press, Status, Text } from '../../src/ui';
import { CircleIcon } from '../../src/ui/icons';

type View_ = Stage | 'monitoring';

/** The project's path: four stages in order, the monitoring band alongside, and what should be ready. */
export default function PathScreen() {
  const t = useTheme();
  const project = useProject();
  const [shown, setShown] = useState<View_ | null>(null);
  if (project.isPending) return <PageSkeleton rows={2} />;
  if (!project.data) return <ErrorState onRetry={() => void project.refetch()} detail={project.error?.message} />;

  const current = project.data.phase;
  const selected: View_ = shown ?? current;
  const wide = t.layout !== 'phone';
  const stateWord = { done: t.m.path.done, current: t.m.path.now, upcoming: t.m.path.ahead } as const;
  const stateTone = { done: 'green', current: 'ink', upcoming: 'grey' } as const;

  const stage = (s: Stage, i: number) => {
    const state = stageState(s, current);
    const isSelected = selected === s;
    return (
      <Press
        key={s}
        role="button"
        aria-pressed={isSelected}
        aria-label={`${t.m.stages[s]}, ${stateWord[state]}`}
        onPress={() => setShown(s)}
        ring="outer"
        style={({ hovered }) => ({
          flex: wide ? 1 : undefined,
          gap: space[2],
          padding: space[4],
          borderRadius: radius.m,
          borderWidth: isSelected ? 2 : 1,
          borderColor: isSelected ? t.c.ink : t.c.line,
          backgroundColor: hovered ? t.c.surface : t.c.raised,
          margin: isSelected ? 0 : 1,
        })}
      >
        <Text variant="caption" tone="muted" tabular>
          {interpolate(t.m.path.stageOf, { index: i + 1, total: STAGES.length })}
        </Text>
        <Text variant="headline">{t.m.stages[s]}</Text>
        <Status tone={stateTone[state]} label={stateWord[state]} />
        {wide ? (
          <Text variant="footnote" tone="muted">
            {t.m.stageSummaries[s]}
          </Text>
        ) : null}
      </Press>
    );
  };

  const bandActive = monitoringActive(current);
  const band = (
    <Press
      role="button"
      aria-pressed={selected === 'monitoring'}
      aria-label={`${t.m.stages.monitoring}, ${t.m.path.band}`}
      onPress={() => setShown('monitoring')}
      style={({ hovered }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[3],
        paddingVertical: space[3],
        paddingHorizontal: space[4],
        borderRadius: radius.pill,
        borderWidth: selected === 'monitoring' ? 2 : 1,
        borderStyle: bandActive ? 'solid' : 'dashed',
        borderColor: selected === 'monitoring' ? t.c.ink : t.c.controlLine,
        backgroundColor: hovered ? t.c.surface : bandActive ? t.c.fill : 'transparent',
      })}
    >
      <Text variant="body" weight="600">
        {t.m.stages.monitoring}
      </Text>
      <Text variant="footnote" tone={bandActive ? 'mutedOnFill' : 'muted'} style={{ flex: 1 }}>
        {t.m.path.band}
      </Text>
    </Press>
  );

  const items = READINESS[selected] as readonly (keyof typeof t.m.readiness)[];
  return (
    <View>
      <PageHeader title={t.m.path.title} subtitle={t.m.path.intro} />
      <View style={{ gap: space[3] }}>
        <View style={{ flexDirection: wide ? 'row' : 'column', gap: space[3] }}>{STAGES.map(stage)}</View>
        {wide ? (
          <View style={{ flexDirection: 'row', gap: space[3] }}>
            {/* The band spans the planning and delivery columns exactly, including the gap between them. */}
            <View style={{ flexGrow: 1, flexBasis: 0 }} />
            <View style={{ flexGrow: 2, flexBasis: space[3] }}>{band}</View>
            <View style={{ flexGrow: 1, flexBasis: 0 }} />
          </View>
        ) : (
          band
        )}
      </View>
      <Card style={{ marginTop: space[8] }} padding={wide ? space[6] : space[4]}>
        <View style={{ gap: space[4] }}>
          <View style={{ gap: space[1] }}>
            <Text variant="footnote" tone="muted">
              {t.m.stages[selected]}
            </Text>
            <Text variant="title2" level={2}>
              {t.m.path.readyTitle}
            </Text>
          </View>
          <View role="list" style={{ gap: space[3] }}>
            {items.map((key) => (
              <View key={key} role="listitem" style={{ flexDirection: 'row', gap: space[3], alignItems: 'flex-start' }}>
                <View style={{ paddingTop: 3 }}>
                  <Icon icon={CircleIcon} size={16} color={t.c.controlLine} />
                </View>
                <Text variant="body" style={{ flex: 1 }}>
                  {t.m.readiness[key]}
                </Text>
              </View>
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: space[2], alignItems: 'center', paddingTop: space[3], borderTopWidth: 1, borderTopColor: t.c.line }}>
            <DeputyStone size={14} />
            <Text variant="footnote" tone="muted" style={{ flex: 1 }}>
              {t.m.path.readyNote}
            </Text>
          </View>
        </View>
      </Card>
    </View>
  );
}
