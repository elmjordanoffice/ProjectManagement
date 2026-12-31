import type { ComponentRef, ReactNode, RefObject } from 'react';
import type { ScrollView } from 'react-native';
import type { StoneState } from '@almodeer/charts';
import type { Locale } from '@almodeer/i18n';
import type { IconComponent } from '../../ui/Icon';
import type { GoLiveProps } from '../../drawings/slip/contract';
import type { Person, Press, Way } from '../hand';
import type { PanelProps } from '../parts/contract';
import type { KeptFold } from './fold';

/** The frame round every page (docs/ui/house-style.md 11). */

/** A page of a space, as the sidebar names it. A press goes there; a project under Today opens that project. */
export type PageLink = Press & {
  id: string;
  words: string;
  /** Its words are a name a person typed: a project under Today, while Today is every project's. */
  record?: boolean;
};

export interface Space {
  id: string;
  words: string;
  href: string;
  icon: IconComponent;
  /** Where the person was in it last, for its tab on a phone. */
  last?: Press;
  /** Its pages, only those this person is offered. */
  pages: readonly PageLink[];
}

/**
 * What the frame stands round: one project; every project of the person's, with the one that Plan, Run and Report still
 * open; or the organisation, in its own area and where there is no project yet.
 */
export type Around =
  | { kind: 'project'; name: string; initials: string; goLive: GoLiveProps | null; /** Its dates are on their way, and what stands under them keeps its place meanwhile. */ coming?: boolean }
  | { kind: 'projects'; count: number; open: string | null }
  | { kind: 'organisation'; name: string; count: number | null };

/** What every form of the frame shows. The sidebar, the rail, the page bar and the tab bar each read their part of it. */
export interface FrameFacts {
  /** Null while it is still being read. */
  around: Around | null;
  spaces: readonly Space[];
  /** Places that belong to no space: Knowledge. */
  others: readonly Omit<Space, 'pages'>[];
  /** The space or place that is open, and its page, or one `inside` it, such as a document's. No space is open in Settings. */
  here: { space: string | null; page?: string; inside?: boolean };
  /** Matters that need this person: the same number as on the page. Nothing at none. */
  needs: number;
  /** Null for a person or an organisation without Deputy, and where there is no project for it to read. */
  deputy: { waiting: number } | null;
  me: Person;
  /** What waits in the account menu, in words: an invitation to another organisation. */
  invited?: string | null;
}

/** What a page tells the frame it stands in (`useInFrame`). */
export interface InFrame {
  /** Its name, for the window's title. A view at an address of its own gives the view's, which its head may not: two addresses are never called the same. */
  name: string;
  /** The space above it, for a phone's bar. */
  back?: { words: string; href: string } | null;
  /** The brief for a call: folded while it is open, with no forecast in the page bar. */
  shared?: boolean;
  /** It needs the window's whole width, as a paper with its parts and its notes does: the sidebar is folded while it is open. */
  wide?: boolean;
  /** The page starts on the grey, so a phone's bar does too. */
  quiet?: boolean;
  /** A paper: on a phone it is a page of its own, with a bar and a foot of its own in the place of the frame's. `always`: at every size, with no sidebar either (`Alone`). */
  alone?: boolean | 'always';
}

/** What an address alone says of a page: all but its name. */
export type ByPath = Omit<InFrame, 'name'>;

/** What stands open over the page. One at a time. */
export type Opened = 'projects' | 'account' | 'deputy' | 'search' | null;

/** `Frame`: the page in its sidebar, its rail or its two bars, by the window's class and the person's own fold. */
export interface FrameProps {
  facts: FrameFacts;
  /** The person's own fold on this device. */
  kept: KeptFold | null;
  onKept: (kept: KeptFold) => void;
  opened: Opened;
  /** Deputy's panel stays beside a desktop's page while a menu or search is open over it (`opening`). */
  beside?: boolean;
  onOpen: (what: Opened) => void;
  /** What the page's address alone says of it, for a page that doesn't say it itself (`useInFrame`). */
  byPath?: ByPath | null;
  /** A line over everything, bars and all: that there is no connection. */
  notice?: ReactNode;
  /** Whatever scrolls the page (`useScroller`), for whoever moves it from outside. */
  scroller?: Scroller;
  /** What each opens on: `ProjectMenu`, `AccountMenu`, `DeputyPanel` and `SearchPanel`. */
  projects: ReactNode;
  account: ReactNode;
  deputy: ReactNode;
  search: ReactNode;
  children: ReactNode;
}

/** What scrolls the page that is open: a press on the tab it belongs to goes back to its top. */
export type Scroller = RefObject<ComponentRef<typeof ScrollView> | null>;

/** What the sidebar's, the rail's and the bars' buttons open. */
export interface FrameActions {
  opened: Opened;
  onOpen: (what: Opened) => void;
}
export interface SidebarProps extends FrameActions {
  facts: FrameFacts;
  onFold: () => void;
}
/** On a desktop the rail can be unfolded; on a tablet it is all there is. */
export interface RailProps extends FrameActions {
  facts: FrameFacts;
  /** The page is read beside someone else, so a screen reader doesn't say the project's dates either. */
  shared?: boolean;
  /** Over a page of tiles it is lit from behind, as the sidebar is. */
  lit?: boolean;
  onUnfold?: () => void;
}
export interface PageBarProps extends FrameActions {
  facts: FrameFacts;
  page: ByPath | null;
  /** How tall the bar is, and what it says once it has been measured: the page starts under it. */
  height: number;
  onHeight: (height: number) => void;
  /** The page has its room now. */
  small?: boolean;
}
export interface TabBarProps extends FrameActions {
  facts: FrameFacts;
  scroller: Scroller;
  /** One round that says where you are, while the page has the bar's room. */
  small?: boolean;
  onUnfold?: () => void;
}

/** A project in the menu, with its state in words and its dates, which its own line is drawn from. */
export interface ProjectChoice {
  id: string;
  name: string;
  state: { stone: StoneState; words: string } | null;
  goLive: GoLiveProps | null;
  finished: boolean;
}

/** `ProjectMenu`: each project with its own line, all on one calendar; then what else can be opened. */
export interface ProjectMenuProps {
  open: string | null;
  projects: readonly ProjectChoice[];
  onProject: (id: string) => void;
  /** A person's other organisations, to change to. */
  organisations: readonly { id: string; name: string }[];
  onOrganisation: (id: string) => void;
  /** Under the projects, in this order; null for whoever isn't offered it. */
  ways: {
    together: (Way & { chosen: boolean }) | null;
    all: Way | null;
    start: Way | null;
    settings: Way | null;
    /** The organisation's own area, by its name, for whoever runs it. */
    organisation: Way | null;
    knowledge: Way | null;
  };
  onClose: () => void;
}

/** `AccountMenu`: appearance, language, settings and signing out. */
export interface AccountMenuProps {
  me: Person;
  address: string;
  /** An invitation to another organisation, which waits for an answer. */
  invitation: Way | null;
  appearance: 'device' | 'light' | 'dark';
  onAppearance: (appearance: 'device' | 'light' | 'dark') => void;
  language: Locale;
  onLanguage: (language: Locale) => void;
  settings: Way;
  onSignOut: () => void;
  /** What signing out would lose. */
  loses?: string;
  onClose: () => void;
}

/** Something Deputy prepared, or is still preparing. */
export interface Draft {
  id: string;
  /** What it is, over its own words. */
  kind: string;
  words: string;
  /** Null while it is still at work on it. */
  open: Press | null;
  /** The key of the place the keyboard lands on, back from it. */
  landing?: string;
}

/** The draft that is open, in the place of the rest: what it is, the way back, and what is done with it. */
export type OpenDraft = Pick<PanelProps, 'title' | 'step' | 'foot' | 'fills' | 'children'> & { back: { words: string; onPress: () => void } };

/** `DeputyPanel`: what it drafted and is waiting for a person, questions that fit the page, then the field. */
export interface DeputyPanelProps {
  onClose: () => void;
  drafts: readonly Draft[];
  /** In the place of drafts that aren't read yet: blocks of their size, or why they can't be. */
  reading?: ReactNode;
  /** Questions that can be asked with one press, and whether they are about the page that is open. */
  questions: { about: 'page' | 'project'; ask: readonly string[] };
  /** Asks in search, which is where answers stand. Null where nothing can be asked. */
  onAsk: ((question: string) => void) | null;
  /** What it did, by day, and how it works, each a way in the panel to its own place. */
  did: ReactNode;
  how: Way | null;
  one?: OpenDraft | null;
}

/** Something Deputy did: "Drafted a plan", with who asked, what became of it and what was kept of it. */
export interface Deed {
  id: string;
  words: string;
  note?: string;
  open?: Press | null;
  /** Several of one kind on one day: the row opens, and they stand under it. */
  did?: readonly Deed[];
  /** Its answer was written by hand. */
  demo?: boolean;
}

/** `DeputyDid`: what stands under "What Deputy did" in its panel. */
export interface DeputyDidProps {
  days: readonly { day: string; did: readonly Deed[] }[];
  /** Every answer here was written by hand: said once, over the days. */
  demo?: boolean;
  /** That there is nothing yet, or why it couldn't be read. */
  status?: { words: string; ways?: readonly Way[] } | null;
  /** The days before these. */
  more?: (Press & { words: string }) | null;
}

/** Something search found: its name whole, then its state in words. */
export interface Found {
  id: string;
  name: string;
  /** Under the name: whose it is, when it is due. */
  note?: ReactNode;
  /** What stands before it: its stone, a person's face, the icon of its kind, or Deputy's stone before a question it was asked. */
  mark?: { state: StoneState } | { person: Person } | { icon: IconComponent } | 'deputy';
  /** The name is a document's own words, in the document's language. */
  quote?: Locale;
  open: Press;
}

export interface FoundGroup {
  id: string;
  title: string;
  found: readonly Found[];
  /** The rest of a group that holds more than it shows. */
  more?: (Press & { words: string }) | null;
}

/** `SearchPanel`: one field for a name and for a question, over a dimmed page; on a phone, the whole screen. */
export interface SearchPanelProps {
  onClose: () => void;
  words: string;
  onWords: (words: string) => void;
  /** Where to look; null where no project is open, and all of them are searched. `project`: its name, where the page isn't about it, so that "This project" would be read as another. */
  where: { id: 'here' | 'everywhere'; project?: string; onChange: (id: 'here' | 'everywhere') => void } | null;
  groups: readonly FoundGroup[];
  /** Asks Deputy the words as they stand; null while Deputy is off. A question's own row stands first and is chosen. */
  onAsk: (() => void) | null;
  /** That nothing was found and what wasn't looked through, or why it couldn't be looked for. */
  status?: { words: string; why?: string; ways?: readonly Way[] } | null;
  /** `SearchAnswer`, over what was found, and the line at its foot. `under` stands beneath what was found: what to do with a question that lines were found for and no answer. */
  answer?: ReactNode;
  under?: ReactNode;
  foot?: string;
}

/** Deputy's answer to a question: its sentences large, each with the records it rests on, then those records in their own words. */
export interface SearchAnswerProps {
  /** Said while it is being answered. */
  reading?: string | null;
  /** Why there is no answer: nothing supports one, or it was refused. What can be asked instead stands under it. `over`: lines that match stand right beneath it and are what is read, so it is only their title. */
  none?: { words: string; why?: string; way?: Way; over?: boolean } | null;
  /** `answers` is the part of a sentence that is read at a glance, as it stands in it: how long, how much or when. */
  sentences: readonly { words: string; answers?: string | null; rests: readonly number[] }[];
  /** The language it was answered in. */
  language: Locale;
  /** The records by their numbers, from 1. */
  sources: readonly {
    quote: string;
    /** What it is, and its day. */
    where: string;
    /** The names of it that are written in the other script, each on a line of its own. */
    names?: readonly string[];
    open: Press;
  }[];
  /** What the person thought of it. Null until they said; `onJudge` is absent while it is being read. */
  judged: 'helped' | 'wrong' | null;
  onJudge?: (how: 'helped' | 'wrong') => void;
  onRemove?: () => void;
  /** The last press of those two didn't reach the server. */
  unsaved?: boolean;
  /** The answer was written by hand, for a test or the demo. One that Deputy gave never says so. */
  demo?: boolean;
}
