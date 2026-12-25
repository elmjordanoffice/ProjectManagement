import { dropDrafts } from '../drafts/store';
import type { Prefill } from './data';
import type { Said } from './hold';
import type { Typed } from './turning';

/**
 * What somebody set while they turned a message into a record, and the message it is about. It begins with the message's own
 * words, so it is held in memory only and goes with them: what a person removed isn't kept by somebody else's panel.
 */
export interface Turning extends Typed {
  about?: string;
  /** The mark of the message as it stood when this was begun. */
  began?: string;
}

/** Beside what was set, the message and the words it was begun from, which stay the first ones however often it is set. */
export const begunFrom = (was: Turning, { message, messageMark }: Pick<Prefill, 'message' | 'messageMark'>): Pick<Turning, 'about' | 'began'> => ({
  about: message.id,
  began: was.about === message.id ? (was.began ?? messageMark) : messageMark,
});

/** Whether the message reads differently by now. */
export const readsOtherwise = (was: Turning, { message, messageMark }: Pick<Prefill, 'message' | 'messageMark'>): boolean => was.about === message.id && was.began !== undefined && was.began !== messageMark;

const forget = (gone: ReadonlySet<string>) => dropDrafts('fromMessage', (it) => gone.has((it as Turning).about ?? ''));

/** For a message that the server says was removed. */
export const forgetMessage = (id: string): void => forget(new Set([id]));

/** Heard with every reading of a channel. */
export function forgetRemoved(read: readonly Pick<Said, 'id' | 'removed'>[]): void {
  const gone = new Set(read.flatMap((said) => (said.removed ? [said.id] : [])));
  if (gone.size) forget(gone);
}
