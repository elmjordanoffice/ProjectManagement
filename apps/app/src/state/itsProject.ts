/** How far an address has come on its way to the project it is about (`InItsProject.tsx`). */
import { lookedFor, type Look, type Looked, type Reading } from '../lib/looked';

type Answer<T> = Pick<Reading, 'dataUpdatedAt' | 'isError' | 'isFetching' | 'isPaused'> & { data: T | undefined };

/**
 * Whether the server has to say which project a record is in. Without a line there is nobody to ask. With one project there is
 * nowhere else to go, but only a list read since the app opened knows that: the second may have been shared since the last visit.
 */
export const asksWhere = (record: string | null, online: boolean, list: () => Pick<Answer<readonly unknown[]>, 'data' | 'dataUpdatedAt'>, opened: number): boolean => {
  if (record === null || !online) return false;
  const { data, dataUpdatedAt } = list();
  return dataUpdatedAt < opened || (data?.length ?? 0) > 1;
};

/**
 * What the server said of it: a record stays in its project, so one it named on another day stands, while "none" counts only
 * from an answer asked for since the app opened. None is also said of a record this person may not read, so it is never passed
 * on as "there is no such thing": the page opens and says what it knows.
 */
export function told(where: Answer<{ projectId: string | null }>, opened: number): Looked {
  const look: Look = { of: 'record', seen: false, asked: opened };
  const now = lookedFor(look, where.data ? where.data.projectId !== null : null, where);
  return now === 'again' ? 'coming' : now;
}

/**
 * What stands in the page's place. `opens`: the project is among theirs, and is being opened. Whether it is among them is
 * `looked`; a link that names one they don't have says so, and for a record in one the page itself has the word.
 */
export type Way = 'page' | 'opens' | 'coming' | 'unread' | 'notTheirs';

export function wayTo({ named, target, open, said, looked }: { /** The project the link names. */ named: string | null; /** The one it is about, by name or by its record. */ target: string | null; open: string | null; said: Looked; looked: Looked }): Way {
  if (said === 'unread' || looked === 'unread') return 'unread';
  if (said === 'coming' || looked === 'coming') return 'coming';
  if (target === null) return 'page';
  if (looked === 'gone') return named === null ? 'page' : 'notTheirs';
  // The name leaves the address before the page is drawn.
  return named === null && open === target ? 'page' : 'opens';
}
