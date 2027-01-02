/** New days for a sprint that is still to start. Those after it make room by whole weeks, which the panel says before it is pressed. */
import { View } from 'react-native';
import { MOST_SPRINT_DAYS, withNewDays } from '@almodeer/domain';
import type { SprintPageWords } from '@almodeer/i18n';
import { Brought } from '../drafts/Brought';
import { useLook } from '../kit/look';
import { DayField, Go, NotSaved, Panel } from '../kit/parts';
import { Words } from '../kit/Words';
import { enteredDay } from '../lib/dates';
import { useTRPCClient } from '../lib/trpc';
import { useSaid } from '../plan/said';
import { dayNumber } from '../plan/scale';
import { useWrittenOver } from '../registers/Stands';
import { useDid } from '../state/history';
import { useRefreshSprints, type PlanningPage } from './data';
import { useSave } from './useWork';

interface Days {
  id: string;
  startsOn: string;
  endsOn: string;
}

export function DatesPanel({ sprint, days, today, projectId, w, onClose }: { sprint: NonNullable<PlanningPage['sprint']>; days: NonNullable<PlanningPage['days']>; today: string; projectId: string; w: SprintPageWords; onClose: () => void }) {
  const { m } = useLook();
  const client = useTRPCClient();
  const save = useSave();
  const say = useSaid();
  const did = useDid();
  const refresh = useRefreshSprints();
  const p = w.planning.dates;
  // What somebody else changes meanwhile stays, and stands under what the person wrote over it.
  const form = useWrittenOver('sprintDays', sprint.id, sprint.version, { from: sprint.startsOn, to: sprint.endsOn }, { from: { label: p.from, said: w.long(sprint.startsOn) }, to: { label: p.to, said: w.long(sprint.endsOn) } });
  const { from, to } = form.draft;
  const [first, last] = [enteredDay(from), enteredDay(to)];
  const { before } = days;
  const shared = first.ok && before && first.day <= before.endsOn ? w.of(p.taken, before, { date: w.long(before.endsOn) }) : null;
  const wrong = !last.ok
    ? null
    : last.day < today
      ? p.over
      : !first.ok
        ? null
        : last.day < first.day
          ? p.order
          : dayNumber(last.day) - dayNumber(first.day) > MOST_SPRINT_DAYS
            ? p.long
            : null;
  const next = first.ok && last.ok && !shared && !wrong ? { startsOn: first.day, endsOn: last.day } : null;
  const moved = next ? withNewDays(next, days.later) : null;
  const keep = () => {
    if (!next || !moved) return;
    if (next.startsOn === sprint.startsOn && next.endsOn === sprint.endsOn) {
      form.done();
      return onClose();
    }
    const moves = new Set(moved.later.map((s) => s.id));
    const were: Days[] = [sprint, ...days.later.filter((s) => moves.has(s.id))];
    const will: Days[] = [{ id: sprint.id, ...next }, ...moved.later];
    const versions = new Map([[sprint.id, form.version], ...days.later.map((s): [string, number] => [s.id, s.version])]);
    const put = async (all: readonly Days[]) => {
      const answer = await client.sprints.setDays.mutate({ projectId, sprints: all.map((s) => ({ sprintId: s.id, version: versions.get(s.id)!, startsOn: s.startsOn, endsOn: s.endsOn })) });
      for (const s of answer.versions) versions.set(s.sprintId, s.version);
    };
    const said = w.of(p.changed, sprint, { dates: w.span(next.startsOn, next.endsOn) });
    save.run(
      () => put(will),
      undefined,
      () => {
        say.success(said, { label: w.schedule.undo, run: did(said, () => put(were).then(refresh), () => put(will).then(refresh)) });
        form.done();
        onClose();
      },
      form.refused,
    );
  };
  return (
    <Panel
      open
      onClose={onClose}
      title={w.of(p.title, sprint)}
      foot={
        <>
          {save.error ? <NotSaved error={save.error} why={form.why ?? save.why} /> : null}
          <Go wide waiting={save.busy} notYet={next ? null : (shared ?? wrong ?? p.missing)} onPress={keep}>
            {p.keep}
          </Go>
        </>
      }
    >
      <View style={{ gap: 20 }}>
        <Brought of={form} changed={form.clashes.length > 0} />
        <View>
          <DayField label={p.from} value={from} onChange={(v) => form.set({ from: v })} error={shared} help={form.help('from')} />
          {form.under('from', true)}
        </View>
        <View>
          <DayField label={p.to} value={to} onChange={(v) => form.set({ to: v })} error={wrong} example={false} help={form.help('to')} />
          {form.under('to', true)}
        </View>
        {moved?.weeks ? (
          <View role="status">
            <Words>{[w.count(p.later, moved.later.length, { weeks: w.count(m.dates.words.amounts.weeks, moved.weeks) }), days.inPhase ? p.after : null].filter(Boolean).join(' ')}</Words>
          </View>
        ) : null}
      </View>
    </Panel>
  );
}
