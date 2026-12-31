import type { ReactNode } from 'react';
import type { Delivered } from '@almodeer/domain';
import type { Day, Due, Landing } from '../../kit/hand';

/** The drawings of dates and promises, as a page hands them over (docs/ui/house-style.md 6.3). */

/** A date in the contract. The last one in a list is go-live. */
export interface Milestone {
  id: string;
  name: string;
  due: Due;
  /** The day it was met, which its solid mark stands on. */
  metOn?: Day | null;
  /** It was delivered and waits to be accepted, as the list says it. */
  delivered?: Delivered | null;
  /** Go-live waits for it, and it doesn't set go-live's day: it has a lane of its own, or a row on a phone (`RoomLine`). */
  apart?: boolean;
}

/** When each milestone that isn't met lands, by its id. */
export type Landings = Readonly<Record<string, Landing>>;

/** A change being tried: its own words, and the dates it gives. */
export interface Tried {
  id: string;
  words: string;
  lands: Landings;
}

/** What every form of the slip line reads. The line bends from `lands` to `tried` and back; its frame never moves. */
export interface SlipProps {
  today: Day;
  /** The project's first day, where the line starts. */
  start: Day;
  milestones: readonly Milestone[];
  /** The plan as it is. */
  lands: Landings;
  tried?: Tried | null;
  /** Every change this page can try, so that the scale is worked out once for all of them. */
  changes?: readonly Tried[];
}

/** `SlipLine`, lying or standing by its own width, with the change's result as its caption. */
export interface SlipLineProps extends SlipProps {
  /** Opens the list, from the line that says how many dates a phone's drawing left out. */
  onList: () => void;
}

/** `RoomLine`: on a phone, the date with room before go-live, as a row under the page's action. */
export type RoomLineProps = SlipProps;

/** `ShortSlip`: go-live's date in the contract and its two landings, flat. It stays under a phone's bar while changes are tried. */
export type ShortSlipProps = Omit<SlipProps, 'start'>;

/** `useSlipList`: every date of the drawing in its order, as `ListPanel` takes a list: `<ListPanel {...useSlipList(line)} open onClose />`. */
export type SlipListProps = Omit<SlipProps, 'start'>;

/** `GoLiveLine`: go-live's small line with its two dates under it. `GoLiveWords`: the same in one line, for a phone's bar. */
export interface GoLiveProps {
  today: Day;
  /** The project's first day. Null while nobody has given it: the line then has no part that is over. */
  start: Day | null;
  due: Due;
  /** Both null while it is too early to forecast, or no work leads to it yet (`unlinked`). Null where the reader reads no forecast: nothing then says there is one. */
  lands: Landing | null;
  /** The day it went live. Nothing is forecast after it. */
  metOn?: Day | null;
  /** The reader isn't told whether it is live, so nothing is drawn past the contract's date. */
  untold?: boolean;
  /** The reader can't read the clause that gives the date, so it is said as go-live's day and not as the contract's. */
  unread?: boolean;
}

/** One promise. Its lane is a share of the promise, so the post stands in one place for all of them. */
export type Lane =
  | { kind: 'time'; start: Day; today: Day; due: Due; lands: Landing }
  | {
      kind: 'money';
      currency: string;
      /** How many digits the currency has after its point. */
      digits: number;
      /** Sums in minor units, exact. */
      budget: string;
      spent: string;
      spentTo: Day;
      /** If the rest is on budget, and if costs carry on. */
      lands: { plan: string | null; pace: string | null };
    }
  | { kind: 'work'; currency: string; digits: number; /** All of it at its budget, and what is done of it. */ whole: string; done: string };

/** `Post`: what we promised, as one line that time, money and work are measured to. */
export interface PostProps {
  lanes: readonly Lane[];
  /** What the person saw when they last looked, where a value has moved since. The bars travel from there. */
  before?: readonly Lane[];
}

/** A change beside the others. */
export interface Change extends Tried {
  /** What it does move when it leaves go-live alone: by how much, "14 days later", and the thing itself. */
  moves?: { by: string; what: string } | null;
}

/** `Changes`: a table, or a list with both dates at its end or under the name, by its own width. The plan as it is stands first, and one is always chosen. */
export interface ChangesProps extends Pick<SlipProps, 'today' | 'milestones' | 'lands'> {
  changes: readonly Change[];
  /** The change being tried; null is the plan as it is. */
  chosen: string | null;
  onChoose: (id: string | null) => void;
  /** What they are, where nobody has tried them yet. */
  label?: string;
  /** What stands under the chosen change on a phone: what it does beside go-live, and the way into it. */
  under?: ReactNode;
}

/** `Offers`: changes nobody has tried yet, each a question with what it would do beside it. Pressing one opens it. */
export interface OffersProps extends Pick<ChangesProps, 'today' | 'milestones' | 'lands' | 'changes'> {
  onOpen: (id: string) => void;
}
