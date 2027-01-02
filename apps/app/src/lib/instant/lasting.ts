/**
 * The last change on a project, where the plan got new rows by it: this tab keeps which, so that the page loaded again still offers to
 * take them out (an import of three hundred tasks is otherwise chosen and deleted by hand). Only while it is the last one: what
 * was done after it goes first, and isn't kept. It goes when they sign out, as all that is kept for a person (`lib/kept.ts`).
 */
import { keptKey } from '../kept';
import { tab } from '../tab';
import type { KeptStep, Rows, UndoHistory } from './undo';

export type Lasting = { rows: Rows } & Pick<KeptStep, 'words' | 'page'>;

const at = (userId: string, projectId: string) => keptKey(userId, projectId, 'lastChange');

/** What was the last change when the page went, if it can still be undone. */
export const lastingOf = (userId: string, projectId: string): Lasting | null => JSON.parse(tab.get(at(userId, projectId)) || 'null') as Lasting | null;

/** Keeps it from now on, through what is changed, undone and made again in `scope`. Returns what stops it. */
export const keepLasting = (history: UndoHistory, scope: string, userId: string, projectId: string): (() => void) =>
  history.subscribe(() => {
    const last = history.look(scope);
    tab.set(at(userId, projectId), last?.rows ? JSON.stringify({ rows: last.rows(), words: last.words, page: last.page } satisfies Lasting) : '');
  });
