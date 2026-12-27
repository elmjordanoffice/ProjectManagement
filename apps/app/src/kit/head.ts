import { createContext, type ReactNode } from 'react';
import type { Page } from './Page';

/** The head of a brief, for the parts in it: what its large thing says with it on one row, and where a band in it stands. */
export interface Head {
  /** The page's name, first in the quiet line under what it says. */
  name?: string | undefined;
  beside?: string | undefined;
  back?: ReactNode;
  end?: ReactNode;
  /** The large thing is there, so the page's name isn't its heading. */
  heads: () => () => void;
  /** How far it stands from the tiles' edges, and from the first of them. */
  sides: number;
  under: number;
  /** The page as its tiles have it. */
  page: Page;
}

export const HeadContext = createContext<Head | null>(null);
