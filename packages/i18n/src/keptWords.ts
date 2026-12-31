import { formatNumber, interpolate, pluralise, type Locale } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';

/** How much of what Deputy drafted passed code's checks, one wording for every page: "Kept 4, dropped 1", and "Kept 4" when nothing was dropped. */
export function keptDroppedText(locale: Locale, kept: number, dropped: number): string {
  const w = (locale === 'ar' ? ar : en).common;
  return dropped > 0 ? interpolate(w.keptDropped, { kept: formatNumber(locale, kept), dropped: formatNumber(locale, dropped) }) : interpolate(w.kept, { kept: formatNumber(locale, kept) });
}

/** The same in a sentence, where nothing beside it says what was kept: "All 7 lines kept", "7 of its 8 lines kept". */
export function keptOf(locale: Locale, kept: number, dropped: number): string {
  const w = (locale === 'ar' ? ar : en).deputyLog.kept;
  const total = kept + dropped;
  if (kept === 0) return pluralise(locale, w.none, total);
  return dropped === 0 ? pluralise(locale, w.all, kept) : pluralise(locale, w.some, kept, { total: formatNumber(locale, total) });
}
