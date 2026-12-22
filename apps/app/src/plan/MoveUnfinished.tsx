/**
 * "Move unfinished work to after today" (UX-40). The plan never moves late work by itself: until the
 * project manager does this, late work keeps the dates it was planned for and the forecast assumes it
 * catches up. The preview says what would change (the tasks with new dates, the new forecast and the
 * deadlines then missed), and applying it is one change that one undo puts back.
 *
 * The Overview asks once a week while late work sits before today; "Not this week" hides the prompt
 * on this device until the next week.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { interpolate, pluralise } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { space } from '@almodeer/tokens';
import { DetailLine } from '../commitments/DetailLine';
import { local } from '../lib/local';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Notice } from '../plans/Bits';
import { Button, Card, Divider, ErrorState, Sheet, Skeleton, Tag, Text, useToast } from '../ui';
import { sprintLabel } from '../sprints/words';
import { usePlanActions } from './actions';
import { day, weekStart } from './format';

type Preview = AppRouterOutputs['plan']['moveUnfinishedPreview'];

function usePreview(enabled: boolean) {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(trpc.plan.moveUnfinishedPreview.queryOptions({ projectId: project?.id ?? '' }, { enabled: enabled && !!project }));
}

const dismissKey = (projectId: string) => `moveUnfinished.${projectId}`;

/** A running sprint past its last day is closed first: the move leaves items in sprints where their sprint is (section 17.1). */
function closeFirstLines(t: ReturnType<typeof useTheme>, preview: Preview): string[] {
  return preview.closeFirst.map((s) => interpolate(t.m.agilePlan.schedule.closeFirst, { sprint: sprintLabel(t.locale, s) }));
}

function Heading({ children }: { children: string }) {
  return (
    <Text variant="headline" level={3}>
      {children}
    </Text>
  );
}

function PreviewBody({ preview }: { preview: Preview }) {
  const t = useTheme();
  const d = (iso: string) => day(t.locale, iso);
  const key = preview.keyDate;
  return (
    <View style={{ gap: space[5] }}>
      <View style={{ gap: space[2] }}>
        <Heading>{t.m.plan.moveForecast}</Heading>
        {key ? (
          <DetailLine
            parts={[
              interpolate(t.m.plan.keyDue, { name: key.name, date: d(key.deadline) }),
              { text: interpolate(t.m.plan.moveNow, { before: d(key.before), after: d(key.after) }), late: key.after > key.deadline },
            ]}
          />
        ) : null}
        <Text variant="footnote" tone="muted" tabular>
          {interpolate(t.m.plan.movePlanEnd, { before: d(preview.planEnd.before), after: d(preview.planEnd.after) })}
        </Text>
      </View>

      <View style={{ gap: space[2] }}>
        <Heading>{t.m.plan.moveMissed}</Heading>
        {preview.missed.length === 0 ? (
          <Text variant="footnote" tone="muted">
            {t.m.plan.noDeadlineMissed}
          </Text>
        ) : (
          preview.missed.map((m) => (
            <View key={m.taskId} style={{ gap: 2 }} testID="move-missed">
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2] }}>
                <Text variant="footnote" weight="600" autoDirection style={{ flexShrink: 1 }}>
                  {m.name}
                </Text>
                {m.newly ? null : <Tag label={t.m.plan.moveAlreadyMissed} outline />}
              </View>
              <DetailLine
                variant="caption"
                parts={[interpolate(t.m.commitments.due, { date: d(m.deadline) }), { text: interpolate(t.m.commitments.planned, { date: d(m.finish) }), late: true }]}
              />
            </View>
          ))
        )}
      </View>

      <View style={{ gap: space[2] }}>
        <Heading>{`${t.m.plan.moveTasks} (${preview.moved.length})`}</Heading>
        {preview.moved.map((m, i) => (
          <View key={m.taskId} style={{ gap: space[2] }} testID="move-task">
            {i > 0 ? <Divider /> : null}
            <View style={{ gap: 2 }}>
              <Text variant="footnote" weight="600" autoDirection>
                {m.name}
              </Text>
              <DetailLine
                variant="caption"
                parts={[
                  m.how === 'starts'
                    ? interpolate(t.m.plan.moveStarts, { date: d(preview.from) })
                    : m.how === 'resumes'
                      ? interpolate(t.m.plan.moveResumes, { date: d(preview.from) })
                      : t.m.plan.moveFollows,
                  interpolate(t.m.plan.moveTaskRow, { before: d(m.finishBefore), after: d(m.finishAfter) }),
                ]}
              />
            </View>
          </View>
        ))}
      </View>

      {preview.kept.length > 0 ? (
        <View style={{ gap: space[2] }}>
          <Heading>{t.m.plan.moveKept}</Heading>
          {preview.kept.map((k) => (
            <DetailLine key={k.taskId} parts={[k.name, t.m.plan.constraints[k.constraint]]} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** The preview, and the button that applies it. Only the project manager and co-manager reach it. */
export function MoveUnfinishedSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTheme();
  const phone = t.layout === 'phone';
  const toast = useToast();
  const actions = usePlanActions();
  const preview = usePreview(open);
  const [moving, setMoving] = useState(false);
  const data = preview.data;
  const nothing = data !== undefined && data.updates.length === 0;

  const apply = async () => {
    if (!data) return;
    setMoving(true);
    const done = await actions.moveUnfinished(data.updates.map((u) => ({ taskId: u.taskId, version: u.version })));
    setMoving(false);
    // A refusal (the plan changed since) has been said in a toast, and the preview is fetched again.
    if (!done) return;
    toast.success(pluralise(t.locale, t.m.plan.moveDone, done.moved), { label: t.m.plan.undo, run: done.saved.undo });
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t.m.plan.moveUnfinished}
      description={t.m.plan.moveBody}
      width={560}
      // The preview is long and holds nothing to press, so the body itself takes focus for the arrow keys to scroll it.
      bodyFocusable={!nothing && data !== undefined}
      footer={
        nothing || !data ? (
          <Button label={t.m.common.close} variant="secondary" onPress={onClose} block={phone} />
        ) : (
          <>
            <Button label={t.m.common.cancel} variant="secondary" onPress={onClose} block={phone} />
            <Button label={pluralise(t.locale, t.m.plan.moveApply, data.moved.length)} variant="primary" loading={moving} onPress={() => void apply()} block={phone} />
          </>
        )
      }
    >
      {preview.isPending ? (
        <View style={{ gap: space[2] }}>
          <Skeleton width="60%" />
          <Skeleton />
          <Skeleton width="80%" />
        </View>
      ) : preview.isError ? (
        <ErrorState onRetry={() => void preview.refetch()} detail={preview.error?.message} />
      ) : data ? (
        <View style={{ gap: space[4] }}>
          {closeFirstLines(t, data).map((line) => (
            <Notice key={line} tone="warning">
              {line}
            </Notice>
          ))}
          {nothing ? <Text variant="body">{t.m.plan.moveNothing}</Text> : <PreviewBody preview={data} />}
        </View>
      ) : null}
    </Sheet>
  );
}

/**
 * The Overview's weekly prompt for the project manager and co-manager, while unfinished work sits
 * before today. It says what the plan assumes and what moving the work would do to the key date.
 */
export function MoveUnfinishedPrompt({ projectId, today }: { projectId: string; today: string }) {
  const t = useTheme();
  const phone = t.layout === 'phone';
  const [dismissed, setDismissed] = useState(() => local.get(dismissKey(projectId)) === weekStart(today));
  const [open, setOpen] = useState(false);
  const data = usePreview(!dismissed).data;
  return (
    <>
      {!dismissed && data && data.updates.length > 0 ? (
        <View testID="move-unfinished-prompt">
          <Card>
            <View style={{ flexDirection: phone ? 'column' : 'row', alignItems: phone ? 'stretch' : 'center', gap: space[3] }}>
              <View style={{ flex: phone ? undefined : 1, gap: space[1] }}>
                <Text variant="body" weight="500">
                  {pluralise(t.locale, t.m.plan.movePrompt, data.plannedBeforeToday)}
                </Text>
                {data.keyDate ? (
                  <Text variant="footnote" tone={data.keyDate.after > data.keyDate.deadline ? 'danger' : 'muted'}>
                    {interpolate(t.m.plan.movePromptKey, { name: data.keyDate.name, date: day(t.locale, data.keyDate.after) })}
                  </Text>
                ) : null}
                {closeFirstLines(t, data).map((line) => (
                  <Text key={line} variant="footnote" weight="500">
                    {line}
                  </Text>
                ))}
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
                <Button
                  label={t.m.plan.moveNotThisWeek}
                  variant="quiet"
                  onPress={() => {
                    local.set(dismissKey(projectId), weekStart(today));
                    setDismissed(true);
                  }}
                />
                <Button label={t.m.plan.moveReview} onPress={() => setOpen(true)} />
              </View>
            </View>
          </Card>
        </View>
      ) : null}
      <MoveUnfinishedSheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}
