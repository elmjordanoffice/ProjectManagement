import type { ReactNode, Ref } from 'react';
import type { ViewProps } from 'react-native';
import type { StoneState } from '@almodeer/charts';
import type { WorkCalendar } from '@almodeer/domain';
import type { Locale } from '@almodeer/i18n';
import type { IconComponent } from '../../ui/Icon';
import type { Day, Did, Due, Person, Press, Source, Way } from '../hand';

/** The parts of a page, as a page hands them over (docs/ui/house-style.md 7 to 10 and 12). */

/* ---------------------------------------------------------------- the large thing and what is told */

/** A fixed form, filled by code: its lines as the form breaks them, in the reader's language. */
export interface Headline {
  lines: readonly string[];
  /** The status word's stone, and which line it stands before: the last where it isn't said. */
  stone?: StoneState;
  stoneLine?: number;
  /** A forecast's basis, and how late it is: red only where `late`. */
  basis?: { words: string; against?: { words: string; late: boolean } } | null;
}

/** `LargeThing`: the page's one heading of the first level. It keeps the frame's height at every width, and holds Arabic's air itself. */
export interface LargeThingProps {
  says: Headline;
  /** The words are a person's own, such as a question they asked: set in their own language, and never cut. */
  record?: boolean;
  /** The page's own heading is of the first level; one inside a part of the page is of the second. */
  level?: 1 | 2;
  /** At the head of a brief: one more thing said in the quiet line under it, after the page's name. */
  line?: ReactNode;
  /** There as well: what it says follows work that is going on, and each change of it is told. */
  live?: boolean;
  /** Small ways on from it, at the end of the line under it: "Show as a list". */
  end?: ReactNode;
  /** The key `useLanding` finds it by, where a press leads to it. */
  landing?: string;
}

/** `Heading`: the name of a part, with the ways on from it at the end of its line, or under it on a phone. */
export interface HeadingProps {
  children: ReactNode;
  /** `title` for a part of the page, `name` beside a column of questions. */
  size?: 'title' | 'name';
  end?: ReactNode;
  id?: string;
  /** The place `useLanding` leads to, for a press elsewhere that opens this part. */
  landing?: string;
}

/** `useTell`: the one live line. It says what changed once the page has settled, in the reader's language unless the words are in another. */
export type Tell = (words: string, language?: Locale) => void;

/** `useLanding`: where the keyboard goes after a press takes its own control away. `Land` is given the key of what took its place. */
export type Land = (key: string) => void;

/* ---------------------------------------------------------------- things to press */

/** What `Go`, the one orange action, and `Second`, the outlined one, both take. */
export type SecondProps = Press & {
  children: string;
  /** The page's width: in a card and at the foot of a phone's first screen. */
  wide?: boolean;
  /** Where it stands among small words, as on a card beside a paper: 14, and 36 high to a pointer. */
  small?: boolean;
  /** One of several answers, and whether it is the one that was chosen. */
  on?: boolean;
  /** Whether what it opens is open: a block of the page, by its id, or a `menu`. */
  opens?: { id: string; open: boolean } | { menu: true; open: boolean };
  waiting?: boolean;
  /** What a screen reader hears when the words alone don't say what it does. */
  said?: string;
  /** The key `useLanding` finds it by. */
  landing?: string;
  /** Why it can't be pressed yet. It stands beside the button, which keeps its place and can still be reached. */
  notYet?: string | null;
  /** Where that stands already, by its id: under the field it is about. Then it isn't said again beside the button. */
  whyAt?: string;
  /** Where a press goes until then: to what is missing. */
  missing?: () => void;
};
export type GoProps = SecondProps & {
  /** On a tile: a round dark arrow at its end, for the action a page leads with. */
  arrow?: boolean;
};

/** `Act`: the plain underlined action. */
export type ActProps = Press & {
  children: string;
  /** 14 where it is tight. */
  small?: boolean;
  /** Before its words, where the words are one of several kinds of thing in a line. */
  icon?: IconComponent;
  /** Whether what it opens is open: a block of the page, by its id, or a `menu`. */
  opens?: { id: string; open: boolean } | { menu: true; open: boolean };
  /** One of several, and whether it is the one that holds. */
  on?: boolean;
  /** What a screen reader hears when the words alone don't say where it goes. */
  said?: string;
  landing?: string;
};

/** `Done`: what a press did, in its place, with the way back. */
export interface DoneProps extends Did {
  landing?: string;
}

/** `SourceLink`: where the words just before it stand. It opens them beside itself. */
export interface SourceLinkProps {
  source: Source;
  /** A full stop or a comma that must not start a line. */
  after?: string;
}

/** `Sources`: gives the sources under it what they open: a `SourceCard`, which a page fills from its own read. */
export interface SourcesProps {
  card: (at: { source: Source; onClose: () => void }) => ReactNode;
  children: ReactNode;
}

/** A sentence as it stands in a document, in its own language, with the part of it that proves the fact. */
export interface Quoted {
  before: string;
  key: string;
  after: string;
  language: Locale;
}

/** `Quote`: a document's words on the page itself, under a question or beside a fact, with where they stand after them. */
export interface QuoteProps {
  of: Quoted;
  source?: Source;
  /** A quiet way that stands on the source's line, after it: "Read it as 2 May 2027 instead". */
  way?: { words: string; said?: string; onPress: () => void; /** The press is still being answered. */ waiting?: boolean } | null;
}

/** `SourceCard`: the document's own words. Escape, or leaving it, gives the keyboard back. */
export interface SourceCardProps {
  source: Source;
  /** The document and its page: "Services agreement, page 2". */
  place: string;
  quote: Quoted | null;
  /** What the app adds, such as a day that moved off a weekend. */
  note?: string | null;
  ways: readonly Way[];
  /** Its words are still on their way. */
  loading?: boolean;
  onClose: () => void;
}

/** A message that Deputy or a template writes and a person sends from their own email. */
export type MessageStep = 'none' | 'drafting' | 'drafted' | 'sent';

/** `MessageButton`: named by what comes out of it; then "Read and send"; then what was done. */
export interface MessageButtonProps {
  /** "Message to Salma", "Brief for the call". */
  name: string;
  step: MessageStep;
  as: 'go' | 'second' | 'act';
  wide?: boolean;
  /** An `act` in the letters of a note, in a list of them. */
  small?: boolean;
  /** A `go` on a page of tiles has its arrow. */
  arrow?: boolean;
  onDraft: () => void;
  onRead: () => void;
  onUndo: () => void;
}

/** One of a few answers to a question. */
export interface Answer<Id extends string = string> {
  id: Id;
  words: string;
  /** What it does. Every answer says it, or none does. */
  does?: string;
}

/** `Answers`: two to four of equal weight in one frame; four stand two by two, or beside each other where each says what it does and there is room. They stand one under the other when one of them doesn't fit. */
export interface AnswersProps<Id extends string = string> {
  /** The question they answer. */
  label: string;
  answers: readonly Answer<Id>[];
  chosen: Id | null;
  onAnswer: (id: Id) => void;
  /** Short figures, up to five: centred, in one row on a phone too. */
  snug?: boolean;
}

/** `Reason`: what covers it, or why. It can be left empty: the answer already holds. */
export interface ReasonProps {
  label: string;
  help?: string;
  /** What was saved; the field is there until something is. */
  kept: string | null;
  /** What is being written, where whoever shows it keeps that. */
  typed?: { written: string; write: (words: string) => void };
  onSave: (words: string) => void;
  saving?: boolean;
}

/** `Choices`: things to choose one from, each on a card of its own. A date is its own large words. */
export interface ChoicesProps<Id extends string = string> {
  label: string;
  choices: readonly { id: Id; words: string; /** Its source, its size, whose it is. */ note?: ReactNode; date?: boolean; /** Over its words, where it is known by how it looks too. */ picture?: ReactNode; /** Over its words, and heard before them: whose it is. */ head?: ReactNode }[];
  chosen: Id | null;
  onChoose: (id: Id) => void;
  /** Side by side, they share the width they stand in. A number is the least that each needs, for cards that say a line. */
  across?: boolean | number;
  /** One under the other, each as wide as the place they stand in: for choices that take a sentence or more. */
  whole?: boolean;
}

/** `DayChoice`: one day of the next weeks. A day off can be chosen, and stands back. */
export interface DayChoiceProps {
  /** What the day is for. */
  label: string;
  today: Day;
  chosen: Day | null;
  onChoose: (day: Day) => void;
  /** How many weeks it shows, from this one. */
  weeks: number;
  /** The next seven days alone, from today: for the first screen of a phone. */
  row?: boolean;
  calendar: Pick<WorkCalendar, 'isWorkday'>;
}

/** `Tries`: changes that a drawing beside them bends to. Pressed again, one lets go. */
export interface TriesProps {
  label: string;
  tries: readonly { id: string; words: string; note?: ReactNode }[];
  chosen: string | null;
  onTry: (id: string | null) => void;
  /** Ways that move no date: rows with no ring, each with what a person can do about it. */
  others?: readonly { id: string; words: string; note: ReactNode; action: ReactNode }[];
}

/** `Filter`: views of one list. A kind that holds nothing isn't offered. */
export interface FilterProps<Id extends string = string> {
  label: string;
  kinds: readonly { id: Id; words: string; count?: number; /** What it counts is past its date. */ late?: boolean; /** What in it calls for a look, in a few words, since it may not be the one that is shown: "1 stuck". */ calls?: string | undefined }[];
  chosen: Id;
  onChoose: (id: Id) => void;
  /** In a workbench's own line of filters, a size down. */
  small?: boolean;
}

/** `Views`: the ways to look at a page, under what it says. A page with one view has no row. */
export interface ViewsProps<Id extends string = string> {
  /** What they are, for a screen reader; "Views" where nothing better names them. */
  label?: string;
  of: readonly { id: Id; words: string; /** How many wait in it. */ count?: number }[];
  shown: Id;
  onShow: (id: Id) => void;
  /** Under what a brief says, under the head of a page of tiles, or on a tool's one line beside its name. */
  at?: 'brief' | 'tiles' | 'line';
  /** At the row's other end: the page's own action. It stands there for a page with one view too. */
  end?: ReactNode;
}

/** `Showing`: a phone's one control over a list, in place of its tabs, its count and its filters. */
export interface ShowingProps {
  /** How it is shown, which of it, by which dates: one is chosen in each. A kind that holds nothing isn't offered. */
  groups: readonly {
    label: string;
    /** `short` is what the control says of it, where its words are long. */
    kinds: readonly (FilterProps['kinds'][number] & { short?: string })[];
    chosen: string;
    onChoose: (id: string) => void;
    /** The kind that goes without saying: the control doesn't name it. */
    usual?: string;
  }[];
  /** The way to everything else the list can be narrowed by, and how many of those are on where nothing beside the control names them. */
  more?: { words: string; on?: number; onPress: () => void };
}

/** `Pills`: in a panel, what a list can be narrowed by, one kind of it together under its name. Any number of `Pill`s may be on. */
export interface PillsProps {
  label: string;
  children: ReactNode;
}
export interface PillProps {
  words: string;
  on: boolean;
  onPress: () => void;
  /** Where the keyboard is put once the one it was on has gone. */
  landing?: string;
}

/** `Tool`: a tool that is one shape. Its name is heard, and shows under a pointer. */
export interface ToolProps {
  icon: IconComponent;
  label: string;
  onPress: () => void;
  /** It points along the line, so it turns over in Arabic. */
  directional?: boolean;
  /** There is nothing it could do now. */
  off?: boolean;
  /** It stays in. */
  on?: boolean;
  /** Its keys, as `aria-keyshortcuts` has them: "Control+Z". */
  keys?: string;
  opens?: { menu: true; open: boolean };
  landing?: string;
}

/** `Drop`: words that open a menu under themselves, for `Menu`'s button. */
export interface DropProps {
  children: string;
  /** The words are a name that a person gave, or that was made of one: of any length, in either language. */
  record?: boolean;
  icon?: IconComponent;
  /** What a screen reader hears before the words: what is chosen here. */
  label?: string;
  /** Or all it hears, where the words come first. */
  said?: string;
  opens: { menu: true; open: boolean };
  onPress: () => void;
}

/** `Either`: two readings of one drawing, in one frame. */
export interface EitherProps<Id extends string = string> {
  label: string;
  ways: readonly { id: Id; words: string }[];
  chosen: Id;
  onChoose: (id: Id) => void;
}

/** `Toggle`: something that is on or off and takes effect at once. */
export interface ToggleProps {
  label: string;
  /** What it does, under its name. */
  note?: string;
  on: boolean;
  onChange: (on: boolean) => void;
}

/** `FootBar`: what waits for a decision at a workbench's foot: its words at the reading side, its one action at the far one. */
export interface FootBarProps {
  children: ReactNode;
  acts?: ReactNode;
  /** A row of tools rather than a sentence: closer together. */
  tight?: boolean;
  /** Of two bars in one place, the second takes over from the first. One that stands with another has a place of its own. */
  place?: string;
  /** Its words are whole sentences, which a narrow window has no room for beside what can be done. */
  wordy?: boolean;
}

/** `Field`: its label over it, help or what is wrong under it. An error keeps what was typed. */
export interface FieldProps {
  label: string;
  /** Beside its label, pressed by itself: the clause that its value stands in. */
  beside?: ReactNode;
  value: string;
  onChange: (value: string) => void;
  onSubmit?: () => void;
  kind?: 'text' | 'lines' | 'search' | 'number' | 'email' | 'address' | 'password';
  /** With `lines`: it begins as one line and grows with what is typed. */
  low?: boolean;
  placeholder?: string;
  help?: string;
  error?: string | null;
  /** At its end: a unit, a button. */
  end?: ReactNode;
  /** The label is heard and not seen, where the field's place says it. */
  unlabelled?: boolean;
  focused?: boolean;
  /** Where `useLanding` finds it. */
  landing?: string;
  /** The person has left it: what they typed can be judged now. */
  onLeave?: () => void;
  /** One line that wraps where it is longer than the field is wide, and is still left with Enter. */
  grows?: boolean;
  /** Enter saves what is there while the field stays open: the keyboard stays in it, and what is typed on goes after it. */
  typesOn?: boolean;
}

/** `DayField`: a day typed as a person writes it and read by code. What was read is said in words under it. */
export type DayFieldProps = Pick<FieldProps, 'label' | 'beside' | 'value' | 'onChange' | 'help' | 'error' | 'landing'> & {
  /** False beside a day whose field gives the example already, and `short` in a narrow one: one of the two, on one line. */
  example?: boolean | 'short';
};

/** `PickField`: one of many, where `Answers` and `Choices` have no room for all of them. */
export interface PickFieldProps<Id extends string = string> {
  label: string;
  /** Groups with a line between them. `under` starts a row further in: a task of the phase over it. */
  groups: readonly (readonly { id: Id; words: string; /** A name a person typed. */ record?: boolean; under?: boolean }[])[];
  chosen: Id | null;
  onChoose: (id: Id) => void;
  /** What it says while nothing is chosen. */
  none?: string;
  help?: string;
  error?: string | null;
  /** It is read more than it is changed: a line of facts, the label at its start and what is chosen at its end. */
  fact?: boolean;
}

/** `Fact`: one thing that is known, on a line of its own in a panel: what it is at its start, what it holds at its end. */
export interface FactProps {
  label: string;
  words: string;
  /** A name a person typed. */
  record?: boolean;
  /** Where a press on it leads. */
  open?: Press;
}

/** `Stepper`: two rings, and the word between them. */
export interface StepperProps {
  label: string;
  value: number;
  from: number;
  to: number;
  /** "Possible" for 3. */
  sayOf: (value: number) => string;
  /** What is told of a step where its own word isn't enough: a rating is heard whole. */
  heard?: (value: number) => string;
  /** Left out, it is only read. */
  onChange?: (value: number) => void;
}

/** `Menu`: small ways out of a button. It opens beside it, and gives the keyboard back. */
export interface MenuProps {
  /** The button it opens from: `(way) => <Act {...way}>More</Act>`. */
  button: (way: { opens: { menu: true; open: boolean }; onPress: () => void }) => ReactNode;
  label: string;
  /** Groups with a line between them. */
  groups: readonly (readonly MenuWay[])[];
  /** Any number of those with `on` can be on together, so it stays open while they are chosen. */
  many?: boolean;
  /** Its button is one of the words of a sentence, and runs on with them. */
  inWords?: boolean;
}

/** One way of a menu. */
export type MenuWay = Way & {
  /** Its words are a name somebody typed, which keeps its own direction. */
  record?: boolean;
  on?: boolean;
  quiet?: boolean;
  /** A second line, quieter: what it holds now. */
  note?: string;
  /** At its end: how many there are. */
  end?: string;
  /** Its icon points along the line, so it turns over in Arabic. */
  directional?: boolean;
  /** Nothing it could do now. */
  off?: boolean;
};

/* ---------------------------------------------------------------- lists and tables */

/**
 * `Unfolds`: what opens under a row or a button, and shuts again. It is always written, and `open` says whether it is there:
 * what stands under it moves out of the way and back, and never jumps. The button that opens it says `aria-expanded`.
 */
export interface UnfoldsProps extends Pick<ViewProps, 'style' | 'role' | 'aria-label' | 'testID'> {
  open: boolean;
  /** For the `aria-controls` of its button. */
  id?: string;
  /** In a browser, what opens is brought into sight with the name over it. */
  bring?: boolean;
  /** What stands under it may be pressed the moment it shuts, so it shuts without a movement and that stands still. */
  shutsAtOnce?: boolean;
  children: ReactNode;
}

/** `Rows`: rows under each other, a line of 1 between them. */
export interface RowsProps {
  /** What they are, where no heading right over them says it. */
  label?: string;
  /** Beside a taller tile the rows stand a little further apart, so that both end together. */
  shares?: boolean;
  children: ReactNode;
}

/** `Facts`: what is said about a thing, with a dot between two facts only while they share a line. */
export interface FactsProps {
  of: readonly ReactNode[];
}

/** `FactOf`: one fact and the project or person it is of, on one line. */
export interface FactOfProps {
  /** Words in the note's letters. */
  fact?: ReactNode;
  /** A name a person typed. */
  name: string;
}

/** `Row`: one record. The whole of it is pressed; a source in its note keeps its own press. */
export interface RowProps {
  /** Before its name, on the name's own line and in a column of its own: a stone. */
  mark?: ReactNode;
  /** Before its name, at the row's middle: a face, 32 across. */
  face?: ReactNode;
  /** A string is a record's own name, as it was typed: two lines, then cut at a word's end. The app's own words come as a node and are never cut. */
  name: ReactNode;
  /** The record's name is never cut: a question someone has to answer. */
  whole?: boolean;
  /** 500 where every row is alike. */
  plain?: boolean;
  /** What is said about it under its name: one thing, `Facts` beside each other, or `Lines` one under the other. */
  note?: ReactNode;
  /** What is at its end is one short thing, a day, so the note runs on under it. */
  runs?: boolean;
  /** What can be done about it without opening it, under its words: `Act`s. */
  acts?: ReactNode;
  end?: ReactNode;
  open?: Press;
  /** A caret, only where it opens a page and nothing else says so. */
  caret?: boolean;
  here?: boolean;
  /** The key of the place the keyboard lands on (`useLanding`). */
  landing?: string;
}

/** `DatedRow`: the date first, in a column of its own, then the thing, then whose it is. On a phone, a name that is never cut has the whole line under its date. */
export interface DatedRowProps extends Omit<RowProps, 'mark' | 'face' | 'plain' | 'runs'> {
  /** Null where it should have a date and has none, which the column says. */
  when: Due | null;
  /** The project's day: a date in another year says its year. */
  today: Day;
  /** The column is wide enough for two dates, or a date with its year, because one of this list's rows has one. */
  two?: boolean;
  /** Whose it is, first in its note. */
  who?: readonly Person[];
  /** Whose it is, by their face: at the row's middle, beside the caret, so that a row with one starts level with a row without. */
  face?: ReactNode;
}

/** `CountRow`: undated work: a number, what it is, the way in. */
export interface CountRowProps {
  count: number;
  words: string;
  open: Press;
  /** A press of its own at the row's end: what puts the thing away. What that did stands in the row's place. */
  end?: ReactNode;
  did?: ReactNode;
}

/** `StonesKey`: what the stones mean, said once under a list or a tile's own, or at the end of a heading. */
export interface StonesKeyProps {
  of: readonly { state: StoneState; words: string }[];
  atEnd?: boolean;
}

/** An entry of an open list, with what it lacks. */
export interface Entry {
  id: string;
  name: string;
  note: ReactNode;
  state: StoneState;
  /** The state in words. */
  said: string;
}

/**
 * `OpenList`: a list on the grey with its open entry on the page beside it. On a phone each is a page, and the way back
 * stands in the phone's bar, which the page gives `onOpen(null)`. It is the whole page: it takes no frame.
 */
export interface OpenListProps {
  /** Groups that say when each entry bites. */
  groups: readonly { id: string; title: string; entries: readonly Entry[] }[];
  open: string | null;
  onOpen: (id: string | null) => void;
  /** The page's name and its way to add. It stands on the page's ground, over the list. */
  head: ReactNode;
  /** Over the list: its filter. */
  above?: ReactNode;
  /** On a phone, the one control in its filter's place (`Showing`). It stays under the bar as the list scrolls. */
  one?: ReactNode;
  /** Under it: what its stones mean. */
  below?: ReactNode;
  /** The open entry. */
  children: ReactNode;
}

/** A column of the full table. */
export interface Column<R> {
  id: string;
  title: string;
  /** What it and the columns beside it are parts of: its name stands once over them, and is heard with each title. */
  over?: string;
  width: number | 'rest';
  /** Numbers and dates stand at the end side. */
  end?: boolean;
  cell: (row: R) => ReactNode;
  /** Its words for sorting, where the column can sort. */
  sort?: (row: R) => string | number | null;
  /** What changes this row's cell where it stands, or null where nobody here may. The first column's changes what the row is called. */
  change?: (row: R) => CellChange | null;
}

/**
 * What a cell holds while it is changed: words, a day, or one of a few. The cell takes a press or the arrow keys, and a
 * second press or Enter opens it. `said` is what it holds now, in words, for whoever hears it. Where the server may still
 * refuse what is given, `onGive` answers whether it was kept: one that wasn't says so in the cell, with what was typed in it.
 */
export type CellChange =
  | { as: 'words'; said: string; onGive: (words: string | null) => Kept; /** It can't be left with nothing in it. */ needed?: boolean; /** As many letters as it may hold. */ most?: number }
  | { as: 'day'; said: string; day: string | null; today: string; onGive: (day: string | null) => Kept; needed?: boolean }
  | { as: 'one'; said: string; ways: readonly CellWay[]; onGive: (id: string | null) => Kept };
type Kept = void | Promise<boolean>;

/** One of the few a cell can hold. `id` is null for none of them. */
export interface CellWay {
  id: string | null;
  words: string;
  note?: string;
  on: boolean;
  /** A letter that gives it from the cell itself. It is known by its place, so it works on an Arabic keyboard too. */
  key?: string;
}

/** `FullTable`: a workbench's table. Its heading stays, and so does its first column where the rest slides under it. On a phone it is a list, which it makes itself. */
export interface FullTableProps<R> {
  label: string;
  /**
   * In the order they are needed, dates before what is needed less: where there is no room for all, the last ones wait
   * past the edge. Keep the same array from one render to the next (`useMemo`), and only the rows that change are drawn again.
   */
  columns: readonly Column<R>[];
  rows: readonly R[];
  idOf: (row: R) => string;
  /** What a phone shows of a row with its name, which is the first column's: its stone or its face, what is said under it, and what stands at its end. */
  entry: (row: R) => Pick<RowProps, 'mark' | 'face' | 'note' | 'end'>;
  onOpen?: (row: R) => void;
  /** Whether this row opens anything, where only some do. One that doesn't is no button, and the arrows still go through it. */
  opens?: (row: R) => boolean;
  chosen?: string | null;
  /** The rows under heads of their own. They then take the place of `rows`, and a sort orders each group within itself. */
  groups?: readonly TableGroup<R>[];
  /** Rows to choose, a tick before each name. A phone has none. */
  ticks?: { chosen: ReadonlySet<string>; onChoose: (chosen: ReadonlySet<string>) => void; /** "Choose Penalty for delay". */ label: (row: R) => string };
  /** One thing across every column but the first: what to do with a record that isn't one yet. */
  span?: (row: R) => ReactNode;
  /** What all the rows come to, under the last of them: its name, and each column's sum by the column's id. On a phone it is the list's last line, with the note and the end that a row of it has. */
  total?: { name: string; sums: Readonly<Record<string, ReactNode>> } & Pick<RowProps, 'note' | 'end'>;
  /** Under the last row: which columns have nothing in them yet, and so aren't drawn. */
  foot?: ReactNode;
  /** What to call the columns that wait past the window's edge, where missing one would mislead: "2 more people". Pressed, the rows go on to them. */
  beyond?: (count: number) => string;
  /** For what stands outside it and took the keyboard: gives it back. */
  hold?: Ref<TableHold>;
}
export interface TableHold {
  /** Puts the keyboard back where it was in the table. */
  back: () => void;
}

/** Rows that belong together, under a head that stays while they pass. */
export interface TableGroup<R> {
  id: string;
  name: string;
  rows: readonly R[];
  /** What is true of all of it, at its head's other end. On a phone it stands under the head. */
  end?: ReactNode;
  /** It folds to its head. */
  fold?: { open: boolean; onFold: () => void };
}

/** `Locked`: what only this person may see, folded, and closed each time its page opens. It never says what or how much is in it. */
export interface LockedProps {
  children: ReactNode;
  /** The page's small ways out, at the other end of its line. */
  end?: ReactNode;
}

/* ---------------------------------------------------------------- matters */

/** `Question`: one question to another company. An answered one keeps its place until the page is left. */
export interface QuestionProps {
  id: string;
  /** As a person would ask it. */
  title: string;
  size?: 'title' | 'name';
  /** Where it stands among the page's headings: under a part's name unless said otherwise. */
  level?: 2 | 3;
  source?: Source | null;
  /** The one fact that makes it matter, as a drawing where there is one. */
  proof?: ReactNode;
  /** `Answers`, `Choices` or a button. */
  answers: ReactNode;
  /** What it stands on, each fact with its source. */
  note?: ReactNode;
  /** `open`, recorded but still open ("Not yet"), or answered. */
  state: 'open' | 'waiting' | 'answered';
  /** What the record says: "Not yet, recorded today. Needed in 5 days". */
  recorded?: ReactNode;
}

/* ---------------------------------------------------------------- the panel */

/** `Panel`: one at a time, at the end of the window; a sheet on a phone, which can be pulled down to close it and up to the whole screen. It opens on its heading and gives the keyboard back. */
export interface PanelProps {
  open: boolean;
  /** `taken`: another panel has come in its place, so a page that goes back to a list from here leaves the list where it is. */
  onClose: (taken?: boolean) => void;
  title: string;
  /** The title is the name a person gave the thing: it keeps its own language, and is never cut. */
  named?: boolean;
  /** The name of the record that is changed in it, where its title says something else, such as what is asked: what fails once it was closed is told by this name. */
  about?: string | undefined;
  /** Pressing the title changes it. What a screen reader hears of the press, and the press. */
  onTitle?: { words: string; onPress: () => void };
  /** A line under the title: where it belongs, how it stands. */
  sub?: ReactNode;
  /** Before the title: Deputy's stone, a face. */
  mark?: ReactNode;
  /** The way back to what this was opened from, in the mark's place. */
  back?: { words: string; onPress: () => void };
  /** Its menu, before its close button: what is done with the whole of it, in groups. */
  more?: MenuProps['groups'];
  /** Which part of itself it shows. Another begins at its title, for the eye and for the keyboard. */
  step?: string;
  /** Its action, which stays in sight, or follows the words where the letters are very large. While one is orange, the page's own stands back as an outline. */
  foot?: ReactNode;
  /** It is filled in rather than read, so on a phone it stands taller. */
  fills?: boolean;
  children: ReactNode;
}

/** `ListPanel`: a drawing as a list: the same names and dates, all of them, in the drawing's order. */
export interface ListPanelProps extends Pick<PanelProps, 'open' | 'onClose' | 'title' | 'foot'> {
  note?: string;
  groups: readonly {
    id: string;
    title?: string;
    /** The title says its number in words, or ends in a figure of its own, so no figure follows it. */
    counted?: boolean;
    items: readonly { id: string; name: string; note?: ReactNode; end?: ReactNode; state?: StoneState; open?: Press }[];
  }[];
}

/** `MessagePanel`: a drafted message, addressed, every word open to change. Almodeer sends nothing itself. */
export interface MessagePanelProps extends Pick<PanelProps, 'open' | 'onClose' | 'back'> {
  to: Person;
  /** Their email address, for whoever has no mail program here to open it in. */
  address?: string;
  subject: string;
  body: string;
  /** The contract's language. */
  language: Locale;
  onChange: (message: { subject: string; body: string }) => void;
  /** It was opened in the person's own email, so "Mark as sent" is the action now. */
  mailed?: boolean;
  onMail: () => void;
  /** They say that it went, where the app keeps that. Left out for words of their own, which nothing waits for. */
  onSent?: () => void;
  /** Under the letter: another way to say the same, or another to write to. */
  children?: ReactNode;
}

/** `ByHand`: words the browser wouldn't copy, chosen, to copy by hand. */
export interface ByHandProps {
  words: string;
  /** What stands over them where the page has words of its own for it. */
  says?: string;
  /** They are a link. */
  link?: boolean;
}

/** `useCopy`: a press that copies. */
export interface Copying {
  /**
   * Whether the words were copied; then `said` is told. Words that come from the server are given as the promise of them,
   * made in the press itself, and never waited for first. Where they don't come, this fails as they did.
   */
  copy: (words: string | Promise<string>, said?: string) => Promise<boolean>;
  /** The words the browser wouldn't copy, chosen: it stands beside the button that was pressed. */
  byHand: ReactNode;
}

/* ---------------------------------------------------------------- when a part can't show itself; `NoConnection`, the line at the top of the page, takes nothing */

/** `Loading`: after 300 ms, blocks the size of what is coming. */
export interface LoadingProps {
  blocks: readonly ({ kind: 'large' | 'title' | 'button' } | { kind: 'rows'; count: number; /** Rows that begin with a figure in a box, not with a face or a sign. */ boxed?: true } | /** Paragraphs of a paper, of three lines each. */ { kind: 'words'; count: number } | { kind: 'drawing'; height: number; /** The width of a second one that stands beside it. */ beside?: number })[];
  /** What it stands in says already that it is loading. */
  named?: true;
}
/** `NotLoaded`: in the place of that part only. It says why, and offers to try again only where that could help. */
export interface NotLoadedProps {
  /** What the read failed with. */
  error: unknown;
  onRetry: () => void;
}
/** `NotSaved`: beside the button that was pressed. What was typed stays. */
export interface NotSavedProps {
  /** What the save failed with. When no answer came nobody knows whether it was kept, so that is what it says; the change's `meta` has `saysWhy`, or the app says it a second time. */
  error?: unknown;
  /** When the server says why in words a person can use. */
  why?: string;
  /** A file or a link was asked for. Nothing was to be kept, so it says that this didn't come, and never that it wasn't saved. */
  asked?: 'file' | 'link';
}
/** `Nothing`: one line on what belongs here, and the one way to start. */
export interface NothingProps {
  words: string;
  start?: Way;
}
/** What will stand on a page that has nothing yet, as `Empty` draws it, with the names of its parts. The names are the page's own words for them. */
export type OutlineOf =
  /** What will be written of each thing: of a risk, a deliverable, a lesson. Six have two full rows. */
  | { as: 'boxes'; names: readonly string[] }
  /** Dates on a line, and what is said of each. */
  | { as: 'dates'; names: readonly string[] }
  /** Cards in columns. */
  | { as: 'board'; names: readonly string[] }
  /** A question, two ways to answer it, and why one was chosen. */
  | { as: 'choice'; question: string; ways: readonly [string, string]; why: string }
  /** A list under the names of its columns; `faces` where all but the first are people. */
  | { as: 'table'; names: readonly string[]; faces?: boolean }
  /** Papers beside each other. */
  | { as: 'sheets'; names: readonly string[] }
  /** What is said, what is answered, and what comes of it. */
  | { as: 'talk'; names: readonly [string, string, string] };
/**
 * `Empty`: a page or a view with nothing in it yet, on its one tile: a pale drawing of what will stand there, one sentence, and
 * the way to begin. A list that is empty because of a filter, or because everything in it is done, says so in a line instead.
 */
export interface EmptyProps {
  /** Left out where the page draws what is to come itself. */
  of?: OutlineOf;
  /** One sentence: how it begins; for whoever only reads, when something will be here. Then, quieter, what the reader would want to know before the press. */
  says: string | readonly [says: string, note: string];
  /** The page's one orange button, `Go arrow`. Left out for whoever can't begin it, and no other button of the page is orange beside it. */
  go?: ReactNode;
  /** The quiet way beside it, `Second`. */
  second?: ReactNode;
  /** What it says changes while it is read, and is told. */
  live?: boolean;
  /** Under both: that the press wasn't saved. */
  children?: ReactNode;
}
/** `NotShared`: the same words whether it doesn't exist or isn't theirs. */
export interface NotSharedProps {
  back: Way;
  /** Where the usual words say too little of why. They still don't say which of the reasons it is. */
  words?: string;
}
/** `ChangedMeanwhile`: someone else changed what was being edited: both values, as two choices. */
export interface ChangedMeanwhileProps {
  who: Person | null;
  theirs: string;
  yours: string;
  onKeep: (which: 'theirs' | 'yours') => void;
}
