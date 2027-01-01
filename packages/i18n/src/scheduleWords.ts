/**
 * What the Schedule and the pages beside it say of a piece of work: its days, how it stands, what it waits for and what
 * is done with it. The rules are worked out by packages/domain/src/trouble.ts and the plan's own engine; this only says
 * them. In Arabic a task is feminine throughout, a date of the contract and a milestone masculine.
 */
import { chainWords } from './chainWords';
import { dayOffText, workingBy, type OffDay } from './dayOff';
import { deliveredDayText, deliveredText, unlinkedItsWords, type DeliveredForWords } from './finishWords';
import { axisMonth, formatPercent, intlTag, interpolate, isolate, pluralise, type Locale, type Plural } from './format';
import { scheduleAr } from './messages/scheduleAr';
import { scheduleEn } from './messages/scheduleEn';
import { firstName, isolateName, joinList, names as nameList } from './names';
import { howFarText } from './progressWords';
import type { SlipDue } from './slipWords';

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
  /** The year is said only where it isn't this one. */
  const near = (on: string) => (on.slice(0, 4) === today.slice(0, 4) ? 'short' : 'long');
  return {
    ...w,
    comma: chain.comma,
    count,
    day,
    long,
    /**
     * The day something is due, or both while the contract holds two. Where the contract sets it on a day off, the contract's own
     * day, and `whole` with the working day that its work is due by: "15 May (a Saturday, so by 13 May)".
     */
    dueDays: ({ on, or, off }: SlipDue, whole = false) => (!off || or ? chain.due(on, or, true) : whole ? dayOffText(locale, off, { day }) : day(off.on)),
    /** That working day, on a line under the contract's own: "so by 13 May". */
    workingBy: (off: OffDay) => workingBy(locale, off, day),
    /** Of a milestone of the contract, in the place of a day in the plan. */
    unlinked: unlinkedItsWords(locale).title,
    /** A month on an axis, with its year where a name would come again. */
    month: (on: string, year = false) => axisMonth(locale, on, year),
    /** A month over the days of a list. */
    wholeMonth: (on: string) => new Intl.DateTimeFormat(intlTag(locale), { month: 'long', timeZone: 'UTC' }).format(new Date(on)),
    percent: (share: number) => isolate(formatPercent(locale, share / 100)),
    late: chain.workLate,
    /** Past the contract's date, or the two it holds, by so many days: a task's in the feminine, a milestone's in the masculine. */
    past: (days: number, or?: number, milestone = false) => chain.late(days, milestone, or),
    names: (list: readonly string[], short = false) => nameList(locale, short ? list.map(firstName) : list),
    list: (items: readonly string[]) => joinList(locale, items),
    /** How the contract's dates have been kept so far, the missed ones first. Nothing where none of it is known, or a project that is done has nothing to add. */
    keptDates: ({ missed, late, none }: { missed: number; late: number; none: boolean }): SayPart[] => {
      const { contractDates: d } = w;
      if (!missed) return late ? [{ words: count(d.late, late), tone: 'mute' }] : none ? [{ words: d.none, tone: 'mute' }] : [];
      return [{ words: count(d.missed, missed), tone: 'lateInk', weight: '600' }, ...(late ? [{ words: `${chain.comma}${count(d.lateToo, late)}`, tone: 'mute' } as const] : [])];
    },
    /** What keeps it from starting, the one piece by name or how many: after how late it is, or as the whole of what is said. `counted`: a name takes too much room. */
    because: (waits: readonly string[], alone = false, counted = false) => {
      const by = alone ? w.waitsFor : w.because;
      return waits.length === 1 && !counted ? interpolate(by.one, { name: isolateName(locale, waits[0]!) }) : count(by.many, waits.length);
    },
    /** A milestone that was delivered and waits for its party (E168): the whole of it, the day alone, and whom it waits for alone. */
    delivered: (d: DeliveredForWords, party: string | null = null) => deliveredText(locale, d, { party, length: near(d.on) }),
    deliveredOn: (on: string) => deliveredDayText(locale, on, near(on)),
    answerOf: (d: DeliveredForWords, party: string | null = null) =>
      d.to === null ? w.answer.nobody : d.to === 'client' ? w.answer.client : d.to === 'party' && party ? interpolate(w.answer.party, { party: isolateName(locale, party) }) : w.answer.acceptance,
    /** How much of it is done. `after`: other words stand before it on its line. */
    share: (percent: number, after = false) => howFarText(locale, w.done, percent, after),
    phase: (done: number, all: number) => (done === all ? w.phaseDone : done ? interpolate(w.phaseOf, { done, all }) : ''),
    between: (from: string, to: string) => (from === to ? day(from) : interpolate(w.span, { from: day(from), to: day(to) })),
    fill: (text: string, params: Record<string, string | number>) => interpolate(text, params),
    named: (text: string, name: string) => interpolate(text, { name: isolateName(locale, name) }),
  };
}

export type ScheduleWords = ReturnType<typeof scheduleWords>;
