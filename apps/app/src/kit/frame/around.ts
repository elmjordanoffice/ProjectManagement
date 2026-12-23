import { frameWords, goLiveDays, interpolate, isolate, pluralise, slipText, type Locale, type Messages } from '@almodeer/i18n';
import type { GoLiveProps } from '../../drawings/slip/contract';
import type { Around } from './contract';

/** A project's dates in words, each with what it rests on. */
export const goLiveTexts = (locale: Locale, { today, due, lands, metOn }: GoLiveProps): string[] => goLiveDays({ locale, today }, due, lands, metOn).map(slipText);

/** The name at the head of the frame, and whether a person typed it. */
export function headOf(around: Around, m: Messages): { words: string; record: boolean } {
  return around.kind === 'projects' ? { words: m.ask.scopes.all, record: false } : { words: around.name, record: true };
}

/** What a screen reader hears of the button at the head of the frame, dates and all, since its drawing is a picture. */
export function headSaid(around: Around, locale: Locale, m: Messages, withDates: boolean): string {
  const { words } = headOf(around, m);
  const count = around.kind === 'projects' ? around.count : around.kind === 'organisation' ? around.count : null;
  const dates = around.kind === 'project' && around.goLive && withDates ? goLiveTexts(locale, around.goLive) : [];
  const open = around.kind === 'projects' && around.open ? [interpolate(frameWords(locale).isOpen, { name: isolate(around.open) })] : [];
  return [words, ...dates, ...(count === null ? [] : [pluralise(locale, frameWords(locale).projects, count)]), ...open].join(locale === 'ar' ? '، ' : ', ');
}
