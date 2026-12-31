/**
 * A contract date on a day off is said with the working day its work is due by: "15 May (a Saturday, so by 13 May)". This is
 * the one place that words it. A page takes `slipDue` with the day's `off`, or its two parts where the second stands apart,
 * and a file or a sentence for one takes `contractDateText`.
 */
import { bothDays } from './bothDays';
import { formatDate, interpolate, intlTag, type Locale } from './format';

/** As the domain gives it: the contract's day, the last working day before it, and whether it is a holiday and not a weekend. */
export interface OffDay {
  on: string;
  by: string;
  holiday: boolean;
}

const WORDS = {
  en: { by: 'so by {by}', weekend: 'a {weekday}, {so}', holiday: 'a holiday, {so}', whole: '{on} ({so})', cited: '{on} ({so}; {source})', inside: '{on}, {so}' },
  ar: { by: 'أي بحلول {by}', weekend: 'يوم {weekday}، {so}', holiday: 'يوم عطلة، {so}', whole: '{on} ({so})', cited: '{on} ({so}؛ {source})', inside: '{on}، {so}' },
} as const;

const weekdayOf = (locale: Locale, on: string): string => new Intl.DateTimeFormat(intlTag(locale), { weekday: 'long', timeZone: 'UTC' }).format(new Date(`${on}T00:00:00Z`));

/** The working day alone, for a line under the contract's day in a column: "so by 13 May". `day` writes it. */
export const workingBy = (locale: Locale, off: OffDay, day: (on: string) => string): string => interpolate(WORDS[locale].by, { by: day(off.by) });

/** What follows the contract's day: "a Saturday, so by 13 May". */
export const soBy = (locale: Locale, off: OffDay, day: (on: string) => string): string =>
  interpolate(WORDS[locale][off.holiday ? 'holiday' : 'weekend'], { weekday: weekdayOf(locale, off.on), so: workingBy(locale, off, day) });

/** Both: "15 May (a Saturday, so by 13 May)", and with where the contract gives it: "15 May (a Saturday, so by 13 May; Annex B, B.5)". */
export function dayOffText(locale: Locale, off: OffDay, { day, near = day, source }: { day: (on: string) => string; /** The second of them, without the year they share. */ near?: (on: string) => string; source?: string | null }): string {
  const w = WORDS[locale];
  const parts = { on: day(off.on), so: soBy(locale, off, off.on.slice(0, 4) === off.by.slice(0, 4) ? near : day) };
  return source ? interpolate(w.cited, { ...parts, source }) : interpolate(w.whole, parts);
}

/** The same with its year, which is said once: "15 May 2027 (a Saturday, so by 13 May)". */
export const dayOffInFull = (locale: Locale, off: OffDay, source?: string | null): string => dayOffText(locale, off, { day: (on) => formatDate(locale, on, 'long'), near: (on) => formatDate(locale, on, 'dayMonth'), source });

/** The day something is due, as the records hold it: with the contract's second day while neither is settled, or its own day where that is a day off. */
export interface DueDay {
  on: string;
  or?: string | null;
  off?: OffDay | null;
}

/** The day to say, or to draw, where one day stands alone: the contract's own. */
export const ownDay = ({ on, off }: Pick<DueDay, 'on' | 'off'>): string => off?.on ?? on;

/** The day something is due, inside a sentence: "15 or 22 June" while the contract gives two, "15 May (a Saturday, so by 13 May)" on a day off. */
export const dueDays = (locale: Locale, { on, or, off }: DueDay, day: (on: string) => string): string => (off && !or ? dayOffText(locale, off, { day }) : bothDays(locale, on, or, { day }));

/** The same where it stands in brackets already: "(due 15 May, a Saturday, so by 13 May)". */
export const dueInside = (locale: Locale, of: DueDay, day: (on: string) => string): string =>
  of.off && !of.or ? interpolate(WORDS[locale].inside, { on: day(of.off.on), so: soBy(locale, of.off, day) }) : dueDays(locale, of, day);
