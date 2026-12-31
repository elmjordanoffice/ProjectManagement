import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import type { WhatIfChange } from '@almodeer/domain';
import type { ScheduleWords } from '@almodeer/i18n';
import { DayRuler } from '../drawings/chain';
import { Face } from '../drawings/marks';
import { heardAs } from '../kit/Heard';
import { useLook } from '../kit/look';
import { Go, Panel } from '../kit/parts';
import { Words } from '../kit/Words';
import { useTRPC } from '../lib/trpc';
import { usePlanActions } from '../plan/actions';
import { useCalendar, type PlanSnapshot } from '../plan/data';
import { dayNumber, isoOf } from '../plan/scale';
import { useSession } from '../state/session';
import { initialsOf } from '../ui';
import { Icon } from '../ui/Icon';
import { ArrowRightIcon } from '../ui/icons';
import { canPull, startOn } from './pull';
import type { ScheduleRow } from './work';

const FAR = 730;

/** A date as it was and as it would be: the one it had stays quiet beside the one it gets. */
function Moves({ words, basis, was, is, late = false, first = false, w }: { words: string; basis?: string; was: string; is: string; late?: boolean; first?: boolean; w: ScheduleWords }) {
  const { c, scale } = useLook();
  const same = was === is;
  // Two days and an arrow, heard as "from 18 March to 22 March".
  const heard = heardAs(same ? null : `${w.start.from} ${w.day(was)} ${w.start.to} ${w.day(is)}`);
  return (
    <View role="listitem" style={{ minHeight: 52, flexDirection: scale >= 1.6 ? 'column' : 'row', alignItems: scale >= 1.6 ? 'flex-start' : 'center', gap: 12, rowGap: 2, paddingVertical: 10, borderTopWidth: first ? 0 : 1, borderColor: c.hair }}>
      <View style={scale >= 1.6 ? null : { flex: 1 }}>
        <Words weight="500">{words}</Words>
        {basis ? (
          <Words as="note" tone="mute">
            {basis}
          </Words>
        ) : null}
      </View>
      <View accessible={heard.label ? true : undefined} aria-label={heard.label}>
        {heard.words}
        <View aria-hidden={heard.hidden} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {same ? null : (
            <>
              <Words tone="mute" piece>
                {w.day(was)}
              </Words>
              <Icon icon={ArrowRightIcon} directional weight="bold" size={12} color={c.mute} />
            </>
          )}
          <Words weight="600" tone={late ? 'lateInk' : 'ink'} piece>
            {w.day(is)}
          </Words>
        </View>
      </View>
    </View>
  );
}

/** One piece's start, given on the day ruler, with what the day does to it and to go-live before it is kept. */
export function StartPanel({ row, snapshot, w, onClose }: { row: ScheduleRow; snapshot: PlanSnapshot; w: ScheduleWords; onClose: () => void }) {
  const actions = usePlanActions();
  const trpc = useTRPC();
  const { project } = useSession();
  const calendar = useCalendar(snapshot)!;
  const { task } = row;
  const { today } = snapshot;
  const open = canPull(task) && task.percentComplete === 0;
  const earliest = useMemo(() => {
    const on = task.canStartOn && task.canStartOn > today ? task.canStartOn : today;
    return calendar.isWorkday(on) ? on : calendar.nextWorkday(on);
  }, [task.canStartOn, today, calendar]);
  const [given, setGiven] = useState<string | null>(null);
  const day = given ?? earliest;
  const start = startOn(task, day, calendar);
  const change: WhatIfChange = { kind: 'start', taskId: task.id, on: start };
  const { data } = useQuery(trpc.whatIf.workOut.queryOptions({ projectId: project?.id ?? '', changes: [change], base: 'plan' }, { enabled: !!project && open, placeholderData: (was) => was }));
  const [busy, setBusy] = useState(false);
  const [owner] = row.owners;
  const ends = (from: string) => (task.milestone || task.duration <= 1 ? from : calendar.addWorkdays(from, task.duration - 1));
  const go = async () => {
    setBusy(true);
    const ok = await actions.updateTask(task, { start });
    setBusy(false);
    if (ok) onClose();
  };
  const s = w.start;
  const key = data?.key;
  const contract = key?.contract ?? null;
  const past = (on: string) => contract !== null && on > contract;
  return (
    <Panel
      open
      fills={open}
      onClose={onClose}
      title={s.title}
      foot={
        open ? (
          <Go wide waiting={busy} onPress={() => void go()}>
            {w.fill(s.go, { date: w.long(start) })}
          </Go>
        ) : undefined
      }
    >
      <View style={{ gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          {owner ? <Face initials={initialsOf(owner)} side={row.sides[0]} size="small" /> : <Face size="small" />}
          <View style={{ flex: 1 }}>
            <Words record="whole" weight="600">
              {task.name}
            </Words>
            <Words as="note" tone="mute">
              {row.owners.length ? w.names(row.owners) : w.phone.nobody}
            </Words>
          </View>
        </View>
        <Words as="note">
          {w.fill(s.holds, { from: w.day(task.start), to: w.day(task.finish) })} {open ? w.fill(s.earliest, { date: w.long(earliest) }) : s.held}
        </Words>
        {open ? (
          <>
            <View style={{ marginTop: 6 }}>
              <DayRuler today={today} first={earliest} says={(on) => (on === earliest ? s.first : w.count(s.after, dayNumber(on) - dayNumber(earliest)))} value={day} onChange={setGiven} label={s.day} last={isoOf(dayNumber(today) + FAR)} calendar={calendar} notes={[{ on: earliest, words: s.note }]} />
              {start === day ? null : (
                <Words as="note" tone="mute">
                  {w.fill(s.off, { date: w.long(start) })}
                </Words>
              )}
            </View>
            <View role="list" aria-label={s.title}>
              <Moves first words={s.finishes} was={task.expected ?? task.finish} is={ends(start)} late={!!task.due && ends(start) > task.due} w={w} />
              {key && key.name ? (
                <>
                  <Moves words={w.goLiveName} basis={s.plan} was={key.asIs.earliest} is={key.dates.earliest} late={past(key.dates.earliest)} w={w} />
                  {key.asIs.likely && key.dates.likely ? <Moves words={w.goLiveName} basis={s.pace} was={key.asIs.likely} is={key.dates.likely} late={past(key.dates.likely)} w={w} /> : null}
                </>
              ) : null}
            </View>
          </>
        ) : null}
      </View>
    </Panel>
  );
}
