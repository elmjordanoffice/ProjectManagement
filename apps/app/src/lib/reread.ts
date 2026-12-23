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

/** Whose change it was: the router's name and the change's own. */
const nameOf = (change: MutationKey | undefined): readonly unknown[] => (Array.isArray(change?.[0]) ? change[0] : []);

/**
 * What needs the person, and what each project says of itself on a page of all of them: almost anything they do can settle a
 * matter or bring one, so both are asked again after every change that is kept, except to their own settings (`me.…`). What the
 * projects prepare when all of them are opened mostly changes nothing, and the page that asked for it is told where it did: it
 * reads those projects again itself.
 */
export function rereadMatters(qc: QueryClient, change?: MutationKey): Promise<unknown> | undefined {
  const [router, name] = nameOf(change);
  if (router === 'me' || (router === 'today' && name === 'prepare')) return undefined;
  return Promise.all(['matters', 'today'].map((one) => qc.invalidateQueries({ queryKey: [[one]] })));
}
