import type { Locale } from '@almodeer/i18n';

/** How the full table puts its rows in order. */

export interface Sort {
  id: string;
  down: boolean;
}

/** What a press on a column's name does: up, then down, then back to the order the page gave. */
export function nextSort(now: Sort | null, id: string): Sort | null {
  if (now?.id !== id) return { id, down: false };
  return now.down ? null : { id, down: true };
}

/** The rows by one column. What has no value there stands last, whichever way the rest goes. */
export function sorted<R>(rows: readonly R[], by: (row: R) => string | number | null, down: boolean, locale: Locale): readonly R[] {
  const words = new Intl.Collator(locale, { numeric: true, sensitivity: 'base' });
  return rows
    .map((row) => ({ row, at: by(row) }))
    .sort((a, b) => {
      if (a.at === null || b.at === null) return Number(a.at === null) - Number(b.at === null);
      const order = typeof a.at === 'number' && typeof b.at === 'number' ? a.at - b.at : words.compare(String(a.at), String(b.at));
      return down ? -order : order;
    })
    .map(({ row }) => row);
}
