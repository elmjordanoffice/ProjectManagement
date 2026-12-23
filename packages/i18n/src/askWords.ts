/**
 * The sentences of Ask that put more than one count together (docs/knowledge-and-archive.md section
 * 18.3): "Kept 1, dropped 1", «أُبقيت جملة واحدة وحُذفت جملة واحدة». Code gives the counts.
 */
import { interpolate, pluralise, type Locale } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';

const words = (locale: Locale) => (locale === 'ar' ? ar : en).ask;

/** The sentences kept and dropped, said only when one was dropped. */
export function askKeptDropped(locale: Locale, kept: number, dropped: number): string | null {
  if (dropped === 0) return null;
  const w = words(locale);
  return interpolate(w.keptDropped, { kept: pluralise(locale, w.kept, kept), dropped: pluralise(locale, w.dropped, dropped) });
}
