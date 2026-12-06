/** The project's working days: which weekdays count, and the holidays. Saving reschedules the plan. */
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { interpolate } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Sheet, Text, TextField } from '../ui';
import { usePlanActions } from './actions';
import type { PlanSnapshot } from './data';
import { parseDay } from './format';
import { Chip } from './TaskSheet';

function weekdayName(locale: string, weekday: number): string {
  // 2023-01-01 was a Sunday.
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar' : 'en-GB', { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2023, 0, 1 + weekday)));
}

export function CalendarSheet({ snapshot, open, onClose }: { snapshot: PlanSnapshot; open: boolean; onClose: () => void }) {
  const t = useTheme();
  const actions = usePlanActions();
  const [weekdays, setWeekdays] = useState<number[]>(snapshot.calendar.workingWeekdays);
  const [holidays, setHolidays] = useState(snapshot.calendar.holidays.join('\n'));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setWeekdays(snapshot.calendar.workingWeekdays);
    setHolidays(snapshot.calendar.holidays.join('\n'));
    setError(null);
  }, [open, snapshot.calendar]);

  const save = async () => {
    if (weekdays.length === 0) {
      setError(t.m.plan.needWorkday);
      return;
    }
    const days: string[] = [];
    for (const line of holidays.split(/[\n,]+/).map((l) => l.trim()).filter(Boolean)) {
      const iso = parseDay(line);
      if (!iso) {
        setError(interpolate(t.m.plan.badHoliday, { value: line }));
        return;
      }
      days.push(iso);
    }
    setError(null);
    setSaving(true);
    const ok = await actions.setCalendar([...weekdays].sort(), [...new Set(days)].sort());
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t.m.plan.workingDays}
      description={t.m.plan.calendarBody}
      footer={
        <>
          <Button label={t.m.common.cancel} variant="secondary" onPress={onClose} />
          <Button label={t.m.plan.saveCalendar} loading={saving} onPress={() => void save()} />
        </>
      }
    >
      <View style={{ gap: space[2] }}>
        <Text variant="footnote" weight="600">
          {t.m.plan.weekdays}
        </Text>
        <View role="group" aria-label={t.m.plan.weekdays} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[1] }}>
          {[0, 1, 2, 3, 4, 5, 6].map((d) => (
            <Chip
              key={d}
              role="checkbox"
              label={weekdayName(t.locale, d)}
              selected={weekdays.includes(d)}
              onPress={() => setWeekdays((list) => (list.includes(d) ? list.filter((x) => x !== d) : [...list, d]))}
            />
          ))}
        </View>
      </View>
      <TextField
        label={t.m.plan.holidays}
        help={t.m.plan.holidaysHint}
        value={holidays}
        onChangeText={setHolidays}
        multiline
        numberOfLines={6}
        textAlignVertical="top"
        error={error}
      />
    </Sheet>
  );
}
