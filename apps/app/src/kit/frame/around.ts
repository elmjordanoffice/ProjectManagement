import { dateBasis, frameWords, pluralise, type Locale, type Messages } from '@almodeer/i18n';
import { headingOf } from '@almodeer/charts';
import type { GoLiveProps } from '../../drawings/slip/contract';
import type { Around } from './contract';

/** The name at the head of the frame, and whether a person typed it. */
export function headOf(around: Around, m: Messages): { words: string; record: boolean } {
  return around.kind === 'projects' ? { words: m.ask.scopes.all, record: false } : { words: around.name, record: true };
}

/** A project's two dates, each with what it rests on, in the order their marks stand on its line. */
export function datesOf(locale: Locale, dates: GoLiveProps): { basis: 'contract' | 'pace' | 'plan' | 'live'; words: string; late: boolean }[] {
  if (dates.metOn) return [{ basis: 'live', words: dateBasis(locale, 'live', dates.metOn), late: false }];
  const contract = { basis: 'contract' as const, words: dateBasis(locale, 'contract', dates.due.on, dates.due.or), late: false };
  const going = headingOf({ ...dates, due: dates.due });
  if (!going) return [contract];
  const landing = { basis: going.basis, words: dateBasis(locale, going.basis, going.on), late: going.late };
  return going.late ? [contract, landing] : [landing, contract];
}

/** What a screen reader hears of the button at the head of the frame, dates and all, since its drawing is a picture. */
export function headSaid(around: Around, locale: Locale, m: Messages, withDates: boolean): string {
  const { words } = headOf(around, m);
  const count = around.kind === 'projects' ? around.count : around.kind === 'organisation' ? around.count : null;
  const dates = around.kind === 'project' && around.goLive && withDates ? datesOf(locale, around.goLive).map((d) => d.words) : [];
  return [words, ...dates, ...(count === null ? [] : [pluralise(locale, frameWords(locale).projects, count)])].join(locale === 'ar' ? '، ' : ', ');
}
