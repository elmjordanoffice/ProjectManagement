/**
 * What the command palette knows of its own search, so it never says that nothing was found before the
 * records were searched, or when they could not be (docs/knowledge-and-archive.md section 11).
 */
import { interpolate, type Messages } from '@almodeer/i18n';

/** Fewer letters than this are not searched for among the records: one letter is in nearly all of them. */
export const LEAST_LETTERS = 2;

export type SearchState = 'idle' | 'tooShort' | 'searching' | 'failed' | 'done';

export interface Asked {
  /** What is in the field, and what the records were last searched for: they differ while the person types. */
  typed: string;
  searched: string;
  answer: { data: unknown; isError: boolean; fetchStatus: 'fetching' | 'paused' | 'idle' };
  /** Whether what was typed is searched for though it is short, as a row's number is. */
  short?: boolean;
}

export function searchState({ typed, searched, answer, short = false }: Asked): SearchState {
  if (!typed) return 'idle';
  if (typed.length < LEAST_LETTERS && !short) return 'tooShort';
  if (typed !== searched) return 'searching';
  if (answer.data) return 'done';
  // With no connection the request waits instead of failing, so nothing would ever be said.
  return answer.isError || answer.fetchStatus === 'paused' ? 'failed' : 'searching';
}

/**
 * The palette's sentence with nothing in its list, or null when there is nothing to say yet. `project` is
 * the project searched, or null for all of the person's own; `asks` says whether Ask is offered.
 */
export function nothingListed(m: Messages, state: SearchState, where: { project: string | null; asks: boolean }): string | null {
  const w = m.palette;
  switch (state) {
    case 'done':
      return [interpolate(w.none, { scope: where.project ?? w.anyProject }), where.project === null && w.tasksApart, where.asks && w.askMay].filter(Boolean).join(' ');
    case 'tooShort':
      return w.tooShort;
    case 'failed':
      return w.failed;
    case 'searching':
    case 'idle':
      return null;
  }
}
