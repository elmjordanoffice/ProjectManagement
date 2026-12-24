/** Fewer letters than this are not looked for among the records: one letter is in nearly all of them. */
export const LEAST_LETTERS = 2;

/** What was asked of the server, as far as search has to know. */
interface Answer {
  data: unknown;
  isError: boolean;
  fetchStatus: 'fetching' | 'paused' | 'idle';
}

/**
 * How a list that search looks through itself stands. One that isn't asked for holds nothing for this reader. With no
 * connection the request waits instead of failing, and nothing would ever be said.
 */
export function listState({ data, isError, fetchStatus }: Answer): 'looking' | 'failed' | 'done' {
  if (data) return 'done';
  if (isError || fetchStatus === 'paused') return 'failed';
  return fetchStatus === 'fetching' ? 'looking' : 'done';
}

/**
 * What search knows of what it was asked for, so that it never says nothing was found before the records were looked through,
 * or when they couldn't be (docs/knowledge-and-archive.md section 11).
 */
export function searchState({ typed, looked, row = false, answer }: {
  /** What is in the field, and what the records were last looked through for: they differ while the person types. */
  typed: string;
  looked: string;
  /** It is the number of a row, which is looked for however short it is. */
  row?: boolean;
  answer: Answer;
}): 'short' | 'looking' | 'failed' | 'done' {
  if (typed.length < LEAST_LETTERS && !row) return 'short';
  if (typed !== looked) return 'looking';
  if (answer.data) return 'done';
  // With no connection the request waits instead of failing, so nothing would ever be said.
  return answer.isError || answer.fetchStatus === 'paused' ? 'failed' : 'looking';
}
