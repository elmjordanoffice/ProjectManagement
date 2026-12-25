import { useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { interpolate, pluralise } from '@almodeer/i18n';
import { useRouter } from 'expo-router';
import { Act, Acts, NotSaved, Second, Stepper } from '../kit/parts';
import { useLook } from '../kit/look';
import { Words } from '../kit/Words';
import { errorCode, useTRPCClient } from '../lib/trpc';
import type { PlanSnapshot, PlanTask } from '../plan/data';
import { offersSprints } from '../plan/sprintRows';
import { sprintsErrorText, useRefreshSprints } from '../sprints/data';
import { Fold, Said } from './parts';
import { useTaskPage } from './useTask';

/** A phase holds a year of weekly sprints at the most. */
const MOST = 52;

/** Working days one more sprint adds: whole weeks of the project's own. */
const daysPerSprint = (snapshot: PlanSnapshot) => (snapshot.agile?.sprintWeeks ?? 2) * snapshot.calendar.workingWeekdays.length;

/** A phase of a mixed project that runs in sprints: how many are planned, and where they are filled. */
export function SprintsFold({ first = false }: { first?: boolean }) {
  const { w, snapshot, task } = useTaskPage();
  if (!offersSprints(snapshot, task)) return null;
  const planned = task.inSprints ? (task.plannedSprints ?? 1) : null;
  return (
    <Fold id="sprints" title={w.sprints.title} note={planned === null ? w.sprints.no : w.count(w.sprints.yes, planned)} first={first}>
      <InSprints key={task.id} task={task} />
    </Fold>
  );
}

function InSprints({ task }: { task: PlanTask }) {
  const { m, locale } = useLook();
  const { w, snapshot, say, close } = useTaskPage();
  const client = useTRPCClient();
  const router = useRouter();
  const refresh = useRefreshSprints();
  const p = m.agilePlan.phase;
  const perSprint = daysPerSprint(snapshot);
  // Unmarked, the count starts from the sprints its present length would hold, and at least one.
  const [count, setCount] = useState(() => Math.max(1, Math.round(task.duration / perSprint)));
  const own = (snapshot.agile?.sprints ?? []).filter((s) => s.phaseId === task.id && s.state !== 'cancelled');
  const holds = snapshot.tasks.some((x) => x.parentId === task.id);
  const at = { projectId: snapshot.projectId, taskId: task.id, version: task.version };
  const mark = useMutation({
    mutationFn: (planned: number) => client.sprints.phase.mutate({ ...at, plannedSprints: planned }),
    meta: { saysWhy: true },
    onSuccess: async (_done, planned) => {
      await refresh();
      say('sprints', { tone: 'success', words: pluralise(locale, p.on, planned, { name: w.record(task.name) }) });
    },
  });
  const unmark = useMutation({
    mutationFn: () => client.sprints.phaseOff.mutate(at),
    meta: { saysWhy: true },
    onSuccess: async () => {
      await refresh();
      say('sprints', { tone: 'success', words: interpolate(p.off, { name: w.record(task.name) }) });
    },
  });
  const failed = mark.error ?? unmark.error;
  const code = errorCode(failed);
  const why = !failed ? null : code === 'phaseHoldsWork' || code === 'sprintNotOpen' ? p.holdsWork : code === 'phaseNotEmpty' ? p.notEmpty : code === 'sprintsOverlap' ? p.overlaps : sprintsErrorText({ m }, failed);
  const busy = mark.isPending || unmark.isPending;
  // What the last press failed with is over once the other one is pressed.
  const turnOn = (n: number) => {
    if (unmark.isError) unmark.reset();
    mark.mutate(n);
  };
  const turnOff = () => {
    if (mark.isError) mark.reset();
    unmark.mutate();
  };
  const change = (n: number) => {
    if (busy) return;
    if (task.inSprints) turnOn(n);
    else setCount(n);
  };
  return (
    <View testID="runs-in-sprints" style={{ gap: 12 }}>
      <Words as="note" tone="mute">
        {p.help}
      </Words>
      <Stepper label={p.planned} value={task.inSprints ? (task.plannedSprints ?? count) : count} from={1} to={MOST} sayOf={(n) => w.count(w.sprints.yes, n)} onChange={change} />
      <Words as="note" tone="mute">
        {interpolate(p.lengthens, { days: w.count(w.dates.days, perSprint) })}
      </Words>
      {task.inSprints && own.length ? <Words as="note">{interpolate(p.sprintsLaid, { from: w.long(own[0]!.startsOn), to: w.long(own.at(-1)!.endsOn) })}</Words> : null}
      {why ? <NotSaved why={why} /> : null}
      <Said at="sprints" />
      <Acts>
        {task.inSprints ? (
          <>
            <Act
              small
              onPress={() => {
                close();
                router.push('/plan/backlog');
              }}
            >
              {w.sprints.backlog}
            </Act>
            {holds ? null : (
              <Act small onPress={turnOff} waiting={unmark.isPending}>
                {p.turnOff}
              </Act>
            )}
          </>
        ) : (
          <Second onPress={() => turnOn(count)} waiting={mark.isPending}>
            {p.turnOn}
          </Second>
        )}
      </Acts>
    </View>
  );
}
