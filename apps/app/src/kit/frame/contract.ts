import type { ReactNode } from 'react';
import type { StoneState } from '@almodeer/charts';
import type { Locale } from '@almodeer/i18n';
import type { IconComponent } from '../../ui/Icon';
import type { GoLiveProps } from '../../drawings/slip/contract';
import type { Person, Press, Way } from '../hand';

/** The frame round every page (docs/ui/house-style.md 11). */

/** A page of a space, as the sidebar names it. */
export interface PageLink {
  id: string;
  words: string;
  href: string;
}

export interface Space {
  id: string;
  words: string;
  href: string;
  icon: IconComponent;
  /** Its pages in their groups, only those this person is offered. */
  groups: readonly (readonly PageLink[])[];
}

/** What every form of the frame shows. The sidebar, the rail, the page bar and the tab bar each read their part of it. */
export interface FrameFacts {
  /** Null where no project is open. */
  project: { name: string; initials: string; goLive: GoLiveProps | null; plan: string | null } | null;
  spaces: readonly Space[];
  /** Places that belong to no space: Knowledge. */
  others: readonly Omit<Space, 'groups'>[];
  here: { space: string; page?: string };
  /** Matters that need this person: the same number as on the page and in the deck. Nothing at none. */
  needs: number;
  /** Null for a person or an organisation without Deputy. */
  deputy: { waiting: number } | null;
  me: Person;
}

/** What a page tells the frame it stands in (`useInFrame`). */
export interface InFrame {
  /** Its name, for the window's title. */
  name: string;
  /** The space above it, for a phone's bar. */
  back?: { words: string; href: string } | null;
  /** The brief for a call: folded while it is open, with no forecast in the page bar. */
  shared?: boolean;
  /** The page starts on the grey, so a phone's bar does too. */
  quiet?: boolean;
}

/** `Frame`: the page in its sidebar, its rail or its two bars, by the window's class and the person's own fold. */
export interface FrameProps {
  facts: FrameFacts;
  children: ReactNode;
}

/** What the sidebar's, the rail's and the bars' buttons open. */
export interface FrameActions {
  onProjects: () => void;
  onAccount: () => void;
  onSearch: () => void;
  onDeputy: () => void;
}
export interface SidebarProps extends FrameActions {
  facts: FrameFacts;
  onFold: () => void;
}
/** On a desktop the rail can be unfolded; on a tablet it is all there is. */
export interface RailProps extends FrameActions {
  facts: FrameFacts;
  onUnfold?: () => void;
}
export interface PageBarProps extends Pick<FrameActions, 'onProjects' | 'onAccount' | 'onSearch'> {
  facts: FrameFacts;
  page: InFrame;
}
export interface TabBarProps extends Pick<FrameActions, 'onDeputy'> {
  facts: FrameFacts;
}

/** `ProjectMenu`: each project with its state in words and its own line, all on one calendar. */
export interface ProjectMenuProps {
  open: string | null;
  projects: readonly { id: string; name: string; href: string; state: { stone: StoneState; words: string } | null; goLive: GoLiveProps | null; finished: boolean }[];
  ways: { all: Way | null; start: Way | null; settings: Way | null; organisation: Way | null };
  onClose: () => void;
}

/** `AccountMenu`: appearance, language, settings and signing out. */
export interface AccountMenuProps {
  me: Person;
  address: string;
  appearance: 'device' | 'light' | 'dark';
  onAppearance: (appearance: 'device' | 'light' | 'dark') => void;
  language: Locale;
  onLanguage: (language: Locale) => void;
  settings: string;
  onSignOut: () => void;
  onClose: () => void;
}

/** `DeputyPanel`: what it drafted and is waiting for a person, questions that fit the page, then the field. */
export interface DeputyPanelProps {
  open: boolean;
  onClose: () => void;
  drafts: readonly { id: string; /** Its own words, with its kind over them. */ words: string; kind: string; open: Press }[];
  questions: readonly string[];
  onAsk: (question: string) => void;
  /** What it did, by day. */
  did: readonly { id: string; on: string; words: string }[];
  /** The draft that is open, in the place of the rest. */
  children?: ReactNode;
}

/** Something search found: its name whole, then its state in words. */
export interface Found {
  id: string;
  name: string;
  note: ReactNode;
  state?: StoneState;
  /** A document's own words, with what was searched marked in them. */
  quote?: { before: string; key: string; after: string; language: Locale };
  open: Press;
}

/** `SearchPanel`: one field for a name and for a question, over a dimmed page; on a phone, the whole screen. */
export interface SearchPanelProps {
  open: boolean;
  onClose: () => void;
  words: string;
  onWords: (words: string) => void;
  /** Where to look; null where the person has one project. */
  where: { id: 'here' | 'everywhere'; onChange: (id: 'here' | 'everywhere') => void } | null;
  groups: readonly { id: string; title: string; found: readonly Found[] }[];
  /** Asks Deputy the words as they stand; null while Deputy is off. */
  onAsk: (() => void) | null;
  /** The answer, or what it is reading, in the place of what was found. */
  answer?: ReactNode;
}
