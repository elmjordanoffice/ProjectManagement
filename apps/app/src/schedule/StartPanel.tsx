import { useMemo, useState } from 'react';
import { View } from 'react-native';
import type { GanttReading } from '@almodeer/charts';
import type { ScheduleWords } from '@almodeer/i18n';
import { DayRuler } from '../drawings/chain';
import { Face } from '../drawings/marks';
import { heardAs } from '../kit/Heard';
import { useLook } from '../kit/look';
import { Go, Panel } from '../kit/parts';
import { Words } from '../kit/Words';
import { useCalendar, type PlanSnapshot } from '../plan/data';
import { dayNumber, isoOf } from '../plan/scale';
import { initialsOf } from '../ui';
import { Icon } from '../ui/Icon';
import { ArrowRightIcon } from '../ui/icons';
import { NewDaysHere } from './NewDaysBar';
import { canPull, startOn } from './pull';
import { daysOf, type ScheduleRow } from './work';

const FAR = 730;

/** The day it ends, as it was and as it would be: the one it had stays quiet beside the one it gets. */
function Finishes({ was, is, late, w }: { was: string; is: string; late: boolean; w: ScheduleWords }) {
  const { c, scale } = useLook();
  const same = was === is;
  const large = scale >= 1.6;
  // Two days and an arrow, heard as "from 18 March to 22 March".
  const heard = heardAs(same ? null : `${w.start.from} ${w.day(was)} ${w.start.to} ${w.day(is)}`);
  return (
    <View style={{ minHeight: 44, flexDirection: large ? 'column' : 'row', alignItems: large ? 'flex-start' : 'center', gap: 12, rowGap: 2 }}>
      <Words weight="500" style={large ? undefined : { flex: 1 }}>
        {w.start.finishes}
      </Words>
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
export function StartPanel({ row, snapshot, reading, w, onStart, onClose }: { row: ScheduleRow; snapshot: PlanSnapshot; reading: GanttReading; w: ScheduleWords; onStart: (day: string) => void; onClose: () => void }) {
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
  const [owner] = row.owners;
  const ends = (from: string) => (task.milestone || task.duration <= 1 ? from : calendar.addWorkdays(from, task.duration - 1));
  const s = w.start;
  return (
    <Panel
      open
      fills={open}
      onClose={onClose}
      title={s.title}
      foot={
        open ? (
          <Go
            wide
            onPress={() => {
              onStart(start);
              onClose();
            }}
          >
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
            <Finishes was={daysOf(row, reading)[1]} is={ends(start)} late={!!task.due && ends(start) > task.due} w={w} />
            <NewDaysHere snapshot={snapshot} calendar={calendar} change={{ taskId: task.id, start }} reading={reading} />
          </>
        ) : null}
      </View>
    </Panel>
  );
}
