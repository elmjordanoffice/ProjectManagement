import { calendarDaysBetween } from '@almodeer/domain';
import { newProjectPageWords, pluralise } from '@almodeer/i18n';
import { useLook } from '../kit';

/** How long a project runs, from its first day to its last with both of them: in days for less than two weeks, in weeks from there. */
export function useHowLong(): (start: string, finish: string) => string {
  const { locale } = useLook();
  const w = newProjectPageWords(locale);
  return (start, finish) => {
    const days = calendarDaysBetween(start, finish) + 1;
    return days < 14 ? pluralise(locale, w.days, days) : pluralise(locale, w.weeks, Math.round(days / 7));
  };
}
