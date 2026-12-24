import type { ReactNode } from 'react';
import type { StoneState } from '@almodeer/charts';
import type { Delivered, WorkCalendar } from '@almodeer/domain';
import type { Day, Due, Landing, Person, Press, Span } from '../../kit/hand';
import type { ListPanelProps } from '../../kit/parts/contract';

/** The drawings of people and work, as a page hands them over (docs/ui/house-style.md 6.3). */

/** A late piece of work on the chain. In the order of what each holds up, never of lateness. */
export interface LateWork {
  id: string;
  who: Person;
  name: string;
  /** How much of it is done, where that may be shown: 0 to 1. */
  done?: number | null;
  /** What was last said about it, in place of how much is done. */
  said?: ReactNode;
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
  /** What it waits for beside the late work drawn: "once the clickable prototype is in too". It follows its length. */
  once?: string | null;
  due: Day | null;
  /** The day it was met. Before its date, the ticks between the two are ink: "7 days early". */
  doneOn?: Day | null;
  /** A date the contract sets. Only such a date is said on the drawing, in red once it has passed; the list has them all. */
  contract?: boolean;
  /** The share of the fee it releases, 0 to 1. */
  releases?: number | null;
  /** It was delivered and waits to be accepted: that is said in place of its date, and it is never late. */
  delivered?: Delivered | null;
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

/** A thing past its date, as `Lates` draws it. */
export interface PastDue {
  id: string;
  name: string;
  /** Whose it is; the first of them, where it is several people's. */
  who: Person | null;
  /** What stands under its name: whose it is, its date, how much is done. */
  facts: readonly string[];
  due: Day;
  /** What would move it, in words; `mine` where it can be asked for, and doesn't wait for something else. */
  moves: { words: string; mine: boolean } | null;
  open: Press;
}

/** `Lates`: everything past its date against one line for today. In the order of what each holds up, never of its days. */
export interface LatesProps {
  today: Day;
  /** What its rows are, for a screen reader. */
  label: string;
  /** The rows, and headings over those that follow. */
  rows: readonly (PastDue | { head: string; words: string })[];
  /** Opens the list, from the line that says how many rows were left out. */
  onList: () => void;
}

/** `Months`: every commitment as a stone in its month. */
export interface MonthsProps {
  today: Day;
  said: string;
  items: readonly { on: Day; state: StoneState }[];
  /** The days the contract gives, by their month: "15 or 22 Jun", and what they are for a screen reader. */
  contract: ReadonlyMap<string, { words: string; heard: string }>;
}

/** A commitment that waits, by name, as the list has it. */
export interface Waiting {
  id: string;
  name: string;
  who: readonly Person[];
  due: Day | null;
  open?: Press;
  /** The late task it waits on alone, where it does. */
  on?: string;
}

/** `useChainList`: the same names and dates, all of them, for the panel that shows a drawing as a list. */
export type ChainListProps = Pick<ChainProps, 'today' | 'late' | 'then'> & { waits: readonly Waiting[] };

/** What a list's hook gives: everything `ListPanel` needs but whether it is open. */
export type DrawnList = Pick<ListPanelProps, 'title' | 'note' | 'groups'>;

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

/** `useCascadeList`: every row, in groups named by what their rows are. */
export interface CascadeListProps {
  today: Day;
  tried: boolean;
  groups: readonly { id: string; title: string; rows: readonly (Reached & { who: readonly Person[]; open?: Press })[] }[];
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

/** A task that would move. A milestone is drawn as a diamond; work of one day isn't one. */
export interface Moved {
  id: string;
  name: string;
  planned: Span;
  moves: Span;
  milestone?: boolean;
  drives?: boolean;
}

/** `MovingWork`: unfinished work planned before today and where it goes. */
export interface MovingWorkProps {
  today: Day;
  rows: readonly Moved[];
  /** How many follow them, and what it does to go-live in the Schedule. */
  follow: number;
  goLive: { from: Day; to: Day; due: Due } | null;
  /** The way to what would bring go-live back, after what the move does to it. */
  way?: ReactNode;
  onList: () => void;
}

/** `useMovingWorkList`: the tasks planned before today, and the ones that follow them. */
export interface MovingWorkListProps {
  today: Day;
  rows: readonly (Moved & { who: readonly Person[]; open?: Press })[];
  following: readonly (Moved & { who: readonly Person[]; open?: Press })[];
}

/** `TwoWaits`: the days left over what it took last time, on one scale, each with its source after its words. */
export interface TwoWaitsProps {
  items: readonly {
    id: string;
    days: number;
    /** Its length as the line begins, "Seven weeks", and the rest of the line: "is what it took last time". */
    long: string;
    words: string;
    source?: ReactNode;
    /** Lived through, so it is a bar and not ticks. */
    past?: boolean;
    /** How many of the days it has grown by, and the words after them: "5 more". */
    more?: { days: number; words: string };
  }[];
}

/** `TaskTime`: one task in time, with a red tick a day past its date, and the day given for it. */
export interface TaskTimeProps {
  today: Day;
  /** The day it began, or is planned to. */
  from: Day;
  started: boolean;
  /** The day it is held to, and the later of two that the contract gives while neither is settled. */
  due: Day;
  or?: Day;
  /** Where the plan ends it. */
  to: Day;
  /** The day it was done. */
  done?: Day;
  /** The day a milestone was delivered, while it waits for its party. */
  delivered?: Day | undefined;
  /** The day given for it, while it hasn't landed. */
  lands?: Day;
  milestone?: boolean;
}

/** `Signs`: when the first sign of each piece of work came, against its own date. */
export interface SignsProps {
  today: Day;
  /** Whether today stands on it: not once it is far from what is looked back on. */
  now: boolean;
  /** What a screen reader hears for the picture before its rows. */
  label: string;
  from: Day;
  to: Day;
  rows: readonly {
    id: string;
    name: string;
    /** The day it was due, or came. */
    on: Day;
    /** The row's name and day, as a screen reader hears them. */
    said: string;
    /** Its first sign, with what it was and the rest of its line; null where none came. */
    sign: { on: Day; kind: string; rest: string } | null;
    milestone: boolean;
    /** It is still not done. */
    open: boolean;
  }[];
  /** What is heard of a row without a sign. */
  noSign: string;
}

/** `Silence`: the days without a word, and the day it is needed by, which may be ahead. */
export interface SilenceProps {
  today: Day;
  /** The day of the last word; null where there was none. */
  since: Day | null;
  /** The day word is needed by, and how it is said there. */
  needed: { on: Day; words: string };
  /** A day off, among those still to come. */
  off?: (day: Day) => boolean;
  /** Another stands beside it, and the two share their ground. */
  level?: boolean;
  /** Under the days: the last word and how long ago, or how long there is. */
  words: string;
}

/** `Reach`: one milestone on its way to its date, or reached after it. */
export interface ReachProps {
  from: Day;
  due: { on: Day; words: string };
  /** The day it was reached, after its date. */
  on?: { on: Day; words: string };
  today?: Day;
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
  today: Day;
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
  /** Takes the date away again. Left out, one that was given can only be changed. */
  onClear?: () => void;
  /** What the date is for, as its label. */
  label: string;
  /** The first day that can be given: tomorrow, unless it is said. */
  first?: Day;
  /** The last day that can be given. */
  last: Day;
  /** What the day in hand is to what is being dated, in the place of how far off it is. */
  says?: (day: Day) => string;
  calendar: Pick<WorkCalendar, 'isWorkday'>;
  /** Dates the app holds, standing taller with their words. */
  notes: readonly { on: Day; words: string }[];
  /** The day stands between the two buttons with its weekday, over what it means, and is pressed to type another: where it is the one thing a page asks. */
  centred?: boolean;
}

/** `Given`: a day somebody just gave for their own work, counted from today. It is their estimate, so it is ink. */
export interface GivenProps {
  today: Day;
  on: Day;
  /** How sure they are, or whose day it is. */
  words: string | null;
  /** What can start after it. */
  then?: { name: string; words: string } | null;
  calendar: Pick<WorkCalendar, 'isWorkday'>;
}

/** `Term`: a length the contract gives, in working days, from what starts it to an answer. It has no date yet. */
export interface TermProps {
  days: number;
  from: string;
  to: string;
}

/** `Steps`: what work goes through, side by side along one line or one under the other by its own width, and how many more follow. */
export interface StepsProps {
  steps: readonly { id: string; who: Person; name: string; note: ReactNode; /** Its share of the width beside the others. */ wide?: number }[];
  /** `count` are drawn, a stone each. */
  after?: { count: number; words: string; rest: string } | null;
}

/** One thing that one side owes the other. */
export interface SidesPiece {
  id: string;
  /** Owed by the reader's side. */
  mine: boolean;
  name: string;
  due: Due;
  done: boolean;
  /** What stands beside its date: that it is done, what it waits for, or how late the reader's own side is. Nobody is told that the other side is late. */
  stands: { words: string; tone: 'mute' | 'risk' | 'late' } | null;
}

/** `Sides`: what each side owes the other, on one line of time. */
export interface SidesProps {
  today: Day;
  /** The first day of the calendar. */
  from: Day;
  label: string;
  /** What each side is called. */
  mine: string;
  theirs: string;
  pieces: readonly SidesPiece[];
  onList: () => void;
}

/** One of the contract's dates, and the day it lands. */
export interface ContractDay {
  id: string;
  name: string;
  due: Due;
  /** Null where the reader reads no forecast, or there is none. */
  lands: Day | null;
  /** It is done; `metOn` is the day, where one is recorded. */
  met: boolean;
  metOn: Day | null;
  /** It was delivered and waits to be accepted: its mark stands on that day, an outline still. */
  delivered?: Delivered | null;
  /** One short line where the date needs a word. */
  note?: string | null;
}

/** `Slips`: several of the contract's dates, a row each, on one calendar. */
export interface SlipsProps {
  today: Day;
  /** What a screen reader hears for the picture before its rows. */
  label: string;
  dates: readonly ContractDay[];
  /** Opens the list, from the line that says how many dates the drawing left out. */
  onList: () => void;
}

/** One project on a calendar shared with others. */
export interface ProjectEnd {
  id: string;
  name: string;
  /** How it stands, as a stone and its word; null where the reader isn't told, or there is no status yet. */
  status: { stone: Extract<StoneState, 'done' | 'risk' | 'late'>; words: string } | null;
  /** A line under its name. */
  note?: string | null;
  start: Day | null;
  due: Due | null;
  /** Null where the reader reads no forecast. */
  lands: Landing | null;
  met: boolean;
  metOn: Day | null;
  /** Its last milestone was delivered and waits to be accepted: nothing is forecast any more, and it isn't live. */
  delivered?: Delivered | null;
  open: Press;
  /** It couldn't be loaded: asking again is all it offers. */
  lost?: { onAgain: () => void } | null;
}

/** `Finishes`: several projects on one calendar, each with the contract's date and where it is heading. */
export interface FinishesProps {
  today: Day;
  label: string;
  projects: readonly ProjectEnd[];
  onList: () => void;
}

/** `Given`: a day somebody just gave for their own work, counted from today. It is their estimate, so it is ink. */
export interface GivenProps {
  today: Day;
  on: Day;
  /** How sure they are, or whose day it is. */
  words: string | null;
  /** What can start after it. */
  then?: { name: string; words: string } | null;
  calendar: Pick<WorkCalendar, 'isWorkday'>;
}

/** `Term`: a length the contract gives, in working days, from what starts it to an answer. It has no date yet. */
export interface TermProps {
  days: number;
  from: string;
  to: string;
}

/** `Steps`: what work goes through, side by side along one line or one under the other by its own width, and how many more follow. */
export interface StepsProps {
  steps: readonly { id: string; who: Person; name: string; note: ReactNode; /** Its share of the width beside the others. */ wide?: number }[];
  /** `count` are drawn, a stone each. */
  after?: { count: number; words: string; rest: string } | null;
}

/** One thing that one side owes the other. */
export interface SidesPiece {
  id: string;
  /** Owed by the reader's side. */
  mine: boolean;
  name: string;
  due: Due;
  done: boolean;
  /** What stands beside its date: that it is done, what it waits for, or how late the reader's own side is. Nobody is told that the other side is late. */
  stands: { words: string; tone: 'mute' | 'risk' | 'late' } | null;
}

/** `Sides`: what each side owes the other, on one line of time. */
export interface SidesProps {
  today: Day;
  /** The first day of the calendar. */
  from: Day;
  label: string;
  /** What each side is called. */
  mine: string;
  theirs: string;
  pieces: readonly SidesPiece[];
  onList: () => void;
}

/** One of the contract's dates, and the day it lands. */
export interface ContractDay {
  id: string;
  name: string;
  due: Due;
  /** Null where the reader reads no forecast, or there is none. */
  lands: Day | null;
  /** It is done; `metOn` is the day, where one is recorded. */
  met: boolean;
  metOn: Day | null;
  /** It was delivered and waits to be accepted: its mark stands on that day, an outline still. */
  delivered?: Delivered | null;
  /** One short line where the date needs a word. */
  note?: string | null;
}

/** `Slips`: several of the contract's dates, a row each, on one calendar. */
export interface SlipsProps {
  today: Day;
  /** What a screen reader hears for the picture before its rows. */
  label: string;
  dates: readonly ContractDay[];
  /** Opens the list, from the line that says how many dates the drawing left out. */
  onList: () => void;
}

/** One project on a calendar shared with others. */
export interface ProjectEnd {
  id: string;
  name: string;
  /** How it stands, as a stone and its word; null where the reader isn't told, or there is no status yet. */
  status: { stone: Extract<StoneState, 'done' | 'risk' | 'late'>; words: string } | null;
  /** A line under its name. */
  note?: string | null;
  start: Day | null;
  due: Due | null;
  /** Null where the reader reads no forecast. */
  lands: Landing | null;
  met: boolean;
  metOn: Day | null;
  /** Its last milestone was delivered and waits to be accepted: nothing is forecast any more, and it isn't live. */
  delivered?: Delivered | null;
  open: Press;
  /** It couldn't be loaded: asking again is all it offers. */
  lost?: { onAgain: () => void } | null;
}

/** `Finishes`: several projects on one calendar, each with the contract's date and where it is heading. */
export interface FinishesProps {
  today: Day;
  label: string;
  projects: readonly ProjectEnd[];
  onList: () => void;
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

/** What has been said of a rating so far. */
export type RatingSoFar = { [K in keyof Rating]: Grade | null };

/** `RatingPick`: the same square where nothing is rated yet, with two lists that say the words. */
export interface RatingPickProps {
  value: RatingSoFar;
  onChange: (value: RatingSoFar) => void;
  /** Why both are needed, once one is missing. */
  error?: string | null;
}

/** `LastWord`: a tick for each day since somebody's last word, up to today at the end of the room. */
export interface LastWordProps {
  days: number;
  /** What a screen reader hears for it. */
  said: string;
  /** There is no column whose edge is today: the days start at the reading side, with a line of today after them. */
  own?: boolean;
}

/** Someone with a place: 1 to 3 for how much they can move the project and how much they care about it. */
export interface StandingOne {
  id: string;
  who: Person;
  influence: 1 | 2 | 3;
  interest: 1 | 2 | 3;
  open: Press;
}

/** `Standing`: everybody by influence and interest, each part of it being one way to deal with someone. */
export interface StandingProps {
  said: string;
  people: readonly StandingOne[];
  /** The names of the four ways, and of what grows upwards and along. */
  words: Record<'manage_closely' | 'keep_satisfied' | 'keep_informed' | 'watch' | 'influence' | 'interest', string>;
}
