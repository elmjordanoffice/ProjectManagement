/** The Project plan's filter, read from and written to the address (see filterParam.ts). */
import { useCallback } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import type { PlanFilter } from './data';
import { planFilterFrom } from './filterParam';

export function usePlanFilter(): [PlanFilter, (filter: PlanFilter) => void] {
  const params = useLocalSearchParams<{ filter?: string }>();
  const router = useRouter();
  // "All" leaves the address clean, so the plan's plain link and the unfiltered plan are the same page.
  const set = useCallback((filter: PlanFilter) => router.setParams({ filter: filter === 'all' ? undefined : filter }), [router]);
  return [planFilterFrom(params.filter), set];
}
