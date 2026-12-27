import { itemTitle, type AnyItem } from '@almodeer/domain';
import type { AppRouterOutputs } from '@almodeer/server/router';

type Fact = AppRouterOutputs['reading']['items'][number];

/** The deliverables by name, for what an acceptance test can be about. */
export const deliverableNames = (facts: readonly Pick<Fact, 'kind' | 'fields' | 'reviewStatus'>[]): string[] =>
  facts.flatMap(({ kind, fields, reviewStatus }) => (kind === 'deliverable' && (reviewStatus === 'confirmed' || reviewStatus === 'corrected') ? [itemTitle({ kind, fields } as AnyItem).trim()] : []));
