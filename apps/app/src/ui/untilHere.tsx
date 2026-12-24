/**
 * What stands where something that was asked for is to be: that it is on its way, or that it didn't come, with "Try again".
 * Null once all of it is here. A list that isn't here is never drawn as one that has nothing in it.
 */
import type { ReactNode } from 'react';
import { Loading, NotLoaded } from '../kit';

export interface Asked {
  data: unknown;
  isError: boolean;
  error: unknown;
  refetch: () => unknown;
}

/** Whether all of it is here, is on its way, or part of it didn't come. What came before stays as it was, however the next asking ends. */
export function stateOf(asked: readonly Asked[]): 'here' | 'coming' | 'lost' {
  const missing = asked.filter((q) => q.data === undefined);
  return missing.length === 0 ? 'here' : missing.some((q) => q.isError) ? 'lost' : 'coming';
}

/** Only that it didn't come, where nothing is promised of it while it is on its way. */
export const lostOf = (asked: Asked): ReactNode => (stateOf([asked]) === 'lost' ? untilHere(asked) : null);

export function untilHere(asked: Asked | readonly Asked[], rows = 1): ReactNode {
  const all = 'refetch' in asked ? [asked] : asked;
  const state = stateOf(all);
  if (state === 'here') return null;
  if (state === 'coming') return <Loading blocks={[{ kind: 'rows', count: rows }]} />;
  const lost = all.filter((q) => q.data === undefined && q.isError);
  return <NotLoaded error={lost[0]!.error} onRetry={() => lost.forEach((q) => void q.refetch())} />;
}
