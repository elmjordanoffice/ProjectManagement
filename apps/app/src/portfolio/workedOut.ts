import { workedOutLine, type Locale } from '@almodeer/i18n';
import type { PortfolioRow } from './data';

/** When the oldest of the projects' numbers was worked out: "Worked out on 10 March 2027, 09:00."; null while none is. */
export function workedOutOn(locale: Locale, rows: readonly Pick<PortfolioRow, 'workedOut' | 'timeZone'>[]): string | null {
  const first = rows.flatMap(({ workedOut, timeZone }) => (workedOut ? [{ ...workedOut, timeZone }] : [])).sort((a, b) => a.at.localeCompare(b.at))[0];
  return first ? workedOutLine(locale, first.at, first.timeZone, first.on) : null;
}
