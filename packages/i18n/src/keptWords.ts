import { formatNumber, interpolate, type Locale } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';

/** How much of what Deputy drafted passed code's checks, one wording for every page: "Kept 4, dropped 1", and "Kept 4" when nothing was dropped. */
export function keptDroppedText(locale: Locale, kept: number, dropped: number): string {
  const w = (locale === 'ar' ? ar : en).common;
  return dropped > 0 ? interpolate(w.keptDropped, { kept: formatNumber(locale, kept), dropped: formatNumber(locale, dropped) }) : interpolate(w.kept, { kept: formatNumber(locale, kept) });
}
