import { createContext, type ReactNode } from 'react';

/** The head of a brief, for the large thing in it: what stands on its row, and under it. */
export interface Head {
  /** The page's name, first in the quiet line under what it says. */
  name?: string | undefined;
  beside?: string | undefined;
  back?: ReactNode;
  end?: ReactNode;
  /** The large thing is there, so the page's name isn't its heading. */
  heads: () => () => void;
}

export const HeadContext = createContext<Head | null>(null);
