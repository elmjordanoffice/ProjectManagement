import { useState } from 'react';
import { View } from 'react-native';
import { corners, growthOf } from '@almodeer/tokens';
import { formatDateSpan, interpolate, partsWords, pluralise, settingsPageWords } from '@almodeer/i18n';
import { Act, DayField, Target, Unfolds, useLook, usePage, Words } from '../../kit';
import { edge, OWN_INKS } from '../../kit/edge';
import { pressedIn } from '../../kit/parts/Buttons';
import { Gauge, useWidths } from '../../kit/parts/Gauge';
import { parseDay } from '../../lib/dates';
import type { PlanSnapshot } from '../../plan/data';
import { weekdayName } from '../../plan/format';
import { weekdaysLine } from '../projectDetails';
import { Held, Section } from '../Section';
import { Changing, useStood } from './Changing';
import { useProjectChanges, type Week as Days } from './data';
import { daysOff, holidayProblem, holidaysOf, type Holiday } from './moves';
import type { One } from './useOne';

/** The days the plan counts, as a part of the project's settings. */
export function Week(of: { snapshot: PlanSnapshot; one: One }) {
  const { week: w } = settingsPageWords(useLook().locale);
  return (
    <Section name={w.title} note={w.note}>
      <DaysCounted {...of} />
    </Section>
  );
}

/** The week, and the holidays in it, as the settings and the Schedule both show them. Whoever changes the plan changes them. */
export function DaysCounted({ snapshot, one }: { snapshot: PlanSnapshot; one: One }) {
  const { locale, m, c } = useLook();
  const { week: w } = settingsPageWords(locale);
  const { calendar, canEdit, today } = snapshot;
  const planned = snapshot.tasks.length > 0;
  const holidays = holidaysOf(calendar);
  const ahead = holidays.filter(({ to }) => to >= today);
  const past = holidays.length - ahead.length;
  return (
    <>
      {canEdit ? <Weekdays calendar={calendar} planned={planned} one={one} /> : <Words weight="500">{weekdaysLine(locale, m, calendar.workingWeekdays)}</Words>}
      <View style={{ marginTop: 24 }}>
        <Words as="note" tone="mute" heading={3}>
          {w.holidays}
        </Words>
        {ahead.map((holiday, i) => (
          <View key={holiday.from} style={i ? { borderTopWidth: 1, borderColor: c.hair } : null}>
            <Off holiday={holiday} calendar={calendar} planned={planned} canEdit={canEdit} one={one} />
          </View>
        ))}
        {past || !ahead.length ? (
          <Words tone="mute" style={{ paddingVertical: 8 }}>
            {past ? pluralise(locale, w.past, past) : w.none}
          </Words>
        ) : null}
        {one.said('holiday')}
        <Unfolds open={canEdit && one.at === 'holiday'}>
          <AddHoliday calendar={calendar} planned={planned} one={one} />
        </Unfolds>
        {canEdit && one.at !== 'holiday' ? (
          <View style={{ alignItems: 'flex-start' }}>
            <Act onPress={() => one.open('holiday')} landing="holiday">
              {w.add}
            </Act>
          </View>
        ) : null}
      </View>
    </>
  );
}

/** What a change to the calendar takes: whether the plan has work that it could move, and the calendar as it is. */
interface OfWeek {
  calendar: Days;
  planned: boolean;
  one: One;
}

/** The most a day is wide, and what stands between two. */
const DAY = 72;
const GAP = 6;

/** The week as seven days, the working ones filled. A press shows what the change would move before anything changes. */
function Weekdays({ calendar, planned, one }: OfWeek) {
  const { c, layout, locale, m, scale } = useLook();
  const { week, weekdays: w } = settingsPageWords(locale);
  const names = partsWords(locale).week;
  const changes = useProjectChanges();
  const [draft, setDraft] = useState<readonly number[]>([]);
  const [room, setRoom] = useState(0);
  const { widths, measure } = useWidths(7);
  const open = one.at === 'week';
  const { stood, saves } = useStood(calendar.workingWeekdays);
  const was = open ? stood : calendar.workingWeekdays;
  const now = open ? draft : was;
  const changed = [0, 1, 2, 3, 4, 5, 6].filter((d) => now.includes(d) !== was.includes(d));
  const only = changed.length === 1 ? changed[0]! : null;
  const as = layout === 'phone' ? 'small' : 'note';
  const fits = !widths || !room || widths.every((width) => width + 4 <= Math.min(DAY, (room - GAP * 6) / 7));
  const press = (d: number) => {
    const next = now.includes(d) ? now.filter((x) => x !== d) : [...now, d].sort((a, b) => a - b);
    setDraft(next);
    if (next.length === was.length && next.every((x) => was.includes(x))) one.leave();
    else if (!open) one.open('week');
  };
  const set = (to: readonly number[]) => () => changes.calendar(({ holidays }) => ({ workingWeekdays: [...to], holidays }));
  return (
    <View>
      <Gauge
        measure={measure}
        of={names.short.map((name) => (
          <Words key={name} as={as} weight="600" piece>
            {name}
          </Words>
        ))}
      />
      <View role="group" aria-label={week.title} onLayout={(e) => setRoom(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', gap: GAP }}>
        {names.long.map((_, d) => {
          const on = now.includes(d);
          return (
            <Target
              key={d}
              to={{ onPress: () => press(d) }}
              {...pressedIn(on)}
              // What is seen comes first in the name, so that saying it finds the button.
              aria-label={`${fits ? `${names.short[d]}${locale === 'ar' ? '،' : ','} ` : ''}${weekdayName(locale, d)}`}
              style={({ hovered }) => ({
                flex: 1,
                maxWidth: DAY,
                height: 48 * Math.max(1, growthOf('note', scale) * 0.9),
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: corners.field,
                backgroundColor: on ? c.ink : hovered ? c.hover : 'transparent',
                ...(on ? OWN_INKS : edge(c.control)),
              })}
            >
              <Words as={as} weight="600" tone={on ? 'paper' : 'mute'} piece>
                {(fits ? names.short : names.letter)[d]}
              </Words>
            </Target>
          );
        })}
      </View>
      {one.said('week')}
      <Unfolds open={open}>
        <Changing
          place="week"
          name={only === null ? interpolate(w.several, { days: weekdaysLine(locale, m, now) }) : interpolate(now.includes(only) ? w.workOn : w.stopOn, { day: weekdayName(locale, only) })}
          note={now.length ? pluralise(locale, w.aWeek, now.length) : undefined}
          trying={now.length ? { calendar: { ...calendar, workingWeekdays: now } } : null}
          planned={planned}
          act={w.act}
          notYet={now.length ? null : w.one}
          onSave={saves(async () => {
            await set(now)();
            one.made('week', w.changed, { undo: set(was), redo: set(now) });
          })}
          onLeave={one.leave}
        />
      </Unfolds>
    </View>
  );
}

const without = (days: readonly string[]) => (now: Days) => ({ ...now, holidays: now.holidays.filter((d) => !days.includes(d)) });
const withThese = (days: readonly string[]) => (now: Days) => ({ ...now, holidays: [...new Set([...now.holidays, ...days])].sort() });

/** One holiday, with the way to take it out. */
function Off({ holiday: { from, to, days }, calendar, planned, canEdit, one }: OfWeek & { holiday: Holiday; canEdit: boolean }) {
  const { locale } = useLook();
  const { week: w, holiday } = settingsPageWords(locale);
  const changes = useProjectChanges();
  const span = formatDateSpan(locale, from, to);
  const place = `out ${from}`;
  const open = one.at === place;
  return (
    <>
      <Held
        value={span}
        note={from === to ? undefined : pluralise(locale, w.days, days.length)}
        end={
          canEdit && !open ? (
            <Act ends onPress={() => one.open(place)} landing={place} said={interpolate(w.removeSaid, { days: span })}>
              {w.remove}
            </Act>
          ) : undefined
        }
      />
      <Unfolds open={open}>
        <Changing
          place={place}
          name={interpolate(holiday.outName, { days: span })}
          trying={{ calendar: without(days)(calendar) }}
          planned={planned}
          act={holiday.outAct}
          onSave={async () => {
            await changes.calendar(without(days));
            one.made('holiday', holiday.out, { undo: () => changes.calendar(withThese(days)), redo: () => changes.calendar(without(days)) });
          }}
          onLeave={one.leave}
        />
      </Unfolds>
    </>
  );
}

/** Where two days are typed beside each other. */
const TWO_DAYS = 440;

function AddHoliday({ calendar: now, planned, one }: OfWeek) {
  const { locale, scale } = useLook();
  const { width } = usePage();
  const { week, start, holiday: w } = settingsPageWords(locale);
  const changes = useProjectChanges();
  const { stood: calendar, saves } = useStood(now);
  const [first, setFirst] = useState('');
  const [last, setLast] = useState('');
  const from = parseDay(first);
  const to = last.trim() ? parseDay(last) : from;
  const problem = from && to ? holidayProblem(from, to, calendar) : null;
  // Only the days the week works are kept: the others are off already.
  const days = from && to && !problem ? daysOff(from, to).filter((d) => calendar.workingWeekdays.includes(new Date(`${d}T00:00:00Z`).getUTCDay()) && !calendar.holidays.includes(d)) : [];
  const beside = width / scale >= TWO_DAYS;
  return (
    <Changing
      place="holiday"
      name={week.add}
      trying={days.length ? { calendar: withThese(days)(calendar) } : null}
      planned={planned}
      act={w.act}
      notYet={days.length ? null : problem ? start.needed : w.needed}
      onSave={saves(async () => {
        await changes.calendar(withThese(days));
        one.made('holiday', w.added, { undo: () => changes.calendar(without(days)), redo: () => changes.calendar(withThese(days)) });
      })}
      onLeave={one.leave}
    >
      <View style={{ flexDirection: beside ? 'row' : 'column', gap: beside ? 16 : 14 }}>
        <View style={beside ? { flex: 1, minWidth: 0 } : null}>
          <DayField label={w.from} value={first} onChange={setFirst} error={problem === 'already' ? w.already : null} />
        </View>
        <View style={beside ? { flex: 1, minWidth: 0 } : null}>
          <DayField label={w.to} value={last} onChange={setLast} help={last.trim() ? undefined : w.toHelp} error={problem === 'order' || problem === 'long' ? w[problem] : null} />
        </View>
      </View>
    </Changing>
  );
}
