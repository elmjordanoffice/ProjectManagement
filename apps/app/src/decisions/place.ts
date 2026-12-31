import type { Href } from 'expo-router';
import type { DecisionItem } from '../money/data';

/** Where a decision opens: a page of its own, and a client request's decision on its request's page. */
export function decisionHref(d: Pick<DecisionItem, 'id' | 'changeRequestId'>): Href {
  if (d.changeRequestId) return `/plan/scope/changes/${d.changeRequestId}` as Href;
  return `/run/decisions/${d.id}` as Href;
}
