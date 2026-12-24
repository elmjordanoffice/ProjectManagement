/** What a lesson says, from the entry that holds it. */
import type { CostOrSaving } from '@almodeer/domain';
import type { Entry } from '../registers/data';

/** A field of the lesson's own, as text. */
export const written = (e: Pick<Entry, 'fields'>, key: 'whatHappened' | 'learned' | 'nextTime'): string => {
  const v = (e.fields as Record<string, unknown>)[key];
  return typeof v === 'string' ? v : '';
};

export const costOf = (e: Pick<Entry, 'fields'>): CostOrSaving | null => (e.fields as { costOrSaving?: CostOrSaving | null }).costOrSaving ?? null;
