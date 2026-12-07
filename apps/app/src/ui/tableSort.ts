/**
 * How a table's rows are sorted (UX-48). A heading sorts its column one way, then the other, then
 * hands the rows back in the list's own order; rows that tie keep that order, so a sort never
 * shuffles what was already in place.
 */
export type SortDirection = 'ascending' | 'descending';

export interface TableSort {
  key: string;
  direction: SortDirection;
}

export function nextSort(current: TableSort | null, key: string): TableSort | null {
  if (!current || current.key !== key) return { key, direction: 'ascending' };
  if (current.direction === 'ascending') return { key, direction: 'descending' };
  return null;
}

export function sortRows<R>(rows: readonly R[], compare: ((a: R, b: R) => number) | undefined, direction: SortDirection): R[] {
  if (!compare) return [...rows];
  const sign = direction === 'ascending' ? 1 : -1;
  return rows
    .map((row, i) => ({ row, i }))
    .sort((a, b) => sign * compare(a.row, b.row) || a.i - b.i)
    .map(({ row }) => row);
}

/** Compares text the way the reader's language orders it, empty values last. */
export function byText(locale: string) {
  return (a: string | null | undefined, b: string | null | undefined): number => {
    if (!a || !b) return Number(!a) - Number(!b);
    return a.localeCompare(b, locale);
  };
}
