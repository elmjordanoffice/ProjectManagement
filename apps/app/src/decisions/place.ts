import type { Href } from 'expo-router';
import type { DecisionItem } from '../money/data';

export type DecisionsSpace = 'plan' | 'run';

/** Where a decision opens: its page in the space it was opened from; a client request's decision on its request's page. */
export function decisionHref(space: DecisionsSpace, d: Pick<DecisionItem, 'id' | 'changeRequestId'>): Href {
  if (d.changeRequestId) return `/plan/scope/changes/${d.changeRequestId}` as Href;
  return `/${space}/decisions/${d.id}` as Href;
}
