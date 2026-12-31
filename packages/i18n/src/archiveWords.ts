/**
 * The archive's words (docs/knowledge-and-archive.md sections 3.2, 6, 9, 10 and 12), composed from what
 * packages/domain and the server computed; nothing here computes a figure. A count that can be nought
 * has a sentence of its own, and a name keeps its own direction in an Arabic line.
 */
import { formatDate, formatNumber, interpolate, isolate, pluralise, type Locale } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';

const words = (locale: Locale) => (locale === 'ar' ? ar : en).archive;
const own = (locale: Locale, text: string) => (locale === 'ar' ? isolate(text) : text);
const longDate = (locale: Locale, date: string) => formatDate(locale, date, 'long');

export type ArchivePhrase = keyof ReturnType<typeof words>['phrases'];

/** A counted phrase: files, versions, tags, gaps, lessons, years, projects, documents. */
export function archivePhrase(locale: Locale, kind: ArchivePhrase, n: number): string {
  return pluralise(locale, words(locale).phrases[kind], n);
}

export type ArchiveCheckKey = keyof ReturnType<typeof words>['check']['words'];

/** One check's line: what it found, or that it is in place, or, for a check of every record of a kind while there is none, that there is none. */
export function archiveCheckLine(locale: Locale, l: { check: ArchiveCheckKey; state: 'in_place' | 'nothing' | 'gap' | 'answered'; items: { label: string }[] }): string {
  const w = words(locale).check;
  if (l.state === 'in_place') return w.inPlace[l.check];
  if (l.state === 'nothing') return w.nothing[l.check as keyof typeof w.nothing];
  return gapLine(locale, l.check, l.items);
}

/** A gap: the record it names where it is the only one, or how many it found. */
function gapLine(locale: Locale, check: ArchiveCheckKey, items: { label: string }[]): string {
  const { words: w, several } = words(locale).check;
  const first = items[0]?.label ?? '';
  if (items.length > 1 && check in several) return pluralise(locale, several[check as keyof typeof several], items.length);
  switch (check) {
    case 'plan_not_approved':
      return interpolate(w.plan_not_approved, { plan: own(locale, first) });
    case 'acceptance_missing':
      return interpolate(w.acceptance_missing, { milestone: own(locale, first) });
    case 'final_payment_unclaimed':
      return interpolate(w.final_payment_unclaimed, { instalment: own(locale, first) });
    case 'signed_copy_missing':
      return interpolate(w.signed_copy_missing, { document: own(locale, first) });
    case 'outgoing_unsent':
    case 'lessons_unconfirmed':
    case 'drafts_left':
    case 'items_open':
      return pluralise(locale, w[check], items.length);
    default:
      return w[check];
  }
}

/**
 * The banner every space of an archived project carries (section 10.2): "Read-only." first, which the
 * banner sets in bold, then when and by whom. Its benefits' values are still recorded, so their pages say that instead.
 */
export function archivedBanner(locale: Locale, a: { on: string; by: string | null }, inBenefits = false): { readOnly: string; rest: string } {
  const w = words(locale).archiving;
  if (inBenefits) return { readOnly: w.bannerArchived, rest: w.bannerBenefits };
  return { readOnly: w.bannerReadOnly, rest: a.by ? interpolate(w.banner, { date: longDate(locale, a.on), name: own(locale, a.by) }) : interpolate(w.bannerAlone, { date: longDate(locale, a.on) }) };
}

/** "Archived on 3 March by Layla", or without the person once the organisation no longer knows them. */
export function archivedOnLine(locale: Locale, a: { on: string; by: string | null }): string {
  const w = words(locale).retention;
  const date = longDate(locale, a.on);
  return a.by ? interpolate(w.archivedOn, { date, name: own(locale, a.by) }) : interpolate(w.archivedAlone, { date });
}

/** What a deleted project was, when it went and who asked, where the organisation still knows them. */
export function tombstoneLine(locale: Locale, t: { name: string; code: string; deletedOn: string; by: string | null; files: number; records: number }): string {
  const w = words(locale).retention;
  const of = {
    name: own(locale, t.name),
    code: own(locale, t.code),
    date: longDate(locale, t.deletedOn),
    files: archivePhrase(locale, 'files', t.files),
    records: pluralise(locale, w.recordsCount, t.records),
  };
  return t.by ? interpolate(w.tombstone, { ...of, by: own(locale, t.by) }) : interpolate(w.tombstoneAlone, of);
}

/** How long the organisation keeps an archived project, as its setting says: a period, or until an owner deletes it. */
export function keepingLine(locale: Locale, years: number | null): string {
  const w = words(locale).retention;
  return years === null ? w.keptUntilOwner : interpolate(w.keptFor, { period: archivePhrase(locale, 'years', years) });
}

/** A file's size in KB or MB. */
export function fileSize(locale: Locale, bytes: number): string {
  const w = words(locale);
  if (bytes < 1024 * 1024) return interpolate(w.sizeKb, { size: formatNumber(locale, Math.max(1, Math.round(bytes / 1024))) });
  return interpolate(w.sizeMb, { size: formatNumber(locale, Math.round((bytes / (1024 * 1024)) * 10) / 10) });
}
