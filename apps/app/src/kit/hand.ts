import type { OffDay } from '@almodeer/i18n';
import type { IconComponent } from '../ui/Icon';
import type { FaceProps } from '../drawings/marks';

/** What a page has in its hand, in the shapes that every track's parts and drawings take it. */

/** A day, "2026-03-10". Parts write it out in the reader's language. */
export type Day = string;

/** A stretch of days, its first and its last. */
export type Span = readonly [Day, Day];

/** The date a contract gives. While it gives two and nobody has settled them, both are always said. */
export interface Due {
  on: Day;
  or?: Day | null;
  /** The day the contract itself gives, where that is a day off and `on` the working day before it: both are said. */
  off?: OffDay | null;
}

/** When something lands: if the rest goes to plan, and at the pace so far. Null where the project can't say yet. */
export interface Landing {
  plan: Day | null;
  pace: Day | null;
  /** No work leads to go-live yet, so neither day is there. */
  unlinked?: boolean;
}

/** Someone by name, with what their face needs. */
export interface Person extends Required<Pick<FaceProps, 'initials' | 'side'>>, Pick<FaceProps, 'photo'> {
  name: string;
}

/**
 * What a press does (`Target`): it goes to a page, a real link with an address, or it does something here. `before` is what is
 * done first on the way to an address. An address has no `onPress`: the type refuses to be given one, and to have it called,
 * because code that calls it would go nowhere. `useFollow` follows a `Press` from code. `back` is the way back to the page above: where
 * that is the page the person came from, it is the browser's own way back, to the place they left. `tab` is a space's own tab: in the apps
 * it takes off all the pages that were opened on each other.
 */
export type Press = { href: string; before?: () => void; back?: boolean; tab?: boolean; onPress?: 'use `before`, or `useFollow`' } | { onPress: () => void; href?: undefined };

/** A small way to something, under its own words. */
export type Way = Press & {
  words: string;
  icon?: IconComponent;
  /** What a screen reader hears when the words alone don't say where it goes. */
  said?: string;
};

/** Where a fact stands: a document's own words, or the record that holds it. */
export interface Source {
  id: string;
  /** "Annex B, B.4", "Dependency D1". A clause keeps the number its document gives it. */
  label: string;
}

/** What a press did: "Marked as sent today". It works backwards until the page is left. */
export interface Did {
  words: string;
  undo?: () => void;
}
