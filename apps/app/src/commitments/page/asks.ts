import type { Day } from '../../kit/hand';
import type { Piece } from './view';

/** Asking the owners of late work for a day. For the project manager and the co-manager. */
export interface Asks {
  /** The day each was asked, by the piece's id, while the ask stands, and whether the reader can still take it back. */
  asked: ReadonlyMap<string, { on: Day; mayTakeBack: boolean }>;
  /** The pieces whose ask is on its way, and those it failed for. */
  waiting: readonly string[];
  failed: { ids: readonly string[]; error: unknown } | null;
  ask: (ids: readonly string[], inPerson: boolean) => void;
  /** On the day it was asked, by whoever asked. */
  takeBack: (ids: readonly string[]) => void;
}

/** Whose word a reader may write down of a piece, or null where it isn't theirs to say. */
export type SayFor = (piece: Piece) => string | null;
