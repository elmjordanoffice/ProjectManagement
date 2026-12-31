/**
 * Fetches queries again after the server has changed what they read, including a first fetch still
 * on its way. Invalidating alone does not do that: a query fetching for the first time, with nothing
 * shown yet, keeps the answer already on its way, which the server read before the change. So a
 * fetch in flight is dropped first, then the queries are fetched again.
 */
import type { QueryClient, QueryFilters, QueryKey } from '@tanstack/react-query';

export async function freshen(qc: QueryClient, filters: readonly QueryFilters[]): Promise<void> {
  await Promise.all(
    filters.map(async (filter) => {
      await qc.cancelQueries(filter);
      await qc.invalidateQueries(filter);
    }),
  );
}

/**
 * Before the server's answer to a change is put in the place of what a query holds: a fetch still on its way was read before that
 * change, and would come after the answer and take its place.
 */
export function dropFetch(qc: QueryClient, queryKey: QueryKey): void {
  void qc.cancelQueries({ queryKey, exact: true });
}
