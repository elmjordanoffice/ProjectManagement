/** What stands round the sheet of a report that is approved, given and read (docs/design-system.md section 15). */
import { interpolate, type Locale } from './format';
import { reportPaperAr } from './messages/reportPaperAr';
import { reportPaperEn } from './messages/reportPaperEn';
import { personName } from './names';

export const reportPaperWords = (locale: Locale): typeof reportPaperEn => (locale === 'ar' ? reportPaperAr : reportPaperEn);

/** "Changed by hand by Hana Aziz.", or without the person once the organisation no longer knows them. */
export function changedByHand(locale: Locale, by: string | null): string {
  const w = reportPaperWords(locale).figure;
  return by ? interpolate(w.by, { name: personName(locale, by) }) : w.byHand;
}

/** What a figure that was changed by hand says beside its part: the value, whose it is, and what the records say. */
export function typedFigure(locale: Locale, { value, by, counted }: { value: string; by: string | null; counted: string }): string {
  const w = reportPaperWords(locale).note;
  return by ? interpolate(w.typed, { value, name: personName(locale, by), counted }) : interpolate(w.typedAlone, { value, counted });
}
