import type { ComponentRef, ReactNode, Ref } from 'react';
import type { ScrollView, ViewStyle } from 'react-native';
import type { TileSize, TileTone } from '@almodeer/tokens';
import type { Day, Did, Person, Press, Span, Way } from '../hand';
import type { DoneProps } from '../parts/contract';

/** The parts of a page of tiles (docs/design-system.md section 15). Every word comes from the page, already in the reader's language. */

/** `TilePage`: the pale ground, the line at its head and the tiles, which arrange themselves by the width they get. */
export interface TilePageProps {
  /** `PageHead`. */
  head: ReactNode;
  /** `Tile`s and `GroupHeading`s, in the order they are read. */
  children: ReactNode;
  scrollRef?: Ref<ComponentRef<typeof ScrollView>>;
}

/** `PageHead`: the line at a page's head. */
export interface PageHeadProps {
  /** The day in a round, on Today alone. */
  on?: Day;
  /** The one thing the page says: "4 things need you". On a page about one thing, its name. */
  title: string;
  /** The title is a name a person typed: in its own language, and never cut. */
  record?: boolean;
  /** Under a name: how the thing stands, before the line. */
  stands?: string;
  /** Quieter, under it: the greeting and the date, or what a forecast rests on. */
  line?: string;
  /** The line is on its way: its room is kept, so nothing under it moves once it has come. */
  awaits?: boolean;
  /** What stands in the line's place where that holds more than words: what was done last, and the way back. */
  below?: ReactNode;
  /** The way back, before the title. */
  back?: ReactNode;
  /** The question field. It opens Deputy; on a phone Deputy's own button stands beside the tab bar, so it isn't there. */
  onAsk?: () => void;
  /** In its place, on a page with small tools of its own. */
  end?: ReactNode;
}

/** How a page begins: `lead`, with its dark tile and one beside it; `home`, with a dark one across it; `plain`, with one quiet tile. */
export type Shape = 'lead' | 'home' | 'plain';

/** A tile whose content has still to come. `dark`: it is the page's lead tile, which is dark before anything stands in it. */
export interface ComingTile {
  size: TileSize;
  height: number;
  dark?: true;
}

/** `Coming`: the page while what it shows is on its way, or couldn't come. */
export interface ComingProps {
  title: string;
  back?: ReactNode;
  /** Under the title: the way to the page's other views, which is there whether this one comes or not. */
  views?: ReactNode;
  /** The tiles it will have, where they aren't a dark one with one beside it and two under them. */
  tiles?: Shape | readonly ComingTile[];
  /** What went wrong. */
  failed: unknown;
  onRetry: () => void;
}

/** `Tile`: one name, one number or one sentence, one drawing. */
export interface TileProps {
  /** What it is about. The lead tile has none: its line is its heading. */
  name?: string;
  /** The name, and the line under it, are what a person typed, in either language. */
  record?: boolean;
  /** One quieter line under the name. */
  under?: string;
  /** Whose tile it is. */
  who?: Person;
  /** The page behind it: a round arrow at its corner. Its words are heard, and shown under a pointer: "Open the forecast". */
  open?: Way;
  tone?: TileTone;
  size?: TileSize;
  /**
   * As tall as what it holds, on the ground of the page, beside one that goes on for longer. Only where nothing stands under it:
   * in the last row, or in one that is as tall as the tile beside it. Else the tiles of a row stand at one height.
   */
  fits?: boolean;
  children?: ReactNode;
}

/** `Figure`: a large light number in digits, or a sum. */
export interface FigureProps {
  /** Written out in the reader's language: "99", "3,908,654". */
  value: string;
  /** The currency, small beside a sum: before it in English, after it in Arabic. */
  unit?: string;
  size?: 'lead' | 'tile' | 'sum';
}

/** `FigureLine`: a tile's number with what it counts beside it. */
export interface FigureLineProps {
  value: string;
  words: string;
  /** Crimson is only for what is late or over. */
  tone?: 'ink' | 'late' | 'risk';
  /** Quieter, under them: "at the pace so far". */
  note?: string;
}

/** `LeadLine`: the lead tile's figure and the sentence it begins. Without a figure the sentence stands alone. */
export interface LeadLineProps {
  figure?: string;
  /** The currency, where the figure is a sum. A sum is long, so its words stand under it. */
  unit?: string;
  words: string;
  /** The record's own page: the round arrow at the tile's corner, as a tile with a name has it. */
  open?: Way;
}

/** `LateRows`: the one or two late things a lead tile is about. */
export interface LateRow {
  id: string;
  who: Person;
  /** The thing's own name, as it was typed. */
  name: string;
  /** A tick is drawn for each. Left out, the words say it alone. */
  days?: number;
  /** "24 days late". Nothing where it isn't late, or is done. */
  late?: string;
  /** Under its name in the place of whose it is, where that is known: "60% done". */
  note?: string;
  /** What is known of it since: "Expected 24 Mar", "Asked yesterday". */
  since?: string;
  /** They were asked for a date today: a tick stands on their face. The words of the tile's foot say so. */
  asked?: boolean;
  open?: Press;
}

/** `LeadFoot`: a lead tile's action, and who waits behind it. */
export interface LeadFootProps {
  /** A `Go` with its `arrow`, and a `Second`. */
  children: ReactNode;
  /** One line of faces with the sentence that says who they are, or a sentence alone. Several: the names a line each, and last what is said of them. */
  behind?: { people?: readonly Person[]; more?: number; words: string | readonly string[]; /** The line is itself the way to all of them. Its words are heard after the line's own: "See what waits". */ open?: Way };
  /** What was done, each on a line of its own over what else there is to press, so that its words can grow and move nothing. */
  done?: DoneProps | readonly DoneProps[] | null;
}

/** The tile's foot as it is drawn otherwise once something was done (`Settles.web.tsx`). */
export interface SettlesProps {
  /** What stands in it, in a word: another word, and everything in it finds its way to its new place. */
  when: string;
  still: boolean;
  /** The one action's colour, which its drops have as well. */
  colour: string;
  rtl: boolean;
  style: ViewStyle;
  children: ReactNode;
}

/** `TileActs`: a tile's own actions at its foot: a `Second`, and a `Third` to put it off. */
export interface TileActsProps {
  children: ReactNode;
}

/** `Third`: the quietest one, its words alone. It stands beside a `Second`, never by itself. */
export type ThirdProps = Press & {
  children: string;
  said?: string;
  landing?: string;
};

/** `CardStack`: several of the same thing, the front one answered in place. */
export interface StackCard {
  id: string;
  words: string;
  /** What stands at the other end of its line while it waits: "15 or 22 June". */
  beside?: string;
  /** On the front card, under its words: "Needed by 15 March, in 5 days", or the clauses it rests on. */
  note?: ReactNode;
  answers: readonly { id: string; words: string }[];
  /** The answer that was pressed, while it is on its way: it is lit where it stands. */
  chosen?: string | null;
}
export interface CardStackProps {
  cards: readonly StackCard[];
  onAnswer: (card: string, answer: string) => void;
  /** What the last answer did, with the way back. */
  did?: Did | null;
  /** What stands there once every card has been answered. */
  none: string;
}

/** A stack whose cards find their way to where they stand once it is drawn otherwise (`Deals.web.tsx`). */
export interface DealsProps {
  /** Which cards stand where, in a word: another word, and they move. */
  when: string;
  /** Every card there is, also those that aren't seen. */
  cards: readonly string[];
  still: boolean;
  /** The answer that was pressed last, and the colours it is lit in while its card goes. */
  pressed: { card: string; answer: string; ground: string; ink: string } | null;
  /** Brings the next card to the front, as a press on it does. None where there is no other. */
  onNext: (() => void) | null;
  /** A thumb has taken the front card along, so what lies under it is seen; or it has let go. */
  onLift: (lifted: boolean) => void;
  style: ViewStyle;
  children: ReactNode;
}
export interface FrontPlaceProps {
  id: string;
  still: boolean;
  /** It can be taken along by a thumb. */
  lifts: boolean;
  children: ReactNode;
}

/** One page of a space, with the one thing to know about it. */
export interface PageTile {
  key: string;
  name: string;
  href: string;
  /** What the page itself says at its head, in a few words, or what it holds. */
  fact: string | null;
  /** Something of it waits for the reader. */
  needs?: boolean;
}

/** `PageTiles`: the pages of a space on its home on a phone, right after the tile with its one action. */
export interface PageTilesProps {
  /** What they are together, heard and not seen. */
  label: string;
  pages: readonly PageTile[];
}

/** `Sides`: what a tile says, and its `TileActs` or `AnswerPills`, which stand beside it in a tile that has a row to itself. */
export interface SidesProps {
  acts: ReactNode;
  /** Beside a taller tile, the lines it says share out the room over its acts, as the rows of the lead tile do. Without it they stand together at its top. */
  shares?: boolean;
  children: ReactNode;
}

/** `AnswerPills`: a question's answers, two to a row. A press answers. */
export interface AnswerPillsProps {
  answers: readonly { id: string; words: string }[];
  /** The one that was given, on its way or kept. */
  chosen?: string | null;
  onAnswer: (id: string) => void;
  landing?: string;
  /** What they answer leaves the room over them itself. */
  close?: boolean;
}

/** What a stone, or a part of a bar, says of what it stands for. */
export type PartState = 'done' | 'late' | 'risk' | 'due' | 'none';

/** `CountStones`: a stone for each thing, by how it stands, and a key. */
export interface CountStonesProps {
  /** In the order they are drawn. `words` puts the state in the key: "4 done". */
  parts: readonly { is: PartState; count: number; words?: string }[];
  /** The whole of it in one sentence. */
  said: string;
  /** That sentence stands under the stones, in place of a key: where a tile's own words need no count of every part. */
  tells?: boolean;
  /** What stands there while there is nothing to count. */
  none: string;
}

/** `SumBar`: one sum in its parts, the unused part hatched. */
export interface SumBarProps {
  parts: readonly { id: string; share: number; is: 'done' | 'late' | 'unused' }[];
  said: string;
  /** Under its two ends. */
  start?: ReactNode;
  end?: ReactNode;
}

/** `TrackBars`: how much of each there is, on a track of the whole. Two stand beside each other where the tile is wide. */
export interface TrackBarsProps {
  rows: readonly { id: string; name: string; /** "288,000 of 480,000". */ amount: string; /** Of the whole, 1 being all of it; null where it has no end, and then there is no bar. */ share: number | null; is?: 'done' | 'late' | 'risk'; /** What the bar runs between, under its two ends. */ ends?: readonly [from: string, to: string]; open?: Press }[];
  none: string;
}

/** `PinGrid`: days on a grid of months, the late ones hatched. It takes the tile's foot, from edge to edge. */
export interface PinGridProps {
  today: Day;
  /** "31 Aug, contract". One late pin at the most. `likely` is a day that is worked out and not promised: in outline, unless it is late. */
  pins: readonly { id: string; on: Day; words: string; late?: boolean; likely?: boolean }[];
  /** From the day that was promised to the day it lands. */
  late?: Span | null;
  said: string;
}

/** `MoveBars`: tasks where they stood, and where they go. The first ones are the ones that hold the rest. */
export interface MoveBarsProps {
  today: Day;
  rows: readonly { id: string; was: Span; now: Span }[];
  said: string;
}

/** `DayCards`: what comes next, a card a day: three beside each other on a wide tile, a row each on a narrower one. */
export interface DayCardsProps {
  cards: readonly { id: string; on: Day; /** `risk` waits for a decision, `time` is a day that comes. */ tone: 'risk' | 'time' | 'late' | 'agreed'; name: string; note: string; open?: Press }[];
  /** What stands there while no day comes. */
  none: string;
}

/** `ChosenChip`: what was chosen, or accepted, in green with a tick. */
export interface ChosenChipProps {
  children: string;
}

/** One kind of undated work. A row that can be put away has the press for it at its end (an `Act`), where the others have their arrow, and what that did (a `Done`) stands in the row's place. */
export interface CountedRow {
  id: string;
  count: number;
  words: string;
  open: Press;
  end?: ReactNode;
  did?: ReactNode;
}

/** `CountList`: undated work, each kind with its number and the way in. */
export interface CountListProps {
  rows: readonly CountedRow[];
  none: string;
}

/** `FootLinks`: the quiet ways on at a page's foot. */
export interface FootLinksProps {
  /** What they have in common, before them. */
  name?: string;
  ways: readonly Way[];
  /** Ways of another kind, at the line's other end where `ways` has any. */
  end?: readonly Way[];
  /** One quiet line under them: when the page's numbers were worked out. */
  note?: string | null;
}
