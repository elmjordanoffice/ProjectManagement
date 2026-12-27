/**
 * The sentences of Ask that put more than one count together (docs/knowledge-and-archive.md section
 * 18.3): "Kept 1, dropped 1", «أُبقيت جملة واحدة وحُذفت جملة واحدة»; and the line under a quote. Code gives the counts.
 */
import { interpolate, isolate, pluralise, textDirection, type Locale } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';

const words = (locale: Locale) => (locale === 'ar' ? ar : en).ask;

/** The sentences kept and dropped, said only when one was dropped. */
export function askKeptDropped(locale: Locale, kept: number, dropped: number): string | null {
  if (dropped === 0) return null;
  const w = words(locale);
  return interpolate(w.keptDropped, { kept: pluralise(locale, w.kept, kept), dropped: pluralise(locale, w.dropped, dropped) });
}

/**
 * Where a quote is from. In one line: what it is, its name, its day, its project and whether that is archived. A name in the
 * other script would turn that line round, so it comes on a line of its own: «درس · 23 نوفمبر», then the lesson's name.
 */
export function askSource(locale: Locale, { kind, name, day, project, archived }: { kind: string; name: string; day: string | null; project: string | null; archived: string | null }): { where: string; names: string[] } {
  const own = locale === 'ar' ? 'rtl' : 'ltr';
  const other = (part: string | null): part is string => !!part && textDirection(part, own) !== own;
  const line = [kind, other(name) ? null : name, day, other(project) ? null : project, archived].filter((part): part is string => !!part);
  return { where: line.map((part) => (locale === 'ar' ? isolate(part) : part)).join(' · '), names: [name, project].filter(other) };
}
