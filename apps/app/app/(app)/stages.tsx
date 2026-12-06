import { useState } from 'react';
import { View } from 'react-native';
import { radius, space } from '@almodeer/tokens';
import { interpolate } from '@almodeer/i18n';
import { READINESS, STAGES, monitoringActive, stageState, type Stage } from '@almodeer/domain';
import { useProject } from '../../src/screens/hooks';
import { useTheme } from '../../src/theme/ThemeProvider';
import { Card, DeputyStone, ErrorState, Eyebrow, Icon, PageHeader, PageSkeleton, Press, Reveal, Status, Text, web } from '../../src/ui';
import { CheckIcon, CircleIcon } from '../../src/ui/icons';

type Shown = Stage | 'monitoring';
type State = ReturnType<typeof stageState>;

/** A stage's marker on the rail: a tick when done, its number in ink when current, its number in outline ahead. */
function Node({ index, state }: { index: number; state: State }) {
  const t = useTheme();
  const size = state === 'current' ? 40 : 32;
  return (
    <View
      aria-hidden
      style={{
        width: 48,
        height: 48,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {state === 'current' ? (
        <View
          style={[
            {
              position: 'absolute',
              width: 48,
              height: 48,
              borderRadius: 24,
              backgroundColor: t.c.accentFill,
              opacity: 0.18,
            },
            t.prefs.reduceMotion
              ? null
              : web({
                  animationKeyframes: [
                    {
                      '0%': { transform: 'scale(0.85)', opacity: 0.35 },
                      '100%': { transform: 'scale(1.25)', opacity: 0 },
                    },
                  ],
                  animationDuration: '2.4s',
                  animationIterationCount: 'infinite',
                  animationTimingFunction: 'ease-out',
                }),
          ]}
        />
      ) : null}
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: state === 'done' ? t.c.green : state === 'current' ? t.c.button : t.c.card,
          borderWidth: state === 'upcoming' ? 1.5 : 0,
          borderColor: t.c.controlLine,
          boxShadow: state === 'current' ? '0 6px 16px rgba(0,0,0,0.25)' : 'none',
        }}
      >
        {state === 'done' ? (
          <Icon icon={CheckIcon} size={16} weight="bold" color="#FFFFFF" />
        ) : (
          <Text
            variant={state === 'current' ? 'headline' : 'footnote'}
            weight="700"
            tone={state === 'current' ? 'onButton' : 'muted'}
            tabular
            lang="en"
          >
            {String(index + 1)}
          </Text>
        )}
      </View>
    </View>
  );
}

/** The line between two markers: solid where the project has been, dotted where it is going. */
function Link({ walked, vertical }: { walked: boolean; vertical?: boolean }) {
  const t = useTheme();
  return (
    <View
      aria-hidden
      style={[
        vertical ? { width: 2, flex: 1, minHeight: 16, alignSelf: 'center' } : { height: 2, flex: 1, alignSelf: 'center' },
        {
          borderRadius: 1,
          backgroundColor: walked ? t.c.green : 'transparent',
        },
        walked
          ? null
          : vertical
            ? {
                borderStartWidth: 2,
                borderStyle: 'dotted',
                borderColor: t.c.controlLine,
              }
            : {
                borderTopWidth: 2,
                borderStyle: 'dotted',
                borderColor: t.c.controlLine,
              },
      ]}
    />
  );
}

/** The project's path: four stages on a rail, the band that keeps it on course, and what should be ready. */
export default function PathScreen() {
  const t = useTheme();
  const project = useProject();
  const [shown, setShown] = useState<Shown | null>(null);
  if (project.isPending) return <PageSkeleton rows={2} />;
  if (!project.data) return <ErrorState onRetry={() => void project.refetch()} detail={project.error?.message} />;

  const current = project.data.phase;
  const selected: Shown = shown ?? current;
  const wide = t.layout !== 'phone';
  const stateWord = {
    done: t.m.stagesPage.done,
    current: t.m.stagesPage.now,
    upcoming: t.m.stagesPage.ahead,
  } as const;
  const stateTone = {
    done: 'green',
    current: 'ink',
    upcoming: 'grey',
  } as const;
  const currentIndex = STAGES.indexOf(current as Stage);

  const stageButton = (s: Stage, i: number) => {
    const state = stageState(s, current);
    const isSelected = selected === s;
    return (
      <Press
        key={s}
        role="button"
        aria-pressed={isSelected}
        onPress={() => setShown(s)}
        ring="outer"
        style={({ hovered }) => ({
          flex: wide ? 1 : undefined,
          gap: space[2],
          padding: space[4],
          alignItems: wide ? 'center' : 'flex-start',
          borderRadius: radius.m,
          borderWidth: 1.5,
          borderColor: isSelected ? t.c.ink : 'transparent',
          backgroundColor: isSelected ? t.c.card : hovered ? t.c.glassHover : 'transparent',
          boxShadow: isSelected ? '0 8px 24px rgba(0,0,0,0.10)' : 'none',
        })}
      >
        <Text variant="caption" tone="muted" tabular align={wide ? 'center' : 'auto'}>
          {interpolate(t.m.stagesPage.stageOf, {
            index: i + 1,
            total: STAGES.length,
          })}
        </Text>
        <Text variant="title2" display align={wide ? 'center' : 'auto'}>
          {t.m.stages[s]}
        </Text>
        <Status tone={stateTone[state]} label={stateWord[state]} />
        <Text variant="footnote" tone="muted" align={wide ? 'center' : 'auto'}>
          {t.m.stageSummaries[s]}
        </Text>
      </Press>
    );
  };

  const bandActive = monitoringActive(current);
  const band = (
    <Press
      role="button"
      aria-pressed={selected === 'monitoring'}
      onPress={() => setShown('monitoring')}
      style={({ hovered }) => [
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: space[3],
          paddingVertical: space[3],
          paddingHorizontal: space[5],
          borderRadius: radius.pill,
          borderWidth: 1.5,
          borderStyle: bandActive || selected === 'monitoring' ? 'solid' : 'dashed',
          borderColor: selected === 'monitoring' ? t.c.ink : t.c.controlLine,
          backgroundColor: selected === 'monitoring' ? t.c.card : hovered ? t.c.glassHover : 'transparent',
        },
        bandActive && selected !== 'monitoring'
          ? web({
              backgroundImage: `repeating-linear-gradient(135deg, transparent 0 10px, ${t.c.glassHover} 10px 20px)`,
            })
          : null,
      ]}
    >
      <Text variant="body" weight="600">
        {t.m.stages.monitoring}
      </Text>
      <Text variant="footnote" tone="muted" style={{ flex: 1 }}>
        {t.m.stagesPage.band}
      </Text>
    </Press>
  );

  const items = READINESS[selected] as readonly (keyof typeof t.m.readiness)[];
  return (
    <View>
      <PageHeader
        eyebrow={`${interpolate(t.m.stagesPage.stageOf, { index: currentIndex + 1, total: STAGES.length })} · ${t.m.stages[current]}`}
        title={t.m.stagesPage.title}
        subtitle={t.m.stagesPage.intro}
      />
      <Reveal order={0}>
        <Card padding={wide ? space[5] : space[4]}>
          {wide ? (
            <View style={{ gap: space[2] }}>
              <View style={{ flexDirection: 'row', gap: space[2] }}>
                {STAGES.map((s, i) => (
                  <View key={s} style={{ flex: 1, gap: space[2] }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      {i === 0 ? <View style={{ flex: 1 }} /> : <Link walked={i <= currentIndex} />}
                      <Node index={i} state={stageState(s, current)} />
                      {i === STAGES.length - 1 ? <View style={{ flex: 1 }} /> : <Link walked={i < currentIndex} />}
                    </View>
                    {stageButton(s, i)}
                  </View>
                ))}
              </View>
              <View
                style={{
                  flexDirection: 'row',
                  gap: space[2],
                  marginTop: space[2],
                }}
              >
                {/* The band spans the planning and delivery columns exactly, including the gap between them. */}
                <View style={{ flexGrow: 1, flexBasis: 0 }} />
                <View style={{ flexGrow: 2, flexBasis: space[2] }}>{band}</View>
                <View style={{ flexGrow: 1, flexBasis: 0 }} />
              </View>
            </View>
          ) : (
            <View style={{ gap: space[1] }}>
              {STAGES.map((s, i) => (
                <View key={s} style={{ flexDirection: 'row', gap: space[2] }}>
                  <View style={{ alignItems: 'center' }}>
                    <Node index={i} state={stageState(s, current)} />
                    {i < STAGES.length - 1 ? <Link walked={i < currentIndex} vertical /> : null}
                  </View>
                  <View style={{ flex: 1 }}>{stageButton(s, i)}</View>
                </View>
              ))}
              <View style={{ marginTop: space[2] }}>{band}</View>
            </View>
          )}
        </Card>
      </Reveal>

      <Reveal order={1}>
        <Card style={{ marginTop: space[5] }} padding={wide ? space[8] : space[5]}>
          <View
            style={{
              flexDirection: wide ? 'row' : 'column',
              gap: wide ? space[8] : space[5],
            }}
          >
            <View style={{ flex: wide ? 2 : undefined, gap: space[2] }}>
              <Eyebrow>{t.m.stages[selected]}</Eyebrow>
              <Text variant="title1" level={2} display>
                {t.m.stagesPage.readyTitle}
              </Text>
              <Text variant="body" tone="muted">
                {t.m.stageSummaries[selected]}
              </Text>
            </View>
            <View role="list" style={{ flex: wide ? 3 : undefined, gap: space[2] }}>
              {items.map((key) => (
                <View
                  key={key}
                  role="listitem"
                  style={{
                    flexDirection: 'row',
                    gap: space[3],
                    alignItems: 'center',
                    paddingVertical: space[3],
                    paddingHorizontal: space[4],
                    borderRadius: radius.m,
                    backgroundColor: t.c.surface,
                  }}
                >
                  <Icon icon={CircleIcon} size={20} color={t.c.controlLine} />
                  <Text variant="body" weight="500" style={{ flex: 1 }}>
                    {t.m.readiness[key]}
                  </Text>
                </View>
              ))}
            </View>
          </View>
          <View
            style={{
              flexDirection: 'row',
              gap: space[3],
              alignItems: 'center',
              marginTop: space[6],
              paddingTop: space[5],
              borderTopWidth: 1,
              borderTopColor: t.c.cardEdge,
            }}
          >
            <DeputyStone size={16} />
            <Text variant="footnote" tone="muted" style={{ flex: 1 }}>
              {t.m.stagesPage.readyNote}
            </Text>
          </View>
        </Card>
      </Reveal>
    </View>
  );
}
