/** What the pages on screen ask for again after a change, whichever page it was made on (lib/query.ts). */
import type { MutationKey, Query, QueryClient } from '@tanstack/react-query';
import { httpStatus } from './trpc';

/**
 * A change refused because someone changed the record meanwhile (CONFLICT, "changedElsewhere"): the
 * pages on screen read again, so they show what changed and the person's next try starts from it,
 * as the refusal's words promise ("It now shows as it is."). Any other refusal leaves them as they are.
 */
export function rereadAfterConflict(qc: QueryClient, error: unknown): Promise<void> | undefined {
  return httpStatus(error) === 409 ? qc.invalidateQueries() : undefined;
}

/** The server heard the question and said no: the record is gone, or it is no longer theirs to read. */
export function refused(error: unknown): boolean {
  const status = httpStatus(error);
  return status !== null && status >= 400 && status < 500 && status !== 408 && status !== 429;
}

/** The question of who is signed in, and what is theirs (`state/who.ts`). */
export const isAccount = ({ queryKey: [root] }: Pick<Query, 'queryKey'>): boolean => Array.isArray(root) && root.join('.') === 'me.get';

/**
 * A page that has its answer keeps it, with whatever is being typed on it, when the same is asked again and no answer comes: it
 * is as if it hadn't been asked, and the next look asks once more. Without this, a connection that drops for a moment makes
 * "couldn't load" of a page that stands there whole. Only what was never read is an error, and what the server now refuses.
 * Who is signed in is never taken from an answer that was there before: whoever draws a page by it has to hear that it failed.
 * The cache calls it (lib/query.ts) before anything on screen has heard of the failure.
 */
export function staysRead(error: unknown, query: Query<unknown, unknown>): void {
  if (query.state.data !== undefined && !refused(error) && !isAccount(query)) query.setState({ status: 'success', error: null });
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
