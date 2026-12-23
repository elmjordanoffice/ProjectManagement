/** What the pages on screen ask for again after a change, whichever page it was made on (lib/query.ts). */
import type { MutationKey, QueryClient } from '@tanstack/react-query';
import { httpStatus } from './trpc';

/**
 * A change refused because someone changed the record meanwhile (CONFLICT, "changedElsewhere"): the
 * pages on screen read again, so they show what changed and the person's next try starts from it,
 * as the refusal's words promise ("It now shows as it is."). Any other refusal leaves them as they are.
 */
export function rereadAfterConflict(qc: QueryClient, error: unknown): Promise<void> | undefined {
  return httpStatus(error) === 409 ? qc.invalidateQueries() : undefined;
}

/** The person's own settings (`me.…`): their language, their appearance, their name. */
const ownSettings = (change: MutationKey | undefined): boolean => Array.isArray(change?.[0]) && change[0][0] === 'me';

/** What needs the person: almost anything they do can settle a matter or bring one, so it is asked again after every change that is kept, except to their own settings. */
export const rereadMatters = (qc: QueryClient, change?: MutationKey): Promise<void> | undefined => (ownSettings(change) ? undefined : qc.invalidateQueries({ queryKey: [['matters']] }));
