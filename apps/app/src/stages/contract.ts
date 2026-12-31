import type { ReadinessItem, ReadinessMarkStatus, Stage } from '@almodeer/domain';
import type { ClosureCardData } from '../closure/data';
import type { Keep } from '../registers/useSaid';

/** Keeping on course has checks of its own and is no stage: it runs alongside two of them. */
export type Shown = Stage | 'monitoring';

export interface Mark {
  key: string;
  status: ReadinessMarkStatus;
  note: string;
  markedOn: string;
  markedBy: string | null;
}

/** What is ready at each stage, for whoever the project gives it to. */
export interface Checks {
  /** Whether the reader may mark a check, and whether they move the project on. */
  canMark: boolean;
  canMove: boolean;
  lists: readonly { stage: Shown; items: readonly ReadinessItem[] }[];
  /** The stages behind the project, each with the last day a manager moved it on; one that was skipped isn't here. */
  stagesLeft: readonly { stage: Stage; on: string }[];
  marks: readonly Mark[];
  /** Tasks that have started, whatever stage a manager has set. */
  begun: number;
}

/** A check whose question stands open, with what the reader says of it. */
export type CheckOpen = { key: string; as: ReadinessMarkStatus };

export type Packs = Extract<ClosureCardData, { visible: true }>;
export type Pack = Packs['packs'][number];

export interface StagesSeen {
  today: string;
  stage: Stage;
  archivedOn: string | null;
  /** The reader's name, as the marks name people. */
  me: string;
  /** None for whoever the project gives its path alone; `unread` while it couldn't be read. */
  checks: Checks | null | 'unread';
  /** Closing's handover, for the managers: whom it is for, and the packs so far. */
  packs: Packs | null | 'unread';
}

/** Each says how to take back what it did, where that can be done. */
export interface StagesActs {
  did: Keep;
  mark: (key: string, status: ReadinessMarkStatus, note: string) => Promise<unknown>;
  clear: (key: string) => Promise<unknown>;
  move: (to: Stage) => Promise<() => Promise<unknown>>;
  /** Makes a closure pack for a party, and opens it. */
  prepare: (partyId: string) => Promise<unknown>;
  retry: () => void;
}
