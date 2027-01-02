/**
 * A project that its person has just started and now opens: Today says once how long it runs, over its line from its first day to its
 * last (docs/delivery-and-agile.md section 4.2). It is said on that visit alone, so it is kept no longer than the page needs to take it.
 */
import { useEffect, useState } from 'react';
import { briefName } from '@almodeer/i18n';
import { nameIn } from '../contract/written';
import type { NewProjectForm } from './form';
import type { KeptContract } from './kept';
import type { Made } from './project';

export interface Began {
  id: string;
  name: string;
  /** Null where nobody has given it. */
  start: string | null;
  finish: string;
  /** The days its contract writes between them, each with a few of its own words for what is due, where it has them. */
  between: readonly { on: string; name: string | null }[];
  /** How many of the contract's dates still have no day. */
  open: number;
}

/** Null where there is nothing to draw: no last day was given, or it is behind already, or the project was there before. */
export function beganOf(made: Pick<Made, 'id' | 'name' | 'already'>, { startsOn: start, finishesOn: finish }: Pick<NewProjectForm, 'startsOn' | 'finishesOn'>, kept: Pick<KeptContract, 'days' | 'open'> | null, today: string): Began | null {
  if (made.already || !finish || finish <= today) return null;
  const from = start ?? today;
  const between = (kept?.days ?? []).filter(({ on }, i, all) => on > from && on < finish && all.findIndex((day) => day.on === on) === i).map(({ on, places: [place] }) => ({ on, name: (place && briefName(nameIn(place))) || null }));
  return { id: made.id, name: made.name, start, finish, between, open: kept?.open.filter((date) => !date.on).length ?? 0 };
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
