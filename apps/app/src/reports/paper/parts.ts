/** What a page needs to know of a report's paper besides drawing it: which of the report's parts stand on it, and what each is called. */
import type { ReportPaper } from '@almodeer/domain';
import type { Messages } from '@almodeer/i18n';

/** The report's own parts as its paper holds them, from the top to the one line at its end that says what has nothing to say. */
export const keysOf = ({ parts, quiet }: Pick<ReportPaper, 'parts' | 'quiet'>): string[] => [...new Set([...parts, ...quiet].flatMap((of) => of.blocks))];

/** A part's name as the reader's language calls it. */
export const partName = (m: Messages, key: string): string => {
  const agile = m.agile.reports.blocks as Record<string, string>;
  return agile[key] ?? (m.reports.blocks as Record<string, string>)[key] ?? key;
};
