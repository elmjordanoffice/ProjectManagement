/** What Knowledge says on its page (docs/knowledge-and-archive.md sections 13 to 15). */
import { formatNumber, interpolate, isolate, pluralise, type Locale } from './format';
import { knowledgePageAr } from './messages/knowledgePageAr';
import { knowledgePageEn } from './messages/knowledgePageEn';
import { isolateName, joinList } from './names';
import { slipDay, type SlipReader } from './slipWords';

export const knowledgePageWords = (locale: Locale): typeof knowledgePageEn => (locale === 'ar' ? knowledgePageAr : knowledgePageEn);

/** A record of the open project that a lesson speaks of. */
export interface TouchedForWords {
  kind: 'risk' | 'dependency';
  owner: string | null;
  dueOn: string | null;
}

/** "Fits a risk that Hana Aziz owns and a dependency with no owner, needed by 15 March". The one that nobody owns is said last, where its day stands at the end. */
export function fitsLine(at: SlipReader, touches: readonly TouchedForWords[]): string {
  const w = knowledgePageWords(at.locale).fits;
  const said = [...touches]
    .sort((a, b) => Number(!a.owner) - Number(!b.owner) || Number(!!a.dueOn) - Number(!!b.dueOn))
    .map((t) => (t.owner ? interpolate(w[t.kind].owned, { name: isolateName(at.locale, t.owner) }) : t.dueOn ? interpolate(w[t.kind].by, { date: slipDay(at, t.dueOn) }) : w[t.kind].open));
  return interpolate(w.line, { records: joinList(at.locale, [...new Set(said)]) });
}

/** Where the lessons that fit come from. `same`: every one of those projects was for this project's client. */
export function lessonsFrom(locale: Locale, projects: readonly string[], same: boolean): string {
  const w = knowledgePageWords(locale);
  return interpolate(same ? w.fromSame : w.from, { project: joinList(locale, projects.map((p) => isolateName(locale, p))) });
}

/** "3 things about hosting", or that there is nothing. */
export function foundAbout(locale: Locale, what: string, n: number): string {
  const w = knowledgePageWords(locale).found;
  return n ? pluralise(locale, w.about, n, { what: isolate(what) }) : interpolate(w.none, { what: isolate(what) });
}

export type LibraryField = keyof (typeof knowledgePageEn)['add']['lacks'];
/** What a new item still waits for. */
export function lacksLine(locale: Locale, fields: readonly LibraryField[]): string {
  const w = knowledgePageWords(locale).add;
  return interpolate(w.needs, { fields: joinList(locale, fields.map((f) => w.lacks[f])) });
}

/** "All 96". */
export const allOf = (locale: Locale, n: number): string => interpolate(knowledgePageWords(locale).library.all, { count: formatNumber(locale, n) });

/** What colleagues asked the reader to check: after its own number, and as a line of its own. `item` is the one asked about longest. */
export function toCheckWords(locale: Locale, n: number, item: string): { waits: string; foot: string } {
  const { waits, foot } = knowledgePageWords(locale).onToday;
  const said = (forms: typeof waits) => pluralise(locale, forms, n, { item: isolateName(locale, item) });
  return { waits: said(waits), foot: said(foot) };
}
