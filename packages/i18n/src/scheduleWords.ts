/**
 * What the Schedule and the pages beside it say of a piece of work: its days, how it stands, what it waits for and what
 * is done with it. The rules are worked out by packages/domain/src/trouble.ts and the plan's own engine; this only says
 * them. In Arabic a task is feminine throughout, a date of the contract and a milestone masculine.
 */
import { chainWords } from './chainWords';
import { formatDate, formatPercent, intlTag, interpolate, isolate, pluralise, type Locale, type Plural } from './format';
import { scheduleAr } from './messages/scheduleAr';
import { scheduleEn } from './messages/scheduleEn';
import { isolateName, joinList, names as nameList } from './names';
import { slipLateness } from './slipWords';

const words = (locale: Locale): typeof scheduleEn => (locale === 'ar' ? scheduleAr : scheduleEn);

/** A part of what a row says. A state is in ink or in its own colour, the rest is quiet. */
export interface SayPart {
  words: string;
  tone: 'ink' | 'mute' | 'lateInk';
  weight?: '500' | '600';
}

export function scheduleWords(locale: Locale, today: string) {
  const w = words(locale);
  const chain = chainWords(locale, today);
  const count = (message: Plural, n: number, params?: Record<string, string | number>) => pluralise(locale, message, n, params);
  const day = (on: string) => chain.date(on, true);
  const long = (on: string) => chain.date(on);
  const due = (dates: readonly string[]) => chain.due(dates[0]!, dates[1], true);
  return {
    ...w,
    comma: chain.comma,
    count,
    day,
    long,
    dueDays: due,
    /** A month on an axis, or over the days of a list. */
    month: (on: string, whole = false) => (whole ? new Intl.DateTimeFormat(intlTag(locale), { month: 'long', timeZone: 'UTC' }).format(new Date(on)) : formatDate(locale, on, 'month')),
    percent: (share: number) => isolate(formatPercent(locale, share / 100)),
    late: chain.workLate,
    /** Past the contract's date, or the two it holds, by so many days: a task's in the feminine, a milestone's in the masculine. */
    past: (days: number, or?: number, milestone = false) => (or !== undefined && or !== days ? slipLateness(locale, days, or) : milestone ? slipLateness(locale, days) : chain.workLate(days)),
    names: (list: readonly string[], short = false) => nameList(locale, short ? list.map((name) => name.trim().split(/\s+/)[0]!) : list),
    list: (items: readonly string[]) => joinList(locale, items),
    /** What keeps it from starting, the one piece by name or how many: after how late it is, or as the whole of what is said. */
    because: (waits: readonly string[], alone = false) => {
      const by = alone ? w.waitsFor : w.because;
      return waits.length === 1 ? interpolate(by.one, { name: isolateName(locale, waits[0]!) }) : count(by.many, waits.length);
    },
    share: (percent: number) => interpolate(w.done, { percent: isolate(formatPercent(locale, percent / 100)) }),
    phase: (done: number, all: number) => (done === all ? w.phaseDone : done ? interpolate(w.phaseOf, { done, all }) : ''),
    between: (from: string, to: string) => (from === to ? day(from) : interpolate(w.span, { from: day(from), to: day(to) })),
    fill: (text: string, params: Record<string, string | number>) => interpolate(text, params),
    named: (text: string, name: string) => interpolate(text, { name: isolateName(locale, name) }),
  };
}

export type ScheduleWords = ReturnType<typeof scheduleWords>;
