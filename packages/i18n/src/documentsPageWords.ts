/**
 * What the Documents page says of a project's files (docs/ui/pages/paper.md section 8). What each file is, its state and
 * its day come from the server's own index; this only words them, and says one state in one way.
 */
import { budgetMonth } from './budgetPageWords';
import { clauseLabel } from './clauseLabel';
import { contractPaperWords } from './contractPaperWords';
import { formatDate, interpolate, isolate, LOCALES, pluralise, type Locale } from './format';
import { inHeadline } from './headlines';
import { documentsPageAr } from './messages/documentsPageAr';
import { documentsPageEn } from './messages/documentsPageEn';
import { isolateName } from './names';
import { slipDay, type SlipReader } from './slipWords';

export const documentsPageWords = (locale: Locale): typeof documentsPageEn => (locale === 'ar' ? documentsPageAr : documentsPageEn);

export type FileState = Exclude<keyof typeof documentsPageEn.state, 'toSend' | 'toGive'>;

/** Whether a file's name ends in that day already, in either language: "Client progress report, 10 March 2027". Then its state is said without it. */
export const namesItsDay = (name: string, on: string): boolean => LOCALES.some((locale) => name.replace(/\s/g, ' ').endsWith(formatDate(locale, on, 'long').replace(/\s/g, ' ')));

/** What happened to a file and when: "Signed 22 October 2026". A file on a task has no day of its own. */
export function fileOn(at: SlipReader, state: FileState, on: string, brief = false): string {
  const w = documentsPageWords(at.locale);
  return state === 'on_task' ? w.state[state] : interpolate(w.on[state], { date: slipDay(at, on, brief) });
}

/** The same on two lines, for a narrow place under a page: the state, and its day. */
export function fileOnLines(at: SlipReader, state: FileState, on: string, brief = false): readonly string[] {
  const w = documentsPageWords(at.locale);
  return state === 'on_task' ? [w.state[state]] : [w.state[state], slipDay(at, on, brief)];
}

/** The heading over the files of a month: "March", and "December 2026" where it is another year. `month` is "2026-12". */
export const fileMonth = ({ locale, today }: SlipReader, month: string): string => budgetMonth(locale, month, today);

export interface ReadForWords {
  status: 'uploaded' | 'parsing' | 'parsed' | 'refused' | 'failed';
  shared: boolean;
  /** For the managers, who alone see how far a reading is: whether Deputy reads now, and what it found in this file. */
  reading: { now: boolean; read: boolean; toCheck: number; confirmed: number } | null;
}

/** How far the reading of a file is, as its own paper says it, or null where nothing is to be said. `plain`: there is nothing to do about it. */
export function readingOf(locale: Locale, f: ReadForWords): { words: string; plain: boolean } | null {
  const w = documentsPageWords(locale).reading;
  const paper = contractPaperWords(locale).state;
  if (!f.shared) return { words: w.notShared, plain: false };
  if (f.status === 'uploaded' || f.status === 'parsing') return { words: paper.preparing, plain: false };
  if (f.status === 'refused') return { words: paper.refused, plain: false };
  if (f.status === 'failed') return { words: w.failed, plain: false };
  const r = f.reading;
  if (!r) return null;
  if (r.toCheck > 0) return { words: pluralise(locale, paper.toCheck, r.toCheck), plain: false };
  if (r.confirmed > 0) return { words: pluralise(locale, paper.confirmed, r.confirmed), plain: true };
  if (r.read) return null;
  return { words: r.now ? paper.reading : paper.notRead, plain: false };
}

/** Under the large thing where files that the contract names aren't here: which they are, unless it names the only one. One file's clause stands after it. */
export function missingLine(locale: Locale, files: readonly string[]): string {
  const names = files.map((f) => isolateName(locale, clauseLabel(locale, f)));
  const { named, missing } = documentsPageWords(locale).line;
  return names.length === 1 && inHeadline(names[0]!) ? named : pluralise(locale, missing, files.length, { files: names.join(locale === 'ar' ? '، ' : ', ') });
}

/** What files say: "2 contract files say “hosting”, in 3 places", and "files" where one of them isn't the contract's. */
export function saysLine(locale: Locale, word: string, files: number, places: number, contract: boolean): string {
  const w = documentsPageWords(locale).found;
  return pluralise(locale, contract ? w.contractSays : w.says, files, { word: isolate(word), places: pluralise(locale, w.places, places) });
}

/** How our plans stand: "7 drafts, none approved yet". */
export function plansLine(locale: Locale, approved: number, drafts: number): string {
  const w = documentsPageWords(locale).shelf;
  if (approved === 0) return pluralise(locale, w.drafts, drafts);
  if (drafts === 0) return pluralise(locale, w.approved, approved);
  return interpolate(drafts === 1 ? w.some : w.someMany, { approved: String(approved), drafts: String(drafts) });
}
