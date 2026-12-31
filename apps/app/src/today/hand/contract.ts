import type { ReactNode } from 'react';

/** What it is on the page: the thing in hand, what has its place when nothing waits, a tile, or a heading between tiles. */
type KeptAs = 'hand' | 'calm' | 'tile' | 'plain';

export interface KeptProps {
  id: string;
  as?: KeptAs;
  children: ReactNode;
}

export interface PassesProps {
  /** What is in hand, what waits and what was done: when it changes, the page has gone on. */
  when: string;
  /** Less movement was asked for. */
  still: boolean;
  children: ReactNode;
}
