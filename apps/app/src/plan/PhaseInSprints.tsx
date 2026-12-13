/**
 * "Runs in sprints" on a top-level row's task sheet (docs/delivery-and-agile.md section 5.3): on a
 * Mixed project the managers mark a row that holds nothing yet, with how many sprints it plans for,
 * and it becomes one block of those sprints on the Schedule, its sprints laid across it back to back
 * from its start. More planned sprints lengthen it, which moves the work after it; fewer take away its
 * last planned sprints that hold nothing. While it holds nothing and none of its sprints has started or
 * holds an item, it can go back to step by step.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { interpolate, pluralise } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { errorCode, useTRPCClient } from '../lib/trpc';
import { useTheme } from '../theme/ThemeProvider';
import { Button, IconButton, Text, useToast } from '../ui';
import { MinusIcon, PlusIcon } from '../ui/icons';
import { sprintsErrorText, useRefreshSprints } from '../sprints/data';
import type { PlanSnapshot, PlanTask } from './data';
import { day } from './format';

/** The phase may run in sprints: a top-level row that is not a milestone, of a Mixed project, while it holds nothing or already runs in sprints. */
export function offersSprints(snapshot: PlanSnapshot, task: PlanTask): boolean {
  if (!snapshot.canEdit || snapshot.agile?.approach !== 'hybrid' || task.parentId !== null || task.milestone) return false;
  return task.inSprints || !snapshot.tasks.some((x) => x.parentId === task.id);
}

/** The working days one sprint adds to the block: whole weeks of the project's working days. */
const daysPerSprint = (snapshot: PlanSnapshot) => (snapshot.agile?.sprintWeeks ?? 2) * snapshot.calendar.workingWeekdays.length;

export function PhaseInSprints({ snapshot, task }: { snapshot: PlanSnapshot; task: PlanTask }) {
  const t = useTheme();
  const w = t.m.agilePlan.phase;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshSprints();
  const perSprint = daysPerSprint(snapshot);
  // Unmarked, the count starts from the sprints its present length would hold, and at least one.
  const [count, setCount] = useState(() => task.plannedSprints ?? Math.max(1, Math.round(task.duration / perSprint)));
  const own = (snapshot.agile?.sprints ?? []).filter((s) => s.phaseId === task.id && s.state !== 'cancelled');
  const holds = snapshot.tasks.some((x) => x.parentId === task.id);
  const fail = (e: unknown) => {
    const code = errorCode(e);
    toast.error(code === 'phaseHoldsWork' || code === 'sprintNotOpen' ? w.holdsWork : code === 'phaseNotEmpty' ? w.notEmpty : code === 'sprintsOverlap' ? w.overlaps : sprintsErrorText(t, e));
  };
  const mark = useMutation({
    mutationFn: (planned: number) => client.sprints.phase.mutate({ projectId: snapshot.projectId, taskId: task.id, version: task.version, plannedSprints: planned }),
    onSuccess: async (_r, planned) => {
      await refresh();
      setCount(planned);
      toast.success(pluralise(t.locale, w.on, planned, { name: task.name }));
    },
    onError: fail,
  });
  const unmark = useMutation({
    mutationFn: () => client.sprints.phaseOff.mutate({ projectId: snapshot.projectId, taskId: task.id, version: task.version }),
    onSuccess: async () => {
      await refresh();
      toast.success(interpolate(w.off, { name: task.name }));
    },
    onError: fail,
  });
  const busy = mark.isPending || unmark.isPending;
  const shown = task.inSprints ? (task.plannedSprints ?? count) : count;
  const change = (n: number) => {
    if (n < 1 || n > 52) return;
    if (task.inSprints) mark.mutate(n);
    else setCount(n);
  };

  return (
    <View style={{ gap: space[3] }} testID="runs-in-sprints">
      <Text variant="footnote" tone="muted">
        {w.help}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
        <Text variant="footnote" weight="600" style={{ flex: 1 }}>
          {w.planned}
        </Text>
        <IconButton icon={MinusIcon} label={w.fewer} disabled={busy || shown <= 1} onPress={() => change(shown - 1)} />
        <Text variant="body" weight="600" tabular style={{ minWidth: 32 }} align="center" aria-live="polite">
          {String(shown)}
        </Text>
        <IconButton icon={PlusIcon} label={w.more} disabled={busy || shown >= 52} onPress={() => change(shown + 1)} />
      </View>
      <Text variant="footnote" tone="muted">
        {interpolate(w.lengthens, { days: pluralise(t.locale, t.m.agile.phrases.workingDays, perSprint) })}
      </Text>
      {task.inSprints && own.length > 0 ? (
        <Text variant="footnote">{interpolate(w.sprintsLaid, { from: day(t.locale, own[0]!.startsOn), to: day(t.locale, own.at(-1)!.endsOn) })}</Text>
      ) : null}
      <View style={{ alignItems: 'flex-start' }}>
        {task.inSprints ? (
          holds ? null : <Button label={w.turnOff} size="small" loading={unmark.isPending} disabled={busy} onPress={() => unmark.mutate()} />
        ) : (
          <Button label={w.turnOn} size="small" loading={mark.isPending} disabled={busy} onPress={() => mark.mutate(count)} />
        )}
      </View>
    </View>
  );
}
