/** The project's working days: which weekdays count, and the holidays. Saving reschedules the plan. */
import { useState } from 'react';
import { View } from 'react-native';
import { interpolate } from '@almodeer/i18n';
import { Field, Go, Panel } from '../kit/parts';
import { useLook } from '../kit/look';
import { Words } from '../kit/Words';
import { Asked, Toggles } from '../schedule/Asked';
import { usePlanActions } from './actions';
import type { PlanSnapshot } from './data';
import { parseDay, weekdayName } from './format';

export function CalendarSheet({ open, ...rest }: { snapshot: PlanSnapshot; open: boolean; onClose: () => void }) {
  return open ? <Opened {...rest} /> : null;
}

function Opened({ snapshot, onClose }: { snapshot: PlanSnapshot; onClose: () => void }) {
  const { locale, m } = useLook();
  const actions = usePlanActions();
  const [weekdays, setWeekdays] = useState<ReadonlySet<number>>(new Set(snapshot.calendar.workingWeekdays));
  const [holidays, setHolidays] = useState(snapshot.calendar.holidays.join('\n'));
  const [wrong, setWrong] = useState<{ at: 'week' | 'holidays'; words: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const p = m.plan;

  const save = async () => {
    if (!weekdays.size) return setWrong({ at: 'week', words: p.needWorkday });
    const days: string[] = [];
    for (const line of holidays.split(/[\n,،]+/).map((l) => l.trim()).filter(Boolean)) {
      const on = parseDay(line);
      if (!on) return setWrong({ at: 'holidays', words: interpolate(p.badHoliday, { value: line }) });
      days.push(on);
    }
    setWrong(null);
    setSaving(true);
    const ok = await actions.setCalendar([...weekdays].sort(), [...new Set(days)].sort());
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={p.workingDays}
      foot={
        <Go wide waiting={saving} onPress={() => void save()}>
          {p.saveCalendar}
        </Go>
      }
    >
      <View style={{ gap: 22 }}>
        <Words tone="mute">{p.calendarBody}</Words>
        <Asked name={p.weekdays}>
          <Toggles
            label={p.weekdays}
            all={[0, 1, 2, 3, 4, 5, 6].map((id) => ({ id, words: weekdayName(locale, id) }))}
            on={weekdays}
            onToggle={(id) => {
              setWrong(null);
              setWeekdays((was) => {
                const next = new Set(was);
                if (!next.delete(id)) next.add(id);
                return next;
              });
            }}
          />
          {wrong?.at === 'week' ? (
            <View role="alert">
              <Words as="note" tone="lateInk">
                {wrong.words}
              </Words>
            </View>
          ) : null}
        </Asked>
        <Field label={p.holidays} kind="lines" value={holidays} onChange={(text) => { setHolidays(text); setWrong(null); }} help={p.holidaysHint} error={wrong?.at === 'holidays' ? wrong.words : null} />
      </View>
    </Panel>
  );
}
