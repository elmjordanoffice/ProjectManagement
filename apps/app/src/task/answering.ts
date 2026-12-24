/**
 * What is written of an answer on a task that isn't given yet, and Deputy's sentence taken into it or left. What the person
 * typed themselves is never taken away by either. No screen here, so it is tested alone.
 */

/** The most the server keeps of the words with an answer. */
export const MOST = 500;

export interface Answering {
  words: string;
  /** The day it lands. */
  on: string | null;
  /** How much is done. */
  percent: number | null;
  /** Deputy's offer whose sentence was taken: what stood in the field before it, and with it. */
  used: { id: string; percent: number | null; before: string; put: string } | null;
}
export const NOTHING: Answering = { words: '', on: null, percent: null, used: null };

/** Deputy's sentence comes after what the person has written, in a line of its own. */
export function withOffer({ words }: Answering, { id, percent, note }: { id: string; percent: number | null; note: string | null }): Pick<Answering, 'words' | 'used'> {
  const put = [words.trimEnd(), note ?? ''].filter(Boolean).join('\n').slice(0, MOST);
  return { words: put, used: { id, percent, before: words, put } };
}

/** Left again, the person's own words are as they were. What they have written since, into it or in place of it, stays. */
export const withoutOffer = ({ words, used }: Answering): Pick<Answering, 'words' | 'used'> => ({ words: used && words === used.put ? used.before : words, used: null });
