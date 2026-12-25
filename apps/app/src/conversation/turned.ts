import { dropDrafts } from '../drafts/store';
import type { Said } from './hold';
import type { Typed } from './turning';

/**
 * What somebody set while they turned a message into a record, and the message it is about. It begins with the message's own
 * words, so it is held in memory only and goes with them: what a person removed isn't kept by somebody else's panel.
 */
export interface Turning extends Typed {
  about?: string;
}

const forget = (gone: ReadonlySet<string>) => dropDrafts('fromMessage', (it) => gone.has((it as Turning).about ?? ''));

/** For a message that the server says was removed. */
export const forgetMessage = (id: string): void => forget(new Set([id]));

/** Heard with every reading of a channel. */
export function forgetRemoved(read: readonly Pick<Said, 'id' | 'removed'>[]): void {
  const gone = new Set(read.flatMap((said) => (said.removed ? [said.id] : [])));
  if (gone.size) forget(gone);
}
