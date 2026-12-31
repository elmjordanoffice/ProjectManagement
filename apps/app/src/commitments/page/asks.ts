import type { Day } from '../../kit/hand';
import type { Piece } from './view';

/** How they are asked: in the app, or, where it can't reach them, by a letter from the reader's own email or in person. */
export type AskedHow = 'here' | 'letter' | 'person';

export interface Asked {
  on: Day;
  /** The reader can still take it back. */
  mayTakeBack: boolean;
  /** By a letter, as the device it was written on remembers it. */
  wrote: boolean;
}

/** Asking the owners of late work for a day. For the project manager and the co-manager. */
export interface Asks {
  /** Who was asked, by the piece's id, while the ask stands. */
  asked: ReadonlyMap<string, Asked>;
  /** The pieces whose ask is on its way, and those it failed for. */
  waiting: readonly string[];
  failed: { ids: readonly string[]; error: unknown } | null;
  ask: (ids: readonly string[], how: AskedHow) => void;
  /** On the day it was asked, by whoever asked. */
  takeBack: (ids: readonly string[]) => void;
}

/** Whose word a reader may write down of a piece, or null where it isn't theirs to say. */
export type SayFor = (piece: Piece) => string | null;
