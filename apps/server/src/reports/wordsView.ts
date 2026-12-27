/** The words over a report's lines, Deputy's and the managers', as its page shows them (docs/reports-and-sponsor.md section 12.4). */
import type { ReportContent, Word, Words } from './content';
import { deputyLines, type LaidReport } from './layout';

/** A part of the words as a page shows it: with who wrote it, or, outside our organisation, with no mark at all. */
type ShownWord = Omit<Word, 'origin'> & { origin: Word['origin'] | null };
type ShownWords = Omit<Words, 'summary' | 'points' | 'slides'> & { summary: ShownWord | null; points: ShownWord[]; slides: (ShownWord & { slide: string })[]; stale: boolean };

/**
 * The words of each language the report is in. Outside our organisation they read as the client's files do
 * (section 12.4): the words alone, with no mark of who drafted or edited them and no count of Deputy's parts.
 *
 * Only a draft says that the lines have changed since its words were drafted. A report that was approved or
 * sent keeps its words, so nobody is told that anything changed, whatever a later version of the app calls a thing.
 */
export function wordsView(content: ReportContent, laid: readonly LaidReport[], { draft, outside = false }: { draft: boolean; outside?: boolean }) {
  const plain = <T extends Word>(w: T): T & ShownWord => ({ ...w, refs: [], origin: null, by: null });
  return Object.fromEntries(
    laid.map((l) => {
      const w: Words | undefined = content.words[l.language];
      if (!w) return [l.language, null];
      const stale = draft && w.linesKey !== null && w.linesKey !== deputyLines(content, l).key;
      const shown: ShownWords = outside
        ? { ...w, summary: w.summary && plain(w.summary), points: w.points.map(plain), slides: w.slides.map(plain), kept: 0, dropped: 0, stale }
        : { ...w, stale };
      return [l.language, shown];
    }),
  ) as Partial<Record<'en' | 'ar', ShownWords | null>>;
}
