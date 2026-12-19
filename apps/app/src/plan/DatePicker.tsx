/**
 * Choosing a date without typing it (UX-54): a month calendar with Today, Tomorrow, the start of next
 * week and a week later beside it. Days off are lighter, days that already hold something (a meeting
 * brief) carry a dot, and a date change that moves other work says what it would move before it is
 * saved. On a touch screen a date field opens the calendar; elsewhere it can still be typed.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { formatDate, interpolate, intlTag } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Button, IconButton, Icon, Press, Sheet, Text, TextField, type PressRef } from '../ui';
import { CalendarBlankIcon, CaretLeftIcon, CaretRightIcon } from '../ui/icons';
import { addMonths, monthOf, monthWeeks, moveDay, quickDays, weekdayOrder } from './dates';
import { day, parseDay } from './format';

export interface PickerDays {
  /** The project's today. */
  today: string;
  /** The first day of the working week: 0 for Sunday, 1 for Monday. */
  weekStart: number;
  /** Whether a day is a working day; days off are drawn lighter. */
  workday?: (iso: string) => boolean;
  /** Days that already hold something, with what to say about them ("Has a meeting brief"). */
  marked?: { days: ReadonlySet<string>; label: string };
}

function weekdayName(locale: 'en' | 'ar', weekday: number, style: 'long' | 'narrow'): string {
  // 2027-03-07 is a Sunday: adding the weekday's number gives a date on that weekday.
  return new Intl.DateTimeFormat(intlTag(locale), { weekday: style, timeZone: 'UTC' }).format(new Date(Date.UTC(2027, 2, 7 + weekday)));
}

function monthTitle(locale: 'en' | 'ar', month: string): string {
  return new Intl.DateTimeFormat(intlTag(locale), { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${month}T00:00:00Z`));
}

/**
 * The calendar in a sheet. Picking a day only marks it; the confirm button saves it, so the line
 * that says what the change would do (`effect`) is read first.
 */
export function DatePickerSheet({
  open,
  onClose,
  title,
  value,
  days,
  confirmLabel,
  onPick,
  effect,
  problem,
  onClear,
  clearLabel,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  value: string | null;
  days: PickerDays;
  confirmLabel: string;
  onPick: (iso: string) => void;
  /** What saving this day would change, or null when it changes nothing worth saying. */
  effect?: (iso: string) => string | null;
  /** Why this day cannot be chosen, such as a finish before the start; it then cannot be saved. */
  problem?: (iso: string) => string | null;
  /** For a date that may be left empty, such as a deadline. */
  onClear?: () => void;
  clearLabel?: string;
}) {
  const t = useTheme();
  const p = t.m.datePicker;
  const [chosen, setChosen] = useState<string | null>(value);
  const [month, setMonth] = useState(monthOf(value ?? days.today));
  const [focusDay, setFocusDay] = useState<string | null>(null);
  const refs = useRef(new Map<string, PressRef | null>());

  useEffect(() => {
    if (!open) return;
    setChosen(value);
    setMonth(monthOf(value ?? days.today));
  }, [open, value, days.today]);

  // After an arrow key, focus follows the day it moved to, once that day is drawn.
  useEffect(() => {
    if (!focusDay) return;
    refs.current.get(focusDay)?.focus();
    setFocusDay(null);
  }, [focusDay, month]);

  const pick = (iso: string) => {
    setChosen(iso);
    setMonth(monthOf(iso));
  };
  const quick = quickDays(days.today, days.weekStart, chosen);
  const quickChoices = [
    { iso: quick.today, label: p.today },
    { iso: quick.tomorrow, label: p.tomorrow },
    { iso: quick.nextWeek, label: interpolate(p.nextWeekday, { day: weekdayName(t.locale, days.weekStart, 'long') }) },
    { iso: quick.weekLater, label: p.weekLater },
  ];
  const weeks = monthWeeks(month, days.weekStart);
  const tabbable = chosen && monthOf(chosen) === month ? chosen : monthOf(days.today) === month ? days.today : month;
  const wrong = chosen ? (problem?.(chosen) ?? null) : null;
  const said = chosen && !wrong ? effect?.(chosen) : null;
  const cell = t.touch ? 44 : 36;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      width={400}
      footer={
        <>
          {onClear ? <Button label={clearLabel ?? p.clear} variant="quiet" onPress={onClear} block={t.layout === 'phone'} /> : null}
          <Button label={t.m.common.cancel} onPress={onClose} block={t.layout === 'phone'} />
          <Button label={confirmLabel} variant="primary" disabled={!chosen || !!wrong} onPress={() => chosen && !wrong && onPick(chosen)} block={t.layout === 'phone'} />
        </>
      }
    >
      <View role="group" aria-label={p.quick} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
        {quickChoices.map((q) => (
          <Button
            key={q.label}
            label={q.label}
            aria-label={`${q.label}, ${formatDate(t.locale, `${q.iso}T00:00:00Z`, 'full')}`}
            size="small"
            variant={chosen === q.iso ? 'primary' : 'secondary'}
            onPress={() => pick(q.iso)}
          />
        ))}
      </View>
      <View style={{ gap: space[2], alignSelf: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
          <IconButton icon={CaretLeftIcon} directional label={p.previousMonth} onPress={() => setMonth(addMonths(month, -1))} />
          <Text variant="headline" style={{ flex: 1, textAlign: 'center' }} aria-live="polite">
            {monthTitle(t.locale, month)}
          </Text>
          <IconButton icon={CaretRightIcon} directional label={p.nextMonth} onPress={() => setMonth(addMonths(month, 1))} />
        </View>
        <View aria-hidden style={{ flexDirection: 'row' }}>
          {weekdayOrder(days.weekStart).map((w) => (
            <Text key={w} variant="caption" tone="muted" style={{ width: cell, textAlign: 'center' }}>
              {weekdayName(t.locale, w, 'narrow')}
            </Text>
          ))}
        </View>
        <View role="group" aria-label={monthTitle(t.locale, month)}>
          {weeks.map((week, i) => (
            <View key={i} style={{ flexDirection: 'row' }}>
              {week.map((iso, j) =>
                iso ? (
                  <Day
                    key={iso}
                    ref={(el) => {
                      refs.current.set(iso, el);
                    }}
                    iso={iso}
                    size={cell}
                    chosen={chosen === iso}
                    today={days.today === iso}
                    off={days.workday ? !days.workday(iso) : false}
                    mark={days.marked?.days.has(iso) ? days.marked.label : null}
                    tabbable={tabbable === iso}
                    onPress={() => pick(iso)}
                    onMove={(key) => {
                      const next = moveDay(iso, key, t.isRTL);
                      if (!next) return false;
                      pick(next);
                      setFocusDay(next);
                      return true;
                    }}
                  />
                ) : (
                  <View key={`gap${j}`} style={{ width: cell, height: cell }} />
                ),
              )}
            </View>
          ))}
        </View>
      </View>
      <View role="status" aria-live="polite" style={{ gap: space[1] }}>
        {chosen ? (
          <Text variant="body" weight="600">
            {formatDate(t.locale, `${chosen}T00:00:00Z`, 'full')}
          </Text>
        ) : null}
        {wrong ? (
          <Text variant="footnote" tone="danger">
            {wrong}
          </Text>
        ) : said ? (
          <Text variant="footnote" tone="muted" testID="date-effect">
            {said}
          </Text>
        ) : null}
      </View>
    </Sheet>
  );
}

function Day({
  ref,
  iso,
  size,
  chosen,
  today,
  off,
  mark,
  tabbable,
  onPress,
  onMove,
}: {
  ref: (el: PressRef | null) => void;
  iso: string;
  size: number;
  chosen: boolean;
  today: boolean;
  off: boolean;
  mark: string | null;
  tabbable: boolean;
  onPress: () => void;
  onMove: (key: string) => boolean;
}) {
  const t = useTheme();
  const p = t.m.datePicker;
  const name = [formatDate(t.locale, `${iso}T00:00:00Z`, 'full'), today ? p.isToday : null, off ? p.dayOff : null, mark].filter(Boolean).join(', ');
  return (
    <Press
      ref={ref}
      role="button"
      aria-label={name}
      aria-pressed={chosen}
      aria-current={today ? 'date' : undefined}
      tabIndex={tabbable ? 0 : -1}
      onPress={onPress}
      onKeyDown={(e: { nativeEvent: { key: string }; preventDefault?: () => void }) => {
        if (onMove(e.nativeEvent.key)) e.preventDefault?.();
      }}
      style={({ hovered }) => ({
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: chosen ? t.c.button : hovered ? t.c.fill : 'transparent',
        borderWidth: today && !chosen ? 1 : 0,
        borderColor: t.c.ink,
      })}
    >
      <Text variant="footnote" weight={chosen || today ? '600' : '400'} tabular tone={chosen ? 'onButton' : off ? 'muted' : 'primary'}>
        {String(Number(iso.slice(8)))}
      </Text>
      {mark ? <View aria-hidden style={{ position: 'absolute', bottom: size > 40 ? 6 : 3, width: 4, height: 4, borderRadius: 2, backgroundColor: chosen ? t.c.onButton : t.c.link }} /> : null}
    </Press>
  );
}

/**
 * A date in a form. On a touch screen it is a button that opens the calendar, so no keyboard comes
 * up; elsewhere it is a text field ("15 Mar 2027" or "2027-03-15") with the calendar beside it.
 */
export function DateField({
  label,
  value,
  onChange,
  days,
  help,
  error,
  placeholder,
  effect,
}: {
  label: string;
  value: string | null;
  onChange: (iso: string | null) => void;
  days: PickerDays;
  help?: ReactNode;
  error?: string | null;
  placeholder?: string;
  effect?: (iso: string) => string | null;
}) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const picker = (
    <DatePickerSheet
      open={open}
      onClose={() => setOpen(false)}
      title={label}
      value={value}
      days={days}
      effect={effect}
      confirmLabel={t.m.datePicker.choose}
      onPick={(iso) => {
        setOpen(false);
        onChange(iso);
      }}
    />
  );
  if (t.touch) {
    return (
      <>
        <DateButton label={label} value={value} placeholder={placeholder} help={help} error={error} onPress={() => setOpen(true)} />
        {picker}
      </>
    );
  }
  return (
    <>
      <TypedDate label={label} value={value} onChange={onChange} help={help} error={error} placeholder={placeholder} onCalendar={() => setOpen(true)} />
      {picker}
    </>
  );
}

/** The calendar button that sits at the end of a typed date field. */
export function CalendarButton({ label, onPress }: { label: string; onPress: () => void }) {
  const t = useTheme();
  return <IconButton icon={CalendarBlankIcon} label={interpolate(t.m.datePicker.openFor, { label })} onPress={onPress} size={32} />;
}

function TypedDate({
  label,
  value,
  onChange,
  help,
  error,
  placeholder,
  onCalendar,
}: {
  label: string;
  value: string | null;
  onChange: (iso: string | null) => void;
  help?: ReactNode;
  error?: string | null;
  placeholder?: string;
  onCalendar: () => void;
}) {
  const t = useTheme();
  const shown = value ? day(t.locale, value) : '';
  const [text, setText] = useState(shown);
  const [bad, setBad] = useState(false);
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setText(shown);
  }, [shown]);
  const commit = () => {
    if (!text.trim()) {
      setBad(false);
      onChange(null);
      return;
    }
    const iso = parseDay(text);
    setBad(!iso);
    if (iso) {
      onChange(iso);
      setText(day(t.locale, iso));
    }
  };
  return (
    <TextField
      label={label}
      value={text}
      onChangeText={setText}
      placeholder={placeholder}
      help={help}
      error={bad ? t.m.plan.errors.badDate : error}
      onFocus={() => {
        focused.current = true;
      }}
      onBlur={() => {
        focused.current = false;
        commit();
      }}
      onSubmitEditing={commit}
      trailing={<CalendarButton label={label} onPress={onCalendar} />}
    />
  );
}

/** A date field drawn as a button: the label above, the date (or what to choose) inside, the calendar icon at the end. */
export function DateButton({
  label,
  value,
  placeholder,
  help,
  error,
  disabled,
  onPress,
  after,
}: {
  label: string;
  value: string | null;
  placeholder?: string;
  help?: ReactNode;
  error?: string | null;
  disabled?: boolean;
  onPress: () => void;
  /** Shown under the field, such as what the change would do. */
  after?: ReactNode;
}) {
  const t = useTheme();
  const shown = value ? day(t.locale, value) : (placeholder ?? t.m.datePicker.none);
  return (
    <View style={{ gap: 6, alignSelf: 'stretch' }}>
      <Text variant="footnote" weight="600">
        {label}
      </Text>
      <Press
        role="button"
        aria-label={`${label}: ${shown}`}
        aria-haspopup="dialog"
        disabled={disabled}
        onPress={onPress}
        style={({ hovered }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: space[2],
          minHeight: t.touch ? 44 : 36,
          paddingHorizontal: space[3],
          borderRadius: radius.s,
          borderWidth: 1,
          borderColor: error ? t.c.redInk : t.c.controlLine,
          backgroundColor: disabled ? t.c.surface : hovered ? t.c.surface : t.c.raised,
        })}
      >
        <Text variant="body" tabular tone={value ? 'primary' : 'muted'} style={{ flex: 1 }}>
          {shown}
        </Text>
        {disabled ? null : <Icon icon={CalendarBlankIcon} size={18} color={t.c.inkMuted} />}
      </Press>
      {error ? (
        <Text variant="footnote" tone="danger" role="alert">
          {error}
        </Text>
      ) : help ? (
        <Text variant="footnote" tone="muted">
          {help}
        </Text>
      ) : null}
      {after}
    </View>
  );
}

/** The first day of the week for a project's working days: Sunday when Sunday is worked, otherwise Monday. */
export function weekStartOf(workingWeekdays: readonly number[]): number {
  return workingWeekdays.includes(0) ? 0 : 1;
}
