/**
 * A project that its person has just started and now opens: Today says once how long it runs, over its line from its first day to its
 * last (docs/delivery-and-agile.md section 4.2). It is said on that visit alone, so it is kept no longer than the page needs to take it.
 */
import { useEffect, useState } from 'react';
import type { NewProjectForm } from './form';
import type { KeptContract } from './kept';
import type { Made } from './project';

export interface Began {
  id: string;
  name: string;
  /** Null where nobody has given it. */
  start: string | null;
  finish: string;
  /** The days its contract writes between them, for their marks. */
  on: readonly string[];
  /** How many of the contract's dates still have no day. */
  open: number;
}

/** Null where there is nothing to draw: no last day was given, or it is behind already, or the project was there before. */
export function beganOf(made: Pick<Made, 'id' | 'name' | 'already'>, { startsOn: start, finishesOn: finish }: Pick<NewProjectForm, 'startsOn' | 'finishesOn'>, kept: Pick<KeptContract, 'days' | 'open'> | null, today: string): Began | null {
  if (made.already || !finish || finish <= today) return null;
  const from = start ?? today;
  const on = [...new Set(kept?.days.map((day) => day.on))].filter((day) => day > from && day < finish);
  return { id: made.id, name: made.name, start, finish, on, open: kept?.open.filter((date) => !date.on).length ?? 0 };
}

let just: Began | null = null;

export const keepBegan = (began: Began | null): void => {
  just = began;
};

/** What the page opens with, for as long as it is open. Whoever comes back to it later finds the page without it. */
export function useBegan(projectId: string): Began | null {
  const [began] = useState(() => (just?.id === projectId ? just : null));
  useEffect(() => keepBegan(null), []);
  return began;
}
