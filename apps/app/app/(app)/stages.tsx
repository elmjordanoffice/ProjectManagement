import { useState } from 'react';
import { View } from 'react-native';
import { radius, space } from '@almodeer/tokens';
import { interpolate } from '@almodeer/i18n';
import { STAGES, monitoringActive, stageState, type Stage } from '@almodeer/domain';
import { useProject } from '../../src/screens/hooks';
import { useSession } from '../../src/state/session';
import { useTheme } from '../../src/theme/ThemeProvider';
import { useReadiness } from '../../src/plans/data';
import { ReadinessPanel } from '../../src/plans/Readiness';
import { Card, ErrorState, Icon, PageHeader, PageSkeleton, Press, Reveal, Status, Text, web } from '../../src/ui';
import { CheckIcon } from '../../src/ui/icons';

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
              backgroundColor: t.c.selectionFill,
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

/**
 * The project's path: four stages on a rail, the band that keeps it on course, and what should be
 * ready. Someone who does not see the project's readiness (any guest, a client or vendor
 * representative) gets the strip alone: the stages are not buttons for them, because choosing one
 * only changes the readiness list below it.
 */
export default function PathScreen() {
  const t = useTheme();
  const project = useProject();
  const { orgRole, projectRole } = useSession();
  const readiness = useReadiness();
  const [shown, setShown] = useState<Shown | null>(null);
  // The rule the database applies (app.sees_readiness), known before the list loads, so a guest never
  // sees stage buttons that later stop working.
  const stripOnly = orgRole === 'guest' || projectRole === 'client_rep' || projectRole === 'vendor_rep' || readiness.data?.visible === false;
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
    const face = (
      <>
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
      </>
    );
    if (stripOnly) {
      return (
        <View key={s} style={{ flex: wide ? 1 : undefined, gap: space[2], padding: space[4], alignItems: wide ? 'center' : 'flex-start' }}>
          {face}
        </View>
      );
    }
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
        {face}
      </Press>
    );
  };

  const bandActive = monitoringActive(current);
  const bandFace = (
    <>
      <Text variant="body" weight="600">
        {t.m.stages.monitoring}
      </Text>
      <Text variant="footnote" tone="muted" style={{ flex: 1 }}>
        {t.m.stagesPage.band}
      </Text>
    </>
  );
  const band = stripOnly ? (
    <View
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: space[3],
          paddingVertical: space[3],
          paddingHorizontal: space[5],
          borderRadius: radius.pill,
          borderWidth: 1.5,
          borderStyle: bandActive ? 'solid' : 'dashed',
          borderColor: t.c.controlLine,
        },
        bandActive ? web({ backgroundImage: `repeating-linear-gradient(135deg, transparent 0 10px, ${t.c.glassHover} 10px 20px)` }) : null,
      ]}
    >
      {bandFace}
    </View>
  ) : (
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
      {bandFace}
    </Press>
  );

  return (
    <View>
      <PageHeader
        // "Management stage", so a stage is not mistaken for a phase of the Project plan (UX-32).
        eyebrow={`${interpolate(t.m.stagesPage.managementStageOf, { index: currentIndex + 1, total: STAGES.length })} · ${t.m.stages[current]}`}
        title={t.m.stagesPage.title}
        subtitle={stripOnly ? t.m.stagesPage.introGuest : t.m.stagesPage.intro}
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

      {stripOnly ? null : (
        <Reveal order={1}>
          <Card style={{ marginTop: space[5] }} padding={wide ? space[8] : space[5]}>
            <View
              style={{
                flexDirection: wide ? 'row' : 'column',
                gap: wide ? space[8] : space[5],
              }}
            >
              {/* The stage's name and summary are on its card above; the readiness header names the stage again with its count. */}
              <View style={{ flex: wide ? 2 : undefined, gap: space[2] }}>
                <Text variant="title1" level={2} display>
                  {t.m.stagesPage.readyTitle}
                </Text>
              </View>
              <View style={{ flex: wide ? 3 : undefined }}>
                <ReadinessPanel stage={selected} current={current as Stage} />
              </View>
            </View>
          </Card>
        </Reveal>
      )}
    </View>
  );
}
