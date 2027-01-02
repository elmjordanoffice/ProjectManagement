/** What the pages on screen ask for again after a change, whichever page it was made on (lib/query.ts). */
import type { MutationKey, Query, QueryClient } from '@tanstack/react-query';
import { UNSEEN } from './felt';
import { unfitting } from './readErrorText';
import { httpStatus, refused } from './trpc';

/** What a refusal says of what was sent, and not of the record: nobody is signed in, the file is too large or of another kind, or it was too much at once. */
const OF_WHAT_WAS_SENT: readonly number[] = [401, 413, 415, 429];

/**
 * A change that the server refused: what the page shows isn't so any more, or it wouldn't have offered it. So the pages on screen
 * read again and show what is, as the refusal's words promise ("It now shows as it is."), and the person's next try starts from
 * there. What they have typed stays. Nothing is read again where the refusal is about what was sent, and for a change that nobody
 * pressed for: a page that makes one as it reads would never come to rest.
 */
export function rereadAfterRefusal(qc: QueryClient, error: unknown, change = ''): Promise<void> | undefined {
  if (!refused(error) || OF_WHAT_WAS_SENT.includes(httpStatus(error)!) || unfitting(error) || UNSEEN.has(change)) return undefined;
  return qc.invalidateQueries();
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
