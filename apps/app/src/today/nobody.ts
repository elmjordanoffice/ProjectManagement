import type { WorkWithNobody } from '@almodeer/domain';
import { scheduleWords, type DayWords, type Locale } from '@almodeer/i18n';

/** As many of them as a page names, the longest late first. The sentence over them says how many there are. */
export const NAMED = 3;

/** How a piece of work that nobody has stands, in the Schedule's words. */
export function howItStands({ start, begun, waits, daysLate }: WorkWithNobody, { locale, say, today }: { locale: Locale; say: DayWords; today: string }): { words: string; late: boolean } {
  const w = scheduleWords(locale, today);
  if (daysLate > 0) return { words: say.late(daysLate, false), late: true };
  const words = begun ? w.state.progress : waits ? w.state.waiting : start < today ? w.fill(w.shouldHave, { date: w.day(start) }) : w.startsToday;
  return { words, late: false };
}
