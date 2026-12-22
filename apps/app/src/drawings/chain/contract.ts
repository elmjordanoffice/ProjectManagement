import type { ReactNode } from 'react';
import type { WorkCalendar } from '@almodeer/domain';
import type { Day, Due, Person, Press, Span } from '../../kit/hand';

/** The drawings of people and work, as a page hands them over (docs/ui/house-style.md 6.3). */

/** A late piece of work on the chain. In the order of what each holds up, never of lateness. */
export interface LateWork {
  id: string;
  who: Person;
  name: string;
  /** How much of it is done, where that may be shown: 0 to 1. */
  done?: number | null;
  due: Day;
  /** The day it was finished: its ticks are ink then, and its line is solid. */
  doneOn?: Day | null;
  /** Opens the task. */
  open: Press;
  /** How many commitments wait on this one alone. */
  alone?: number;
}

/** What the work goes through next, and who does it. */
export interface Step {
  id: string;
  name: string;
  who?: Person | null;
  /** Its length in working days. */
  days?: number | null;
  due: Day | null;
  /** The day it was met. Before its date, the ticks between the two are ink: "7 days early". */
  doneOn?: Day | null;
  /** A date the contract sets, drawn as a diamond. */
  contract?: boolean;
}

/** `Chain`: who has it, what is late and what stands behind it. In one row, in two or standing, by its own width. */
export interface ChainProps {
  today: Day;
  /** All of them; the drawing shows the two that hold the most and says how many more there are. */
  late: readonly LateWork[];
  then: readonly Step[];
  /** How many start after all of it. On a good day the same stones say they no longer wait. */
  waiting: number;
  /** Opens the list, from the line that says how many more late tasks there are. */
  onList: () => void;
}

/** `ChainList`: the same names and dates, all of them, for the panel that shows a drawing as a list. */
export type ChainListProps = Omit<ChainProps, 'onList'>;

/** A row of the cascade: a task, or a date the contract sets. */
export interface Reached {
  id: string;
  name: string;
  /** Its place in the Schedule. A date in the contract has none; `due` is its place. */
  planned: Span | null;
  due?: Due | null;
  /** Where it goes, in the plan as it is and with the change on. No `tried`: the change doesn't reach it. */
  lands: Span;
  tried?: Span | null;
  /** It moves go-live, so it is kept when there are more rows than the drawing holds. */
  drives?: boolean;
}

/** `Cascade`: what a change of date does to the work behind it. One layout for both states, so trying a change moves marks and dates only. */
export interface CascadeProps {
  today: Day;
  /** The calendar it stands on, its first and last day. */
  over: Span;
  rows: readonly Reached[];
  /** Whether the change is on. */
  tried: boolean;
  /** Opens the list, from the line that says how many rows were left out. */
  onList: () => void;
}

/** `CascadeList`: every row, in groups named by what their rows are. */
export interface CascadeListProps {
  tried: boolean;
  groups: readonly { id: string; title: string; rows: readonly (Reached & { who: readonly Person[] })[] }[];
}

/** One way an answer can come. */
export interface WaitRow {
  id: string;
  /** "Approved by 15 March". */
  words: string;
  /** Where a last time is recorded: its lesson. */
  source?: ReactNode;
  /** The time the answer takes, with its length in words. */
  wait?: { over: Span; words: string } | null;
  /** The time nothing happens, and why. */
  idle?: { over: Span; words: string } | null;
  /** The work after it. Its length in working days stands under its bar, and it lands on its last day. */
  work: { over: Span; days: number };
}

/** `Wait`: what an answer does to a promised date, if it comes in time and if it takes as long as last time. */
export interface WaitProps {
  today: Day;
  /** The name of the thing that lands, the day the Schedule holds for it, and the clause's own date with its source. */
  what: string;
  due: Day;
  clause?: { on: Day; source: ReactNode } | null;
  rows: readonly WaitRow[];
}

/** `MovingWork`: unfinished work planned before today and where it goes. */
export interface MovingWorkProps {
  today: Day;
  rows: readonly { id: string; name: string; planned: Span; moves: Span; drives?: boolean }[];
  /** How many follow them, and what it does to go-live in the Schedule. */
  follow: number;
  goLive: { from: Day; to: Day; due: Due } | null;
  onList: () => void;
}

/** `TwoWaits`: the days left over what it took last time, on one scale, each with its source after its words. */
export interface TwoWaitsProps {
  items: readonly { id: string; days: number; words: string; source?: ReactNode; /** Lived through, so it is a bar and not ticks. */ past?: boolean }[];
}

/** `Countdown`: a tick a day from today to a date, days off lowest. */
export interface CountdownProps {
  today: Day;
  until: Day;
  calendar: Pick<WorkCalendar, 'isWorkday'>;
  /** Days that matter, with their words. */
  notes: readonly { on: Day; words: string }[];
}

/** `HowFar`: a red tick a day from a date in the contract to where it lands. */
export interface HowFarProps {
  /** One for each date the contract holds, or one with two landings where something tried moves it. */
  rows: readonly {
    id: string;
    what: string;
    due: Day;
    source: ReactNode;
    lands: readonly { on: Day; words: string }[];
    /** Go-live, whose late dates are red. */
    goLive?: boolean;
  }[];
}

/** `DayRuler`: gives a date by dragging, a press, the keys, the two buttons at its ends, or typing it. No day before tomorrow. */
export interface DayRulerProps {
  today: Day;
  /** The date in hand; null until one is given. */
  value: Day | null;
  onChange: (day: Day) => void;
  /** What the date is for, as its label. */
  label: string;
  /** The last day that can be given. */
  last: Day;
  calendar: Pick<WorkCalendar, 'isWorkday'>;
  /** Dates the app holds, standing taller with their words. */
  notes: readonly { on: Day; words: string }[];
}

/** 1 to 5: rare to almost certain, negligible to severe. */
export type Grade = 1 | 2 | 3 | 4 | 5;
export interface Rating {
  likelihood: Grade;
  impact: Grade;
}

/** `RatingSquare`: five by five places, and two steppers that say the words and do the same. */
export interface RatingSquareProps {
  value: Rating;
  /** Left out, the rating can be read and not changed. */
  onChange?: (value: Rating) => void;
}
